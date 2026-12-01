import type { SlackChannelId, SlackMessageTs, SlackWriteKey } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import type { ConnectionStoreService } from "./connection";
import { readJsonEventStream } from "./json-event-stream";
import { SourceFailure } from "./trigger-source";

export interface SlackSession {
  readonly team: string;
  readonly user: string;
  readonly token: Redacted.Redacted<string>;
}

export interface SlackMetadata {
  readonly eventType: string;
  readonly writeKey: string | null;
}

export interface SlackReaction {
  readonly name: string;
  readonly users: ReadonlyArray<string>;
}

export interface SlackMessage {
  readonly channel: string;
  readonly ts: string;
  readonly threadTs: string | null;
  readonly text: string;
  readonly user: string | null;
  readonly appId: string | null;
  readonly metadata: SlackMetadata | null;
  readonly reactions: ReadonlyArray<SlackReaction>;
}

export interface SlackChannel {
  readonly id: string;
  readonly name: string;
}

export interface SlackWriteLookup {
  readonly channel: SlackChannelId;
  readonly threadTs: SlackMessageTs | null;
  readonly writeKey: SlackWriteKey;
}

export interface SlackClientService {
  readonly searchMessages: (
    session: SlackSession,
    oldestMillis: number,
  ) => Effect.Effect<ReadonlyArray<SlackMessage>, SourceFailure>;
  readonly searchChannelMessages: (
    session: SlackSession,
    channel: string,
    oldestMillis: number,
  ) => Effect.Effect<ReadonlyArray<SlackMessage>, SourceFailure>;
  readonly history: (
    session: SlackSession,
    channel: string,
    oldestMillis: number,
  ) => Effect.Effect<ReadonlyArray<SlackMessage>, SourceFailure>;
  readonly reactions: (
    session: SlackSession,
    oldestMillis: number,
  ) => Effect.Effect<ReadonlyArray<SlackMessage>, SourceFailure>;
  readonly replies: (
    session: SlackSession,
    channel: string,
    threadTs: string,
  ) => Effect.Effect<ReadonlyArray<SlackMessage>, SourceFailure>;
  readonly findWrite: (
    session: SlackSession,
    lookup: SlackWriteLookup,
  ) => Effect.Effect<SlackMessage | null, SourceFailure>;
  readonly channels: (session: SlackSession) => Effect.Effect<ReadonlyArray<SlackChannel>, SourceFailure>;
  readonly emojis: (session: SlackSession) => Effect.Effect<ReadonlyArray<string>, SourceFailure>;
  readonly channelName: (session: SlackSession, channel: string) => Effect.Effect<string, SourceFailure>;
  readonly userName: (session: SlackSession, user: string) => Effect.Effect<string, SourceFailure>;
  readonly permalink: (
    session: SlackSession,
    channel: string,
    messageTs: string,
  ) => Effect.Effect<string, SourceFailure>;
}

export class SlackClient extends Context.Service<SlackClient, SlackClientService>()(
  "@cogwork/engine/slack-client/SlackClient",
) {}

const searchBoundaryPaddingMillis = Duration.toMillis(Duration.days(1));

export const timestampMillis = (timestamp: string) => Math.floor(Number(timestamp) * 1_000);

const searchAfterDate = (oldestMillis: number) =>
  DateTime.makeUnsafe(Math.max(0, oldestMillis - searchBoundaryPaddingMillis)).pipe(
    DateTime.formatIsoDateUtc,
  );

export const sourceFailure = (
  reason: SourceFailure["reason"],
  message: string,
  retryAfterMillis: number | null = null,
) => new SourceFailure({ source: "slack", reason, retryAfterMillis, message });

const RawReaction = Schema.Struct({
  name: Schema.String,
  users: Schema.optional(Schema.Array(Schema.String)),
});

const RawMetadata = Schema.Struct({
  event_type: Schema.String,
  event_payload: Schema.Record(Schema.String, Schema.Unknown),
});

const RawMessage = Schema.Struct({
  ts: Schema.String,
  text: Schema.optional(Schema.String),
  user: Schema.optional(Schema.String),
  channel: Schema.optional(Schema.Struct({ id: Schema.String })),
  channel_id: Schema.optional(Schema.String),
  thread_ts: Schema.optional(Schema.String),
  app_id: Schema.optional(Schema.String),
  metadata: Schema.optional(RawMetadata),
  reactions: Schema.optional(Schema.Array(RawReaction)),
});

