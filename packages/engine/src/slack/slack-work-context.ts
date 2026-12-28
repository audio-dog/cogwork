import { RunPlanWorkContextComment, RunPlanWorkContextProse } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";

import {
  type SlackClientService,
  type SlackMessage,
  type SlackSession,
  timestampMillis,
} from "../slack-client";
import type { SourceFailure } from "../triggers/trigger-source";

export const rootTimestampOf = (message: SlackMessage) => message.threadTs ?? message.ts;

const isContextLookupFailure = (failure: SourceFailure) =>
  failure.reason === "unavailable" || failure.reason === "decode";

const withContextFallback = <A>(lookup: Effect.Effect<A, SourceFailure>, fallback: A) =>
  lookup.pipe(Effect.catchIf(isContextLookupFailure, () => Exit.succeed(fallback)));

export const mentionedUserIds = (text: string) =>
  [...text.matchAll(/<@([^>|]+)(?:\|[^>]+)?>/g)].flatMap((match) => (match[1] ? [match[1]] : []));

export const resolvedWorkContext = Effect.fn("SlackSource.workContext")(function* (
  client: SlackClientService,
  session: SlackSession,
  selected: SlackMessage,
  thread: ReadonlyArray<SlackMessage>,
  heading: string,
) {
  const channelName = yield* withContextFallback(
    client.channelName(session, selected.channel),
    selected.channel,
  );
  const permalink = yield* withContextFallback(client.permalink(session, selected.channel, selected.ts), "");
  const mentionedUsers = thread.flatMap((message) => mentionedUserIds(message.text));
  const users = [
    ...new Set([...thread.flatMap((message) => (message.user ? [message.user] : [])), ...mentionedUsers]),
  ];
  const names = new Map(
    yield* Effect.forEach(
      users,
      (user) =>
        Effect.map(
          withContextFallback(client.userName(session, user), user),
          (name) => [user, name] as const,
        ),
      { concurrency: 1 },
    ),
  );
  const authorOf = (message: SlackMessage) =>
    message.user ? (names.get(message.user) ?? message.user) : "Slack";
  const resolvedText = (message: SlackMessage) =>
    message.text.replaceAll(
      /<@([^>|]+)(?:\|[^>]+)?>/g,
      (_mention, user: string) => `@${names.get(user) ?? user}`,
    );
  const permalinkLine = permalink ? [`Permalink: ${permalink}`] : [];
  return RunPlanWorkContextProse.make({
    body: [
      `${heading} in #${channelName}`,
      ...permalinkLine,
      "",
      `${authorOf(selected)}: ${resolvedText(selected)}`,
    ].join("\n"),
    comments: thread.flatMap((message) =>
      message.ts === selected.ts
        ? []
        : [
            RunPlanWorkContextComment.make({
              author: authorOf(message),
              authorAssociation: null,
              body: resolvedText(message),
              createdAtMillis: timestampMillis(message.ts),
            }),
          ],
    ),
  });
});

export const hydratedThread = Effect.fn("SlackSource.hydratedThread")(function* (
  client: SlackClientService,
  session: SlackSession,
  message: SlackMessage,
) {
  const replyLookup = yield* client.replies(session, message.channel, rootTimestampOf(message)).pipe(
    Effect.map((thread) => ({ thread, fromSlack: true }) as const),
    Effect.catchIf(isContextLookupFailure, () =>
      Effect.succeed({ thread: [message], fromSlack: false } as const),
    ),
  );
  const thread = replyLookup.thread;
  const hydrated = thread.find((candidate) => candidate.ts === message.ts);
  const selected = hydrated ?? message;
  const complete = thread.some((candidate) => candidate.ts === selected.ts) ? thread : [selected, ...thread];
  return {
    selected,
    selectedFromThread: replyLookup.fromSlack && hydrated !== undefined,
    thread: complete,
  } as const;
});
