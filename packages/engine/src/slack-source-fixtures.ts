import {
  Connection,
  ConnectionReadiness,
  connectionIdOf,
  WorkflowCatalogKey,
  WorkflowId,
  WorkflowNodeId,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import { ConnectionStore, type ConnectionStoreService } from "./connections/connection";
import type { Credential } from "./connections/credential-store";
import { SlackClient, type SlackClientService, type SlackMessage, type SlackSession } from "./slack-client";
import { SourceFailure, type TriggerSubscription } from "./triggers/trigger-source";

const slackConnection = Connection.make({
  id: connectionIdOf("slack", "T123"),
  system: "slack",
  account: "T123",
  status: "established",
});

export const session: SlackSession = {
  team: "T123",
  user: "U123",
  token: Redacted.make("xoxp-test"),
};

export const connectionStore: ConnectionStoreService = {
  overview: Effect.succeed({
    connections: [
      { system: "slack", connection: slackConnection, readiness: ConnectionReadiness.cases.Ready.make({}) },
    ],
  }),
  find: () => Exit.succeed(slackConnection),
  findSystem: () => Exit.succeed(slackConnection),
  bearer: () =>
    Effect.succeed({
      source: "stored-oauth",
      token: session.token,
      identity: { organization: session.team, actorUserId: session.user },
    } satisfies Credential),
  readiness: () => Effect.succeed(ConnectionReadiness.cases.Ready.make({})),
  requireReady: () => Effect.void,
  requireSystemReady: () => Effect.void,
  establish: () => Effect.die("unused"),
  revoke: () => Effect.die("unused"),
  remove: () => Effect.die("unused"),
};

export const message = (input: Partial<SlackMessage> & Pick<SlackMessage, "ts" | "text">): SlackMessage => ({
  channel: "C123",
  threadTs: null,
  user: "U456",
  appId: null,
  metadata: null,
  reactions: [],
  ...input,
});

const mentioned = message({ ts: "90.000", text: "Could <@U123> review this?" });
const reply = message({
  ts: "91.000",
  threadTs: mentioned.ts,
  text: "<@U789|Morgan> added the reproduction steps.",
  user: "U789",
});
const userNames = new Map([
  ["U123", "Morgan"],
  ["U456", "Taylor"],
  ["U789", "Morgan"],
]);

interface SlackClientState {
  readonly search: ReadonlyArray<SlackMessage>;
  readonly history: ReadonlyArray<SlackMessage>;
  readonly reactions: ReadonlyArray<SlackMessage>;
  readonly replies: ReadonlyArray<SlackMessage>;
  readonly failure: SourceFailure | null;
  readonly contextFailure?: SourceFailure;
}

export class SlackClientStateRef extends Context.Service<SlackClientStateRef, Ref.Ref<SlackClientState>>()(
  "@cogwork/engine/slack-source-fixtures/SlackClientStateRef",
) {
  static readonly layer = Layer.effect(
    SlackClientStateRef,
    Ref.make<SlackClientState>({
      search: [mentioned],
      history: [],
      reactions: [],
      replies: [mentioned, reply],
      failure: null,
    }),
  );
}

export const clientLayer: Layer.Layer<SlackClient | SlackClientStateRef> = Layer.effect(
  SlackClient,
  Effect.gen(function* () {
    const stateRef = yield* SlackClientStateRef;
    const read = (select: (state: SlackClientState) => ReadonlyArray<SlackMessage>) =>
      Ref.get(stateRef).pipe(
        Effect.flatMap((state) => (state.failure ? state.failure : Effect.succeed(select(state)))),
      );
    const readContext = <A>(select: (state: SlackClientState) => A) =>
      Ref.get(stateRef).pipe(
        Effect.flatMap((state) =>
          state.contextFailure ? state.contextFailure : Effect.succeed(select(state)),
        ),
      );
    return {
      searchMessages: () => read((state) => state.search),
      searchChannelMessages: () => read((state) => state.search),
      history: () => read((state) => state.history),
      reactions: () => read((state) => state.reactions),
      replies: () => readContext((state) => state.replies),
      findWrite: (_session, lookup) =>
        readContext(
          (state) =>
            (lookup.threadTs ? state.replies : state.history).find(
              ({ metadata }) => metadata?.writeKey === lookup.writeKey,
            ) ?? null,
        ),
      channels: () => Effect.succeed([{ id: "C123", name: "reviews" }]),
      emojis: () => Effect.succeed(["eyes"]),
      channelName: () => readContext(() => "reviews"),
      userName: (_session, user) => readContext(() => userNames.get(user) ?? user),
      permalink: () => readContext(() => "https://example.slack.com/archives/C123/p90000"),
    } satisfies SlackClientService;
  }),
).pipe(Layer.provideMerge(SlackClientStateRef.layer));

export const subscription = (
  entry: string,
  parameters: TriggerSubscription["parameters"],
): TriggerSubscription => ({
  workflow: WorkflowId.make("slack-review"),
  trigger: WorkflowNodeId.make("slack-trigger"),
  operation: WorkflowNodeId.make("review"),
  entry: WorkflowCatalogKey.make(entry),
  parameters,
  filters: [],
  workspaces: [],
  catchUp: { since: 0 },
});

export const testLayer = Layer.mergeAll(Layer.succeed(ConnectionStore, connectionStore), clientLayer);
