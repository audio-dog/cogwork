import { SlackChannelId, SlackMessageTs, SlackWriteKey } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as HttpClient from "effect/http/HttpClient";
import type * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Ref from "effect/Ref";

import { makeHttpClient } from "./slack-client";
import { session } from "./slack-source-fixtures";

type SlackResponseBody = Parameters<typeof Response.json>[0];

const respondJsonAfter =
  (inspect: (url: URL) => void, body: SlackResponseBody) =>
  (request: HttpClientRequest.HttpClientRequest, url: URL) => {
    inspect(url);
    return Effect.succeed(HttpClientResponse.fromWeb(request, Response.json(body)));
  };

describe("Slack HTTP client", () => {
  it.effect("reports Slack HTTP 429 Retry-After as milliseconds", () =>
    Effect.gen(function* () {
      const http = HttpClient.make((request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            Response.json(
              { ok: false, error: "ratelimited" },
              {
                status: 429,
                headers: { "retry-after": "12" },
              },
            ),
          ),
        ),
      );
      const client = makeHttpClient(http);
      const failure = yield* Effect.flip(client.emojis(session));

      assert.strictEqual(failure.reason, "rate-limited");
      assert.strictEqual(failure.retryAfterMillis, 12_000);
    }),
  );

  it.effect("reports a Slack ratelimited body with no Retry-After as the default cooldown", () =>
    Effect.gen(function* () {
      const http = HttpClient.make((request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(request, Response.json({ ok: false, error: "ratelimited" })),
        ),
      );
      const failure = yield* Effect.flip(makeHttpClient(http).emojis(session));

      assert.strictEqual(failure.reason, "rate-limited");
      assert.strictEqual(failure.retryAfterMillis, 60_000);
    }),
  );

  it.effect("reports a Slack HTTP 429 with an exponent Retry-After as a failure", () =>
    Effect.gen(function* () {
      const http = HttpClient.make((request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new Response(null, { status: 429, headers: { "retry-after": "1e306" } }),
          ),
        ),
      );
      const failure = yield* Effect.flip(makeHttpClient(http).emojis(session));

      assert.strictEqual(failure.reason, "rate-limited");
      assert.strictEqual(failure.retryAfterMillis, 60_000);
    }),
  );

  it.effect("reads search result channel IDs", () =>
    Effect.gen(function* () {
      const http = HttpClient.make((request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            Response.json({
              ok: true,
              messages: {
                matches: [
                  {
                    channel: { id: "C123", name: "reviews" },
                    ts: "90.000",
                    text: "Could <@U123> review this?",
                  },
                ],
                paging: { page: 1, pages: 1 },
              },
            }),
          ),
        ),
      );

      const messages = yield* makeHttpClient(http).searchMessages(session, 0);

      assert.strictEqual(messages[0]?.channel, "C123");
    }),
  );

  it.effect("bounds mention search to the catch-up date", () =>
    Effect.gen(function* () {
      const http = HttpClient.make(
        respondJsonAfter(
          (url) => assert.strictEqual(url.searchParams.get("query"), "<@U123> after:2026-10-28"),
          {
            ok: true,
            messages: { matches: [], paging: { page: 1, pages: 1 } },
          },
        ),
      );

      yield* makeHttpClient(http).searchMessages(session, 1_793_275_200_000);
    }),
  );

  it.effect("bounds channel search to the selected channel and catch-up date", () =>
    Effect.gen(function* () {
      const requests = yield* Ref.make<ReadonlyArray<URL>>([]);
      const body = {
        ok: true,
        channel: { name: "reviews" },
        messages: {
          matches: [
            { channel_id: "C123", ts: "1793275201.000", text: "Selected channel" },
            { channel_id: "C999", ts: "1793275202.000", text: "Other channel" },
          ],
          paging: { page: 1, pages: 1 },
        },
      };
      const http = HttpClient.make((request, url) =>
        Ref.update(requests, (current) => [...current, url]).pipe(
          Effect.map(() => HttpClientResponse.fromWeb(request, Response.json(body))),
        ),
      );

      const messages = yield* makeHttpClient(http).searchChannelMessages(session, "C123", 1_793_275_200_000);
      const [channelRequest, searchRequest] = yield* Ref.get(requests);

      assert.strictEqual(channelRequest?.pathname, "/api/conversations.info");
      assert.strictEqual(channelRequest?.searchParams.get("channel"), "C123");
      assert.strictEqual(searchRequest?.pathname, "/api/search.messages");
      assert.strictEqual(searchRequest?.searchParams.get("query"), "in:reviews after:2026-10-28");
      assert.deepStrictEqual(
        messages.map(({ channel }) => channel),
        ["C123"],
      );
    }),
  );

  it.effect("bounds channel history to the catch-up instant", () =>
    Effect.gen(function* () {
      const http = HttpClient.make(
        respondJsonAfter((url) => assert.strictEqual(url.searchParams.get("oldest"), "1793275200.000"), {
          ok: true,
          messages: [],
          response_metadata: { next_cursor: "" },
        }),
      );

      yield* makeHttpClient(http).history(session, "C123", 1_793_275_200_000);
    }),
  );

  it.effect("finds write metadata through conversation history and replies", () =>
    Effect.gen(function* () {
      const methods = yield* Ref.make<ReadonlyArray<string>>([]);
      const respond = (request: HttpClientRequest.HttpClientRequest, url: URL) => {
        const method = url.pathname.slice("/api/".length);
        assert.strictEqual(url.searchParams.get("include_all_metadata"), "true");
        const body = {
          ok: true,
          messages: [
            {
              ts: method === "conversations.replies" ? "902.000" : "901.000",
              thread_ts: method === "conversations.replies" ? "900.000" : undefined,
              metadata: {
                event_type: "cogwork_write",
                event_payload: { write_key: method === "conversations.replies" ? "reply-key" : "send-key" },
              },
            },
          ],
          response_metadata: { next_cursor: "" },
        };
        return Ref.update(methods, (current) => [...current, method]).pipe(
          Effect.map(() => HttpClientResponse.fromWeb(request, Response.json(body))),
        );
      };
      const client = makeHttpClient(HttpClient.make(respond));

      const sent = yield* client.findWrite(session, {
        channel: SlackChannelId.make("C123"),
        threadTs: null,
        writeKey: SlackWriteKey.make("send-key"),
      });
      const replied = yield* client.findWrite(session, {
        channel: SlackChannelId.make("C123"),
        threadTs: SlackMessageTs.make("900.000"),
        writeKey: SlackWriteKey.make("reply-key"),
      });

      assert.strictEqual(sent?.ts, "901.000");
      assert.strictEqual(replied?.ts, "902.000");
      assert.deepStrictEqual(yield* Ref.get(methods), ["conversations.history", "conversations.replies"]);
    }),
  );

  it.effect("fails closed when a write lookup exceeds its page limit", () =>
    Effect.gen(function* () {
      const requests = yield* Ref.make(0);
      const http = HttpClient.make((request) =>
        Ref.updateAndGet(requests, (count) => count + 1).pipe(
          Effect.map((count) =>
            HttpClientResponse.fromWeb(
              request,
              Response.json({
                ok: true,
                messages: [],
                response_metadata: { next_cursor: `page-${count}` },
              }),
            ),
          ),
        ),
      );

      const failure = yield* Effect.flip(
        makeHttpClient(http).findWrite(session, {
          channel: SlackChannelId.make("C123"),
          threadTs: null,
          writeKey: SlackWriteKey.make("send-key"),
        }),
      );

      assert.strictEqual(yield* Ref.get(requests), 10);
      assert.strictEqual(failure.reason, "unavailable");
    }),
  );

  it.effect("lists Slack conversations for live channel options", () =>
    Effect.gen(function* () {
      const http = HttpClient.make(
        respondJsonAfter(
          (url) => {
            assert.strictEqual(url.pathname, "/api/conversations.list");
            assert.strictEqual(url.searchParams.get("types"), "public_channel,private_channel");
          },
          {
            ok: true,
            channels: [{ id: "C123", name: "reviews" }],
            response_metadata: { next_cursor: "" },
          },
        ),
      );

      const channels = yield* makeHttpClient(http).channels(session);

      assert.deepStrictEqual(channels, [{ id: "C123", name: "reviews" }]);
    }),
  );

  it.effect("lists standard and custom Slack emoji", () =>
    Effect.gen(function* () {
      const http = HttpClient.make(
        respondJsonAfter((url) => assert.strictEqual(url.searchParams.get("include_categories"), "true"), {
          ok: true,
          emoji: { party_parrot: "https://example.slack.com/party-parrot.png" },
          categories: [{ name: "Smileys", emoji_names: ["eyes", "wave"] }],
        }),
      );

      const emojis = yield* makeHttpClient(http).emojis(session);

      assert.deepStrictEqual(emojis, ["eyes", "party_parrot", "wave"]);
    }),
  );

  it.effect("bounds reaction polling to one Slack page", () =>
    Effect.gen(function* () {
      const requests = yield* Ref.make(0);
      const respond = (request: HttpClientRequest.HttpClientRequest, url: URL) => {
        assert.strictEqual(url.searchParams.get("limit"), "1000");
        const cursor = url.searchParams.get("cursor");
        const response = cursor
          ? {
              ok: true,
              items: [
                {
                  type: "message",
                  channel: "C123",
                  message: { ts: "901.000", text: "Second page", reactions: [] },
                },
              ],
              response_metadata: { next_cursor: "" },
            }
          : {
              ok: true,
              items: [
                {
                  type: "message",
                  channel: "C123",
                  message: { ts: "900.000", text: "First page", reactions: [] },
                },
              ],
              response_metadata: { next_cursor: "next" },
            };
        return Ref.update(requests, (count) => count + 1).pipe(
          Effect.map(() => HttpClientResponse.fromWeb(request, Response.json(response))),
        );
      };

      const messages = yield* makeHttpClient(HttpClient.make(respond)).reactions(session, 0);

      assert.deepStrictEqual(
        messages.map(({ ts }) => ts),
        ["900.000"],
      );
      assert.strictEqual(yield* Ref.get(requests), 1);
    }),
  );
});