const ResponseMetadata = Schema.Struct({ next_cursor: Schema.optional(Schema.String) });
const SearchResponse = Schema.Struct({
  ok: Schema.Literal(true),
  messages: Schema.Struct({
    matches: Schema.Array(RawMessage),
    paging: Schema.optional(Schema.Struct({ page: Schema.Finite, pages: Schema.Finite })),
  }),
});
const HistoryResponse = Schema.Struct({
  ok: Schema.Literal(true),
  messages: Schema.Array(RawMessage),
  response_metadata: Schema.optional(ResponseMetadata),
});
const ReactionsResponse = Schema.Struct({
  ok: Schema.Literal(true),
  items: Schema.Array(
    Schema.Struct({
      type: Schema.String,
      channel: Schema.optional(Schema.String),
      message: Schema.optional(RawMessage),
    }),
  ),
  response_metadata: Schema.optional(ResponseMetadata),
});
const ChannelsResponse = Schema.Struct({
  ok: Schema.Literal(true),
  channels: Schema.Array(Schema.Struct({ id: Schema.String, name: Schema.String })),
  response_metadata: Schema.optional(ResponseMetadata),
});
const EmojiResponse = Schema.Struct({
  ok: Schema.Literal(true),
  emoji: Schema.Record(Schema.String, Schema.String),
  categories: Schema.optional(
    Schema.Array(
      Schema.Struct({
        name: Schema.optional(Schema.String),
        emoji_names: Schema.optional(Schema.Array(Schema.String)),
      }),
    ),
  ),
});
const ChannelResponse = Schema.Struct({
  ok: Schema.Literal(true),
  channel: Schema.Struct({ name: Schema.String }),
});
const UserResponse = Schema.Struct({
  ok: Schema.Literal(true),
  user: Schema.Struct({
    name: Schema.String,
    real_name: Schema.optional(Schema.String),
    profile: Schema.optional(
      Schema.Struct({
        display_name: Schema.optional(Schema.String),
        real_name: Schema.optional(Schema.String),
      }),
    ),
  }),
});
const PermalinkResponse = Schema.Struct({ ok: Schema.Literal(true), permalink: Schema.String });
const SlackEnvelope = Schema.Struct({
  ok: Schema.Boolean,
  error: Schema.optional(Schema.String),
});

type RawMessageValue = typeof RawMessage.Type;

const normalizeMessage = (message: RawMessageValue, channel: string): SlackMessage => ({
  channel: message.channel_id ?? message.channel?.id ?? channel,
  ts: message.ts,
  threadTs: message.thread_ts ?? null,
  text: message.text ?? "",
  user: message.user ?? null,
  appId: message.app_id ?? null,
  metadata: message.metadata
    ? {
        eventType: message.metadata.event_type,
        writeKey:
          typeof message.metadata.event_payload.write_key === "string"
            ? message.metadata.event_payload.write_key
            : null,
      }
    : null,
  reactions: (message.reactions ?? []).map((reaction) => ({
    name: reaction.name,
    users: reaction.users ?? [],
  })),
});

const slackApi = "https://slack.com/api";
const slackRequestDeadline = "30 seconds";
const slackResponseByteLimit = 16 * 1024 * 1024;

const retryAfterMillis = (value: string | undefined) => {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1_000 : 0;
};

const authSlackErrors = new Set([
  "account_inactive",
  "invalid_auth",
  "not_authed",
  "token_expired",
  "token_revoked",
]);

const decodeSlack =
  <S extends Schema.Top>(schema: S) =>
  (input: unknown) =>
    Schema.decodeUnknownEffect(schema)(input).pipe(
      Effect.mapError(() => sourceFailure("decode", "Slack returned an unexpected response")),
    );

function callSlack(
  client: HttpClient.HttpClient,
  session: SlackSession,
  method: string,
  params: Readonly<Record<string, string>>,
) {
  return Effect.gen(function* () {
    const request = HttpClientRequest.get(`${slackApi}/${method}`).pipe(
      HttpClientRequest.setUrlParams(params),
      HttpClientRequest.bearerToken(Redacted.value(session.token)),
      HttpClientRequest.setHeader("accept", "application/json"),
    );
    const response = yield* client
      .execute(request)
      .pipe(Effect.mapError((error) => sourceFailure("unavailable", error.message)));
    const statusFailures = {
      401: () => sourceFailure("auth", "Slack rejected the Connection token"),
      403: () => sourceFailure("auth", "Slack rejected the Connection token"),
      429: () =>
        sourceFailure(
          "rate-limited",
          "Slack rate limited the request",
          retryAfterMillis(response.headers["retry-after"]),
        ),
    } satisfies Readonly<Record<number, () => SourceFailure>>;
    if (response.status !== 200) {
      const statusFailure = (statusFailures as Readonly<Record<number, () => SourceFailure>>)[
        response.status
      ];
      return yield* (
        statusFailure?.() ?? sourceFailure("unavailable", `Slack request failed (${response.status})`)
      );
    }
    const body = yield* readJsonEventStream(response, "Slack response", slackResponseByteLimit).pipe(
      Effect.mapError((error) => sourceFailure("decode", error.message)),
    );
    const envelope = yield* decodeSlack(SlackEnvelope)(body);
    if (envelope.ok) return body;
    const error = envelope.error ?? "unknown";
    const apiFailures = {
      ratelimited: () =>
        sourceFailure(
          "rate-limited",
          "Slack rate limited the request",
          retryAfterMillis(response.headers["retry-after"]),
        ),
    } satisfies Readonly<Record<string, () => SourceFailure>>;
    const authFailure = authSlackErrors.has(error)
      ? sourceFailure("auth", `Slack API error: ${error}`)
      : sourceFailure("unavailable", `Slack API error: ${error}`);
    const apiFailure = (apiFailures as Readonly<Record<string, () => SourceFailure>>)[error];
    return yield* apiFailure?.() ?? authFailure;
  }).pipe(
    Effect.timeoutOrElse({
      duration: slackRequestDeadline,
      orElse: () =>
        Effect.fail(sourceFailure("unavailable", `Slack request timed out after ${slackRequestDeadline}`)),
    }),
  );
}

