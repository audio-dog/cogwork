import {
  Connection,
  ConnectionReadiness,
  connectionIdOf,
  SlackChannelId,
  SlackMessageTs,
  SlackTeamId,
  SlackWriteKey,
  WorkflowActionTarget,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as HttpClient from "effect/http/HttpClient";
import type * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Predicate from "effect/Predicate";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";

import type { ConnectionStoreService } from "./connections/connection";
import type { Credential } from "./connections/credential-store";
import type { SlackMessage, SlackSession } from "./slack-client";
import { make } from "./slack-write";

const slackConnection = () =>
  Connection.make({
    id: connectionIdOf("slack", "T123"),
    system: "slack",
    account: "T123",
    status: "established",
  });
const session: SlackSession = {
  team: "T123",
  user: "U123",
  token: Redacted.make("xoxp-test"),
};
const messageTarget = (channel: string, ts: string, threadTs: string) =>
  WorkflowActionTarget.cases.SlackMessage.make({
    team: SlackTeamId.make(session.team),
    channel: SlackChannelId.make(channel),
    ts: SlackMessageTs.make(ts),
    threadTs: SlackMessageTs.make(threadTs),
  });
const connections: ConnectionStoreService = {
  overview: Effect.die("unused"),
  find: () => Effect.succeed(slackConnection()),
  findSystem: () => Effect.succeed(slackConnection()),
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

const PostBody = Schema.Struct({
  channel: Schema.String,
  text: Schema.String,
  thread_ts: Schema.optional(Schema.String),
  metadata: Schema.Struct({
    event_type: Schema.Literal("cogwork_write"),
    event_payload: Schema.Struct({ write_key: Schema.String }),
  }),
});

const ReactionBody = Schema.Struct({
  channel: Schema.String,
  timestamp: Schema.String,
  name: Schema.String,
});

const DraftBody = Schema.Struct({
  jsonrpc: Schema.Literal("2.0"),
  id: Schema.String,
  method: Schema.Literal("tools/call"),
  params: Schema.Struct({
    name: Schema.Literal("slack_send_message_draft"),
    arguments: Schema.Struct({
      channel_id: Schema.String,
      message: Schema.String,
      thread_ts: Schema.optional(Schema.String),
    }),
  }),
});

const requestText = (request: HttpClientRequest.HttpClientRequest) => {
  assert.strictEqual(request.body._tag, "Uint8Array");
  if (!Predicate.isTagged(request.body, "Uint8Array")) throw new Error("expected JSON request body");
  return new TextDecoder().decode(request.body.body);
};
const decodePostBody = Schema.decodeEffect(Schema.fromJsonString(PostBody));
const decodeReactionBody = Schema.decodeEffect(Schema.fromJsonString(ReactionBody));
const decodeDraftBody = Schema.decodeEffect(Schema.fromJsonString(DraftBody));
const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

const response = (request: HttpClientRequest.HttpClientRequest, body: Schema.JsonObject, status = 200) =>
  HttpClientResponse.fromWeb(
    request,
    Response.json(body, {
      status,
      headers: status === 429 ? { "retry-after": "12" } : undefined,
    }),
  );

interface SlackState {
  readonly history: ReadonlyArray<SlackMessage>;
  readonly replies: ReadonlyArray<SlackMessage>;
}

const slackClient = (state: Ref.Ref<SlackState>) => ({
  findWrite: (
    _session: SlackSession,
    lookup: { readonly threadTs: string | null; readonly writeKey: string },
  ) =>
    Ref.get(state).pipe(
      Effect.map(
        (current) =>
          (lookup.threadTs ? current.replies : current.history).find(
            ({ metadata }) =>
              metadata?.eventType === "cogwork_write" && metadata.writeKey === lookup.writeKey,
          ) ?? null,
      ),
    ),
});

describe("Slack write port", () => {
  it.effect("reads post write keys back before sending a retry", () =>
    Effect.gen(function* () {
      const state = yield* Ref.make<SlackState>({ history: [], replies: [] });
      const posts = yield* Ref.make<ReadonlyArray<typeof PostBody.Type>>([]);
      const recordPost = (request: HttpClientRequest.HttpClientRequest, body: typeof PostBody.Type) => {
        const ts = body.thread_ts ? "902.000" : "901.000";
        const posted: SlackMessage = {
          channel: body.channel,
          ts,
          threadTs: body.thread_ts ?? null,
          text: body.text,
          user: session.user,
          appId: "A0CD4UYHKPX",
          metadata: {
            eventType: body.metadata.event_type,
            writeKey: body.metadata.event_payload.write_key,
          },
          reactions: [],
        };
        return Ref.update(posts, (current) => [...current, body]).pipe(
          Effect.andThen(
            Ref.update(state, (current) =>
              body.thread_ts
                ? { ...current, replies: [...current.replies, posted] }
                : { ...current, history: [...current.history, posted] },
            ),
          ),
          Effect.map(() => response(request, { ok: true, channel: body.channel, ts })),
        );
      };
      const postMessage = (request: HttpClientRequest.HttpClientRequest, url: URL) => {
        assert.strictEqual(url.pathname, "/api/chat.postMessage");
        return decodePostBody(requestText(request)).pipe(
          Effect.orDie,
          Effect.flatMap((body) => recordPost(request, body)),
        );
      };
      const http = HttpClient.make(postMessage);
      const slack = make(slackClient(state), http, connections);
      const item = messageTarget("C123", "900.000", "900.000");

      const sent = yield* slack.sendMessage(
        SlackChannelId.make("C456"),
        "Hello",
        SlackWriteKey.make("send-key"),
      );
      const retriedSend = yield* slack.sendMessage(
        SlackChannelId.make("C456"),
        "Hello",
        SlackWriteKey.make("send-key"),
      );
      const replied = yield* slack.replyInThread(item, "On it", SlackWriteKey.make("reply-key"));
      const retriedReply = yield* slack.replyInThread(item, "On it", SlackWriteKey.make("reply-key"));

      assert.strictEqual((yield* Ref.get(posts)).length, 2);
      assert.strictEqual(sent.ts, "901.000");
      assert.strictEqual(retriedSend.ts, "901.000");
      assert.strictEqual(replied.ts, "902.000");
      assert.strictEqual(retriedReply.ts, "902.000");
    }),
  );

  it.effect("treats already_reacted as complete and sends the emoji name", () =>
    Effect.gen(function* () {
      const state = yield* Ref.make<SlackState>({ history: [], replies: [] });
      const reactions = yield* Ref.make<ReadonlyArray<typeof ReactionBody.Type>>([]);
      const addReaction = (request: HttpClientRequest.HttpClientRequest, url: URL) => {
        assert.strictEqual(url.pathname, "/api/reactions.add");
        return decodeReactionBody(requestText(request)).pipe(
          Effect.orDie,
          Effect.flatMap((body) => Ref.update(reactions, (current) => [...current, body])),
          Effect.map(() => response(request, { ok: false, error: "already_reacted" })),
        );
      };
      const http = HttpClient.make(addReaction);
      const slack = make(slackClient(state), http, connections);

      const result = yield* Effect.exit(
        slack.addReaction(messageTarget("C123", "900.000", "900.000"), "eyes"),
      );

      assert.strictEqual(result._tag, "Success");
      assert.deepStrictEqual(yield* Ref.get(reactions), [
        { channel: "C123", timestamp: "900.000", name: "eyes" },
      ]);
    }),
  );

  it.effect("returns a retryable write failure for Slack 429", () =>
    Effect.gen(function* () {
      const state = yield* Ref.make<SlackState>({ history: [], replies: [] });
      const http = HttpClient.make((request) =>
        Effect.succeed(response(request, { ok: false, error: "ratelimited" }, 429)),
      );
      const slack = make(slackClient(state), http, connections);

      const failure = yield* Effect.flip(
        slack.sendMessage(SlackChannelId.make("C123"), "Hello", SlackWriteKey.make("write-key")),
      );

      assert.strictEqual(failure.reason, "rate-limited");
      assert.isTrue(failure.retryable);
    }),
  );

  it.effect("times out a stalled post response body", () =>
    Effect.gen(function* () {
      const state = yield* Ref.make<SlackState>({ history: [], replies: [] });
      const slack = make(
        slackClient(state),
        HttpClient.make((request) =>
          Effect.succeed(
            HttpClientResponse.fromWeb(
              request,
              new Response(new ReadableStream({ start() {} }), {
                headers: { "content-type": "application/json" },
              }),
            ),
          ),
        ),
        connections,
      );
      const pending = yield* Effect.flip(
        slack.sendMessage(SlackChannelId.make("C123"), "Hello", SlackWriteKey.make("write-key")),
      ).pipe(Effect.forkChild({ startImmediately: true }));

      yield* TestClock.adjust("30 seconds");
      const failure = yield* Fiber.join(pending);

      assert.strictEqual(failure.reason, "unavailable");
      assert.isTrue(failure.retryable);
    }),
  );

  it.effect("calls the Slack Plugin draft tool with the item's thread", () =>
    Effect.gen(function* () {
      const state = yield* Ref.make<SlackState>({ history: [], replies: [] });
      const drafts = yield* Ref.make<ReadonlyArray<typeof DraftBody.Type>>([]);
      const sendDraft = (request: HttpClientRequest.HttpClientRequest, url: URL) => {
        assert.strictEqual(url.toString(), "https://mcp.slack.com/mcp");
        return decodeDraftBody(requestText(request)).pipe(
          Effect.tap((body) => Ref.update(drafts, (current) => [...current, body])),
          Effect.flatMap((body) =>
            encodeJson({
              jsonrpc: "2.0",
              id: body.id,
              result: { content: [{ type: "text", text: "Draft created" }] },
            }),
          ),
          Effect.orDie,
          Effect.map((result) =>
            HttpClientResponse.fromWeb(
              request,
              new Response(`data: ${result}\n\n`, {
                headers: { "content-type": "text/event-stream" },
              }),
            ),
          ),
        );
      };
      const http = HttpClient.make(sendDraft);
      const slack = make(slackClient(state), http, connections);

      const result = yield* Effect.exit(
        slack.draftReply(messageTarget("C123", "902.000", "900.000"), "Looks good"),
      );

      assert.strictEqual(result._tag, "Success");
      assert.deepNestedInclude((yield* Ref.get(drafts))[0], {
        params: {
          name: "slack_send_message_draft",
          arguments: { channel_id: "C123", message: "Looks good", thread_ts: "900.000" },
        },
      });
    }),
  );

  it.effect("classifies a draft error response as a known permanent failure", () =>
    Effect.gen(function* () {
      const state = yield* Ref.make<SlackState>({ history: [], replies: [] });
      const http = HttpClient.make((request) =>
        Effect.succeed(
          response(request, {
            jsonrpc: "2.0",
            id: "draft",
            error: { code: -32_602, message: "Draft rejected" },
          }),
        ),
      );
      const slack = make(slackClient(state), http, connections);

      const failure = yield* Effect.flip(
        slack.draftReply(messageTarget("C123", "902.000", "900.000"), "Looks good"),
      );

      assert.strictEqual(failure.reason, "invalid");
      assert.isFalse(failure.retryable);
    }),
  );

  it.effect("classifies a draft server failure as an unknown outcome", () =>
    Effect.gen(function* () {
      const state = yield* Ref.make<SlackState>({ history: [], replies: [] });
      const http = HttpClient.make((request) =>
        Effect.succeed(response(request, { error: "server failure" }, 500)),
      );
      const slack = make(slackClient(state), http, connections);

      const failure = yield* Effect.flip(
        slack.draftReply(messageTarget("C123", "902.000", "900.000"), "Looks good"),
      );

      assert.strictEqual(failure.reason, "draft-outcome-unknown");
      assert.isFalse(failure.retryable);
    }),
  );

  it.effect("classifies a stalled draft body as an unknown outcome", () =>
    Effect.gen(function* () {
      const state = yield* Ref.make<SlackState>({ history: [], replies: [] });
      const slack = make(
        slackClient(state),
        HttpClient.make((request) =>
          Effect.succeed(
            HttpClientResponse.fromWeb(
              request,
              new Response(new ReadableStream({ start() {} }), {
                headers: { "content-type": "application/json" },
              }),
            ),
          ),
        ),
        connections,
      );
      const pending = yield* Effect.flip(
        slack.draftReply(messageTarget("C123", "902.000", "900.000"), "Looks good"),
      ).pipe(Effect.forkChild({ startImmediately: true }));

      yield* TestClock.adjust("30 seconds");
      const failure = yield* Fiber.join(pending);

      assert.strictEqual(failure.reason, "draft-outcome-unknown");
      assert.isFalse(failure.retryable);
    }),
  );
});
