import {
  Cause,
  WorkflowAvailability,
  type WorkflowCatalogEntry,
  WorkflowCatalogKey,
  type WorkflowOption,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Clock from "effect/Clock";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Stream from "effect/Stream";

import { ConnectionStore } from "./connections/connection";
import {
  SlackClient,
  type SlackClientService,
  type SlackMessage,
  type SlackSession,
  slackSession,
  timestampMillis,
} from "./slack-client";
import {
  hydratedThread,
  mentionedUserIds,
  resolvedWorkContext,
  rootTimestampOf,
} from "./slack/slack-work-context";
import {
  SourceFailure,
  type TriggerEntry,
  type TriggerEvent,
  type TriggerSource,
  type TriggerSubscription,
} from "./triggers/trigger-source";
import type { SystemOptions } from "./triggers/workflow-options";

const mentionedKey = WorkflowCatalogKey.make("slack.i-am-mentioned");
const ambientKey = WorkflowCatalogKey.make("slack.message-in-channel");
const reactionKey = WorkflowCatalogKey.make("slack.reaction-added");

const parameter = (
  id: string,
  required: boolean,
  source: "fixed" | "live",
  values: ReadonlyArray<string>,
) => ({ id, required, source, values });

const entry = (
  key: typeof mentionedKey,
  name: string,
  itemKind: "slack-message" | "slack-conversation",
  parameters: WorkflowCatalogEntry["parameters"],
): TriggerEntry => ({
  key,
  name,
  kind: "trigger",
  triggerKind: "occurrence",
  system: "slack",
  connection: "slack",
  requires: [],
  parameters,
  itemKind,
  actsOn: [],
  requiresWorkspace: false,
  workspaceSource: null,
  permissionProfile: "read-only",
  agentInputs: [],
  emits: [],
});

const catchUpParameter = parameter("catch-up-at-most", false, "fixed", [
  "0",
  "86400000",
  "604800000",
  "2592000000",
]);

export const slackEntries: ReadonlyArray<TriggerEntry> = [
  entry(mentionedKey, "I am mentioned", "slack-message", [
    parameter("channel", false, "live", []),
    catchUpParameter,
  ]),
  entry(ambientKey, "Message in a channel", "slack-conversation", [
    parameter("channel", true, "live", []),
    parameter("author", false, "fixed", ["anyone", "me"]),
    parameter("quiet-for", false, "fixed", ["0", "60000", "300000", "900000"]),
    parameter("at-most-every", false, "fixed", ["0", "300000", "1800000", "3600000"]),
    catchUpParameter,
  ]),
  entry(reactionKey, "Reaction added", "slack-message", [
    parameter("emoji", true, "live", []),
    catchUpParameter,
  ]),
];

const cogworkAppId = "A0CD4UYHKPX";
const defaultCatchUpMillis = Duration.toMillis(Duration.days(7));
const defaultQuietMillis = Duration.toMillis(Duration.minutes(5));
const defaultAtMostMillis = Duration.toMillis(Duration.minutes(30));
const pollSchedule = Schedule.spaced("1 minute");

const parameterValue = (subscription: TriggerSubscription, id: string) =>
  subscription.parameters.find((parameter) => parameter.id === id)?.value;

const durationOf = (subscription: TriggerSubscription, id: string, fallback: number) => {
  const parsed = Number(parameterValue(subscription, id));
  const isValidDuration = Number.isFinite(parsed) && parsed >= 0;
  return isValidDuration ? parsed : fallback;
};

const withCatchUpWindow = (subscription: TriggerSubscription, startedAtMillis: number) => {
  const activeSince = subscription.catchUp?.since ?? startedAtMillis;
  const window = durationOf(subscription, "catch-up-at-most", defaultCatchUpMillis);
  return {
    ...subscription,
    catchUp: { since: Math.max(activeSince, startedAtMillis - window) },
  } satisfies TriggerSubscription;
};

const catchUpSince = (subscription: TriggerSubscription, now: number) => subscription.catchUp?.since ?? now;

const isCogworkMessage = (message: SlackMessage) =>
  message.appId === cogworkAppId &&
  message.metadata?.eventType === "cogwork_write" &&
  Predicate.isString(message.metadata.writeKey);

const ambientEmissionKey = (subscription: TriggerSubscription, channel: string, threadTs: string) =>
  `${subscription.workflow}:${subscription.trigger}:${channel}:${threadTs}`;

const ambientSubscriptionKey = (subscription: TriggerSubscription) =>
  `${subscription.workflow}:${subscription.trigger}`;

const messageEvent = (
  session: SlackSession,
  subscription: TriggerSubscription,
  message: SlackMessage,
  workContext: NonNullable<TriggerEvent["workContext"]>,
): TriggerEvent => ({
  key: WorkItemRef.cases.SlackMessage.make(
    { team: session.team, channel: message.channel, ts: message.ts, threadTs: rootTimestampOf(message) },
    { disableChecks: true },
  ),
  revision: message.ts,
  cause: Cause.cases.Person.make({}),
  atMillis: timestampMillis(message.ts),
  entry: subscription.entry,
  workspace: null,
  parameters: subscription.parameters,
  workContext,
});

const mentionEvents = Effect.fn("SlackSource.mentionEvents")(function* (
  client: SlackClientService,
  session: SlackSession,
  subscription: TriggerSubscription,
  now: number,
) {
  const since = catchUpSince(subscription, now);
  const channel = parameterValue(subscription, "channel");
  const messages = yield* client.searchMessages(session, since);
  return yield* Effect.forEach(
    messages,
    (message) =>
      Effect.gen(function* () {
        if (timestampMillis(message.ts) <= since) return Option.none();
        if (channel && message.channel !== channel) return Option.none();
        const hydrated = yield* hydratedThread(client, session, message);
        const cogworkOriginUnknown = message.appId === cogworkAppId && !hydrated.selectedFromThread;
        if (cogworkOriginUnknown) return Option.none();
        if (isCogworkMessage(hydrated.selected)) return Option.none();
        if (!mentionedUserIds(hydrated.selected.text).includes(session.user)) return Option.none();
        const workContext = yield* resolvedWorkContext(
          client,
          session,
          hydrated.selected,
          hydrated.thread,
          "Slack message",
        );
        return Option.some(messageEvent(session, subscription, hydrated.selected, workContext));
      }),
    { concurrency: 1 },
  ).pipe(Effect.map(Arr.getSomes));
});

interface AmbientEmission {
  readonly revision: string;
  readonly atMillis: number;
}

interface AmbientRoot {
  readonly subscription: string;
  readonly channel: string;
  readonly message: SlackMessage;
  readonly latestMillis: number;
}

const trackedAmbientRoots = Effect.fn("SlackSource.trackedAmbientRoots")(function* (
  subscription: TriggerSubscription,
  channel: string,
  now: number,
  discovered: ReadonlyArray<SlackMessage>,
  tracked: Ref.Ref<ReadonlyMap<string, AmbientRoot>>,
) {
  const subscriptionId = ambientSubscriptionKey(subscription);
  const oldestMillis = catchUpSince(subscription, now);
  const belongsToSubscription = (root: AmbientRoot) =>
    root.subscription === subscriptionId && root.channel === channel;
  const withDiscovered = (roots: ReadonlyMap<string, AmbientRoot>, message: SlackMessage) => {
    const key = ambientEmissionKey(subscription, channel, rootTimestampOf(message));
    const previous = roots.get(key);
    return new Map(roots).set(key, {
      subscription: subscriptionId,
      channel,
      message,
      latestMillis: Math.max(previous?.latestMillis ?? 0, timestampMillis(message.ts)),
    });
  };
  const nextRoots = (current: ReadonlyMap<string, AmbientRoot>) => {
    const retained = new Map(
      [...current].filter(([, root]) => !belongsToSubscription(root) || root.latestMillis > oldestMillis),
    );
    const next = discovered.reduce(withDiscovered, retained);
    const messages = [...next.values()].flatMap((root) =>
      belongsToSubscription(root) ? [root.message] : [],
    );
    return [messages, next] as const;
  };
  return yield* Ref.modify(tracked, nextRoots);
});

const ambientEvent = (
  session: SlackSession,
  subscription: TriggerSubscription,
  root: SlackMessage,
  revision: string,
  workContext: NonNullable<TriggerEvent["workContext"]>,
): TriggerEvent => ({
  key: WorkItemRef.cases.SlackConversation.make(
    { team: session.team, channel: root.channel, threadTs: rootTimestampOf(root) },
    { disableChecks: true },
  ),
  revision,
  cause: Cause.cases.Person.make({}),
  atMillis: timestampMillis(revision),
  entry: subscription.entry,
  workspace: null,
  parameters: subscription.parameters,
  workContext,
});

const withLatestMillis = (roots: ReadonlyMap<string, AmbientRoot>, key: string, latestMillis: number) => {
  const tracked = roots.get(key);
  return tracked ? new Map(roots).set(key, { ...tracked, latestMillis }) : roots;
};

const ambientEvents = Effect.fn("SlackSource.ambientEvents")(function* (
  client: SlackClientService,
  session: SlackSession,
  subscription: TriggerSubscription,
  now: number,
  emissions: Ref.Ref<ReadonlyMap<string, AmbientEmission>>,
  trackedRoots: Ref.Ref<ReadonlyMap<string, AmbientRoot>>,
) {
  const channel = parameterValue(subscription, "channel");
  if (!channel) return [];
  const since = catchUpSince(subscription, now);
  const [history, searched] = yield* Effect.all(
    [client.history(session, channel, since), client.searchChannelMessages(session, channel, since)],
    { concurrency: 1 },
  );
  const discovered = [...history, ...searched];
  const roots = yield* trackedAmbientRoots(subscription, channel, now, discovered, trackedRoots);
  return yield* Effect.forEach(
    roots,
    (root) =>
      Effect.gen(function* () {
        const { thread: complete } = yield* hydratedThread(client, session, root);
        const conversationRoot = complete.find((message) => message.ts === rootTimestampOf(root)) ?? root;
        const latestMillis = complete.reduce(
          (latest, message) => Math.max(latest, timestampMillis(message.ts)),
          timestampMillis(root.ts),
        );
        const rootKey = ambientEmissionKey(subscription, channel, rootTimestampOf(root));
        yield* Ref.update(trackedRoots, (current) => withLatestMillis(current, rootKey, latestMillis));
        const author = parameterValue(subscription, "author") ?? "anyone";
        const matchesAuthor = (message: SlackMessage) => author !== "me" || message.user === session.user;
        const relevant = complete.filter((message) => !isCogworkMessage(message) && matchesAuthor(message));
        const newest = relevant
          .toSorted((left, right) => timestampMillis(left.ts) - timestampMillis(right.ts))
          .at(-1);
        if (!newest || timestampMillis(newest.ts) <= since) return Option.none();
        const quietFor = durationOf(subscription, "quiet-for", defaultQuietMillis);
        if (now - timestampMillis(newest.ts) < quietFor) return Option.none();
        const key = ambientEmissionKey(subscription, channel, rootTimestampOf(root));
        const prior = (yield* Ref.get(emissions)).get(key);
        const priorAt = prior?.atMillis ?? 0;
        const atMostEvery = durationOf(subscription, "at-most-every", defaultAtMostMillis);
        if (prior?.revision === newest.ts || now - priorAt < atMostEvery) return Option.none();
        const workContext = yield* resolvedWorkContext(
          client,
          session,
          conversationRoot,
          complete,
          "Slack conversation",
        );
        return Option.some(ambientEvent(session, subscription, conversationRoot, newest.ts, workContext));
      }),
    { concurrency: 1 },
  ).pipe(Effect.map(Arr.getSomes));
});

const reactionEvents = Effect.fn("SlackSource.reactionEvents")(function* (
  client: SlackClientService,
  session: SlackSession,
  subscription: TriggerSubscription,
  now: number,
) {
  const since = catchUpSince(subscription, now);
  const emoji = parameterValue(subscription, "emoji");
  if (!emoji) return [];
  const messages = yield* client.reactions(session, since);
  const isPersonsReaction = (reaction: SlackMessage["reactions"][number]) =>
    reaction.name === emoji && reaction.users.includes(session.user);
  return yield* Effect.forEach(
    messages,
    (message) =>
      Effect.gen(function* () {
        const matches = message.reactions.some(isPersonsReaction);
        const isOutsideCatchUp = timestampMillis(message.ts) <= since;
        const shouldIgnore = !matches || isOutsideCatchUp;
        if (shouldIgnore) return Option.none();
        const hydrated = yield* hydratedThread(client, session, message);
        if (isCogworkMessage(hydrated.selected)) return Option.none();
        const workContext = yield* resolvedWorkContext(
          client,
          session,
          hydrated.selected,
          hydrated.thread,
          `Slack reaction :${emoji}:`,
        );
        return Option.some(messageEvent(session, subscription, hydrated.selected, workContext));
      }),
    { concurrency: 1 },
  ).pipe(Effect.map(Arr.getSomes));
});

type EventReader = (
  client: SlackClientService,
  session: SlackSession,
  subscription: TriggerSubscription,
  now: number,
  emissions: Ref.Ref<ReadonlyMap<string, AmbientEmission>>,
  trackedRoots: Ref.Ref<ReadonlyMap<string, AmbientRoot>>,
) => Effect.Effect<ReadonlyArray<TriggerEvent>, SourceFailure>;

const eventReaders = {
  [mentionedKey]: ((client, session, subscription, now) =>
    mentionEvents(client, session, subscription, now)) satisfies EventReader,
  [ambientKey]: ambientEvents satisfies EventReader,
  [reactionKey]: ((client, session, subscription, now) =>
    reactionEvents(client, session, subscription, now)) satisfies EventReader,
} satisfies Readonly<Record<string, EventReader>>;

const availabilityFrom = (
  connectionExists: boolean,
  readiness: { readonly _tag: "Ready" } | { readonly _tag: "NotReady"; readonly reason: string } | null,
): WorkflowAvailability => {
  const availabilityRules: ReadonlyArray<{
    readonly matches: boolean;
    readonly value: WorkflowAvailability;
  }> = [
    { matches: !connectionExists, value: WorkflowAvailability.cases.ConnectionNeeded.make({}) },
    {
      matches: Predicate.isTagged(readiness, "NotReady"),
      value: WorkflowAvailability.cases.Unavailable.make(
        {
          reason: Predicate.isTagged(readiness, "NotReady")
            ? readiness.reason
            : "Slack Connection unavailable",
        },
        { disableChecks: true },
      ),
    },
  ];
  return (
    availabilityRules.find(({ matches }) => matches)?.value ?? WorkflowAvailability.cases.Available.make({})
  );
};

export const make = Effect.gen(function* () {
  const client = yield* SlackClient;
  const connections = yield* ConnectionStore;
  const session = slackSession(connections);
  const emissions = yield* Ref.make<ReadonlyMap<string, AmbientEmission>>(new Map());
  const trackedRoots = yield* Ref.make<ReadonlyMap<string, AmbientRoot>>(new Map());

  const readEvents = Effect.fn("SlackSource.readEvents")(function* (
    subscriptions: ReadonlyArray<TriggerSubscription>,
    emissions: Ref.Ref<ReadonlyMap<string, AmbientEmission>>,
  ) {
    const connected = yield* session;
    const now = yield* Clock.currentTimeMillis;
    const nested = yield* Effect.forEach(
      subscriptions,
      (subscription) =>
        eventReaders[subscription.entry]?.(client, connected, subscription, now, emissions, trackedRoots) ??
        Effect.succeed([]),
      { concurrency: 1 },
    );
    return nested.flat();
  });

  const pollEvents = (subscriptions: ReadonlyArray<TriggerSubscription>, startedAtMillis: number) =>
    Stream.fromIterableEffect(
      readEvents(
        subscriptions.map((subscription) => withCatchUpWindow(subscription, startedAtMillis)),
        emissions,
      ),
    ).pipe(Stream.repeat(pollSchedule));

  const readers: SystemOptions["readers"] = {
    channel: () =>
      session.pipe(
        Effect.flatMap((connected) => client.channels(connected)),
        Effect.map((channels) =>
          channels.map(({ id: value, name }) => ({ value, name, listedIn: [] }) satisfies WorkflowOption),
        ),
      ),
    emoji: () =>
      session.pipe(
        Effect.flatMap((connected) => client.emojis(connected)),
        Effect.map((emojis) =>
          emojis.map((value) => ({ value, name: `:${value}:`, listedIn: [] }) satisfies WorkflowOption),
        ),
      ),
  };

  return {
    id: "slack",
    entries: slackEntries,
    availability: (_entry) =>
      connections.findSystem("slack").pipe(
        Effect.flatMap((connection) =>
          connection
            ? Effect.map(connections.readiness(connection.id), (readiness) =>
                availabilityFrom(true, readiness),
              )
            : Effect.succeed(availabilityFrom(false, null)),
        ),
        Effect.orElseSucceed(() =>
          WorkflowAvailability.cases.Unavailable.make({ reason: "Slack Connection unavailable" }),
        ),
      ),
    options: [{ system: "slack", readers }],
    observe: (subscriptions) =>
      subscriptions.length === 0
        ? Stream.empty
        : Stream.unwrap(
            Effect.map(Clock.currentTimeMillis, (startedAtMillis) =>
              pollEvents(subscriptions, startedAtMillis),
            ),
          ),
    acknowledge: (event, subscriptions) => {
      if (event.entry !== ambientKey || !Predicate.isTagged(event.key, "SlackConversation"))
        return Effect.void;
      const { channel, threadTs } = event.key;
      return Clock.currentTimeMillis.pipe(
        Effect.flatMap((atMillis) =>
          Ref.update(emissions, (current) =>
            subscriptions.reduce(
              (next, subscription) =>
                new Map(next).set(ambientEmissionKey(subscription, channel, threadTs), {
                  revision: event.revision,
                  atMillis,
                }),
              current,
            ),
          ),
        ),
      );
    },
  } satisfies TriggerSource;
});