export const makeHttpClient = (client: HttpClient.HttpClient): SlackClientService => {
  const writeLookupPageLimit = 10;
  const cursorPages = <A>(
    session: SlackSession,
    method: string,
    params: Readonly<Record<string, string>>,
    decode: (input: unknown) => Effect.Effect<A, SourceFailure>,
    pageOf: (value: A) => readonly [ReadonlyArray<SlackMessage>, string],
  ) =>
    Stream.paginate("", (cursor) =>
      callSlack(client, session, method, cursor ? { ...params, cursor } : params).pipe(
        Effect.flatMap(decode),
        Effect.map(pageOf),
        Effect.map(([messages, next]) => [messages, next ? Option.some(next) : Option.none()] as const),
      ),
    ).pipe(Stream.runCollect);

  const findWrite = Effect.fn("SlackClient.findWrite")(function* (
    session: SlackSession,
    lookup: SlackWriteLookup,
  ) {
    const method = lookup.threadTs ? "conversations.replies" : "conversations.history";
    const params = {
      channel: lookup.channel,
      include_all_metadata: "true",
      limit: "200",
      ...(lookup.threadTs ? { ts: lookup.threadTs } : {}),
    };
    const pages = yield* Stream.paginate({ cursor: "", page: 0 }, ({ cursor, page }) =>
      callSlack(client, session, method, cursor ? { ...params, cursor } : params).pipe(
        Effect.flatMap(decodeSlack(HistoryResponse)),
        Effect.map((response) => {
          const messages = response.messages.map((message) => normalizeMessage(message, lookup.channel));
          const message = messages.find(
            ({ metadata }) =>
              metadata?.eventType === "cogwork_write" && metadata.writeKey === lookup.writeKey,
          );
          const nextCursor = response.response_metadata?.next_cursor ?? "";
          const shouldContinue = !message && nextCursor !== "" && page + 1 < writeLookupPageLimit;
          return [
            [{ message: message ?? null, nextCursor }],
            shouldContinue ? Option.some({ cursor: nextCursor, page: page + 1 }) : Option.none(),
          ] as const;
        }),
      ),
    ).pipe(Stream.runCollect);
    const message = pages.find((page) => page.message)?.message ?? null;
    if (message) return message;
    const truncated = pages.at(-1)?.nextCursor;
    return truncated
      ? yield* sourceFailure("unavailable", "Slack write lookup exceeded the page limit")
      : null;
  });

  const searchMessages = (session: SlackSession, query: string, oldestMillis: number) =>
    Stream.paginate(1, (page) =>
      callSlack(client, session, "search.messages", {
        query,
        sort: "timestamp",
        sort_dir: "asc",
        highlight: "false",
        count: "100",
        page: String(page),
      }).pipe(
        Effect.flatMap(decodeSlack(SearchResponse)),
        Effect.map((response) => {
          const paging = response.messages.paging;
          return [
            response.messages.matches.map((message) => normalizeMessage(message, message.channel_id ?? "")),
            paging && paging.page < paging.pages ? Option.some(page + 1) : Option.none(),
          ] as const;
        }),
      ),
    ).pipe(
      Stream.filter((message) => timestampMillis(message.ts) > oldestMillis),
      Stream.runCollect,
    );

  const channelName = Effect.fn("SlackClient.channelName")((session: SlackSession, channel: string) =>
    callSlack(client, session, "conversations.info", { channel }).pipe(
      Effect.flatMap(decodeSlack(ChannelResponse)),
      Effect.map((response) => response.channel.name),
    ),
  );

  return {
    searchMessages: Effect.fn("SlackClient.searchMessages")((session, oldestMillis) =>
      searchMessages(session, `<@${session.user}> after:${searchAfterDate(oldestMillis)}`, oldestMillis),
    ),
    searchChannelMessages: Effect.fn("SlackClient.searchChannelMessages")(
      function* (session, channel, oldestMillis) {
        const name = yield* channelName(session, channel);
        const messages = yield* searchMessages(
          session,
          `in:${name} after:${searchAfterDate(oldestMillis)}`,
          oldestMillis,
        );
        return messages.filter((message) => message.channel === channel);
      },
    ),
    history: Effect.fn("SlackClient.history")((session, channel, oldestMillis) =>
      cursorPages(
        session,
        "conversations.history",
        {
          channel,
          oldest: (oldestMillis / 1_000).toFixed(3),
          include_all_metadata: "true",
          limit: "200",
        },
        decodeSlack(HistoryResponse),
        (response) => [
          response.messages.map((message) => normalizeMessage(message, channel)),
          response.response_metadata?.next_cursor ?? "",
        ],
      ),
    ),
    reactions: Effect.fn("SlackClient.reactions")((session, oldestMillis) =>
      callSlack(client, session, "reactions.list", {
        user: session.user,
        full: "true",
        limit: "1000",
      }).pipe(
        Effect.flatMap(decodeSlack(ReactionsResponse)),
        Effect.map((response) =>
          response.items.flatMap((item) => {
            const isMessageItem =
              item.type === "message" && item.channel !== undefined && item.message !== undefined;
            return isMessageItem ? [normalizeMessage(item.message, item.channel)] : [];
          }),
        ),
        Effect.map((messages) => messages.filter((item) => timestampMillis(item.ts) > oldestMillis)),
      ),
    ),
    replies: Effect.fn("SlackClient.replies")((session, channel, threadTs) =>
      cursorPages(
        session,
        "conversations.replies",
        { channel, ts: threadTs, include_all_metadata: "true", limit: "200" },
        decodeSlack(HistoryResponse),
        (response) => [
          response.messages.map((message) => normalizeMessage(message, channel)),
          response.response_metadata?.next_cursor ?? "",
        ],
      ),
    ),
    findWrite,
    channels: Effect.fn("SlackClient.channels")((session) =>
      Stream.paginate("", (cursor) =>
        callSlack(client, session, "conversations.list", {
          types: "public_channel,private_channel",
          exclude_archived: "true",
          limit: "200",
          ...(cursor ? { cursor } : {}),
        }).pipe(
          Effect.flatMap(decodeSlack(ChannelsResponse)),
          Effect.map((response) => {
            const next = response.response_metadata?.next_cursor ?? "";
            return [response.channels, next ? Option.some(next) : Option.none()] as const;
          }),
        ),
      ).pipe(Stream.runCollect),
    ),
    emojis: Effect.fn("SlackClient.emojis")((session) =>
      callSlack(client, session, "emoji.list", { include_categories: "true" }).pipe(
        Effect.flatMap(decodeSlack(EmojiResponse)),
        Effect.map((response) =>
          [
            ...new Set([
              ...Object.keys(response.emoji),
              ...(response.categories ?? []).flatMap((category) => category.emoji_names ?? []),
            ]),
          ].toSorted(),
        ),
      ),
    ),
    channelName,
    userName: Effect.fn("SlackClient.userName")((session, user) =>
      callSlack(client, session, "users.info", { user }).pipe(
        Effect.flatMap(decodeSlack(UserResponse)),
        Effect.map(
          (response) =>
            response.user.profile?.display_name ||
            response.user.profile?.real_name ||
            response.user.real_name ||
            response.user.name,
        ),
      ),
    ),
    permalink: Effect.fn("SlackClient.permalink")((session, channel, messageTs) =>
      callSlack(client, session, "chat.getPermalink", { channel, message_ts: messageTs }).pipe(
        Effect.flatMap(decodeSlack(PermalinkResponse)),
        Effect.map((response) => response.permalink),
      ),
    ),
  };
};

export const httpClientLayer = Layer.effect(SlackClient, Effect.map(HttpClient.HttpClient, makeHttpClient));

export const slackSession = Effect.fn("SlackSource.session")(function* (connections: ConnectionStoreService) {
  const found = yield* connections
    .findSystem("slack")
    .pipe(Effect.mapError((error) => sourceFailure("connection-not-ready", error.message)));
  const connection = yield* found
    ? Effect.succeed(found)
    : sourceFailure("connection-not-ready", "Slack Connection is not established");
  const credential = yield* connections
    .bearer(connection.id)
    .pipe(Effect.mapError((error) => sourceFailure("connection-not-ready", error.message)));
  const identity = yield* credential.identity
    ? Effect.succeed(credential.identity)
    : sourceFailure("connection-not-ready", "Slack Connection identity is unavailable");
  return {
    team: identity.organization,
    user: identity.actorUserId,
    token: credential.token,
  } satisfies SlackSession;
});
