import {
  ConnectionReadiness,
  RunPlanWorkContextComment,
  WorkflowAvailability,
  WorkflowCatalogKey,
  WorkItemRef,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { ConnectionStore } from "./connections/connection";
import { make } from "./slack-source";
import {
  clientLayer,
  connectionStore,
  message,
  SlackClientStateRef,
  subscription,
  testLayer,
  session,
} from "./slack-source-fixtures";
import { SourceFailure } from "./triggers/trigger-source";

describe("Slack Trigger source", () => {
  it.effect("reports the Slack Connection refresh failure", () =>
    Effect.gen(function* () {
      const source = yield* make;
      const availability = yield* source.availability(WorkflowCatalogKey.make("slack.i-am-mentioned"));

      assert.deepStrictEqual(
        availability,
        WorkflowAvailability.cases.Unavailable.make({ reason: "refresh failed" }),
      );
    }).pipe(
      Effect.provide(
        Layer.mergeAll(
          Layer.succeed(ConnectionStore, {
            ...connectionStore,
            readiness: () =>
              Effect.succeed(ConnectionReadiness.cases.NotReady.make({ reason: "refresh failed" })),
          }),
          clientLayer,
        ),
      ),
    ),
  );

  it.effect("emits a mention with its resolved thread frozen in Work context", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(100_000);
      const source = yield* make;
      const events = yield* source
        .observe([subscription("slack.i-am-mentioned", [])])
        .pipe(Stream.take(1), Stream.runCollect);
      const event = events[0];

      assert.deepStrictEqual(
        event?.key,
        WorkItemRef.cases.SlackMessage.make({
          team: "T123",
          channel: "C123",
          ts: "90.000",
          threadTs: "90.000",
        }),
      );
      assert.strictEqual(event?.revision, "90.000");
      assert.include(event?.workContext?.body ?? "", "Taylor: Could @Morgan review this?");
      assert.include(event?.workContext?.body ?? "", "#reviews");
      assert.include(event?.workContext?.body ?? "", "https://example.slack.com/archives/C123/p90000");
      assert.deepStrictEqual(event?.workContext?.comments, [
        RunPlanWorkContextComment.make({
          author: "Morgan",
          authorAssociation: null,
          body: "@Morgan added the reproduction steps.",
          createdAtMillis: 91_000,
        }),
      ]);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("keeps observing when Slack context lookups are unavailable", () =>
    Effect.gen(function* () {
      yield* Ref.update(yield* SlackClientStateRef, (state) => ({
        ...state,
        contextFailure: new SourceFailure({
          source: "slack",
          reason: "unavailable",
          retryAfterMillis: null,
          message: "Slack API error: message_not_found",
        }),
      }));
      yield* TestClock.setTime(100_000);
      const source = yield* make;
      const events = yield* source
        .observe([subscription("slack.i-am-mentioned", [])])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.strictEqual(events.length, 1);
      assert.include(events[0]?.workContext?.body ?? "", "#C123");
      assert.include(events[0]?.workContext?.body ?? "", "U456: Could @U123 review this?");
      assert.notInclude(events[0]?.workContext?.body ?? "", "Permalink:");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("skips an unverifiable Cogwork mention without stopping other Slack Triggers", () =>
    Effect.gen(function* () {
      const cogworkMention = message({
        ts: "90.000",
        text: "Cogwork says <@U123> should review this",
        appId: "A0CD4UYHKPX",
      });
      const reacted = message({
        ts: "91.000",
        text: "Human review request",
        reactions: [{ name: "eyes", users: [session.user] }],
      });
      yield* Ref.set(yield* SlackClientStateRef, {
        search: [cogworkMention],
        history: [],
        reactions: [reacted],
        replies: [],
        failure: null,
        contextFailure: new SourceFailure({
          source: "slack",
          reason: "unavailable",
          retryAfterMillis: null,
          message: "Slack API error: message_not_found",
        }),
      });
      yield* TestClock.setTime(100_000);
      const source = yield* make;
      const events = yield* source
        .observe([
          subscription("slack.i-am-mentioned", []),
          subscription("slack.reaction-added", [{ id: "emoji", value: "eyes" }]),
        ])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.strictEqual(events[0]?.revision, "91.000");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("emits the person's reaction and leaves older reactions outside catch-up", () =>
    Effect.gen(function* () {
      const old = message({
        ts: "400.000",
        text: "Old",
        reactions: [{ name: "eyes", users: [session.user] }],
      });
      const reacted = message({
        ts: "900.000",
        text: "Review this",
        reactions: [{ name: "eyes", users: [session.user] }],
      });
      yield* Ref.set(yield* SlackClientStateRef, {
        search: [],
        history: [],
        reactions: [old, reacted],
        replies: [reacted],
        failure: null,
      });
      yield* TestClock.setTime(1_000_000);
      const source = yield* make;
      const reactionSubscription = subscription("slack.reaction-added", [{ id: "emoji", value: "eyes" }]);
      const events = yield* source
        .observe([{ ...reactionSubscription, catchUp: { since: 500_000 } }])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.strictEqual(events.length, 1);
      assert.strictEqual(events[0]?.revision, "900.000");
      assert.deepStrictEqual(
        events[0]?.key,
        WorkItemRef.cases.SlackMessage.make({
          team: "T123",
          channel: "C123",
          ts: "900.000",
          threadTs: "900.000",
        }),
      );
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("starts a zero-window subscription at observation time", () =>
    Effect.gen(function* () {
      const state = yield* SlackClientStateRef;
      yield* TestClock.setTime(100_000);
      const source = yield* make;
      const events = yield* source
        .observe([subscription("slack.i-am-mentioned", [{ id: "catch-up-at-most", value: "0" }])])
        .pipe(
          Stream.take(1),
          Stream.runCollect,
          Effect.timeoutOption("2 minutes"),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* Ref.update(state, (current) => ({
        ...current,
        search: [message({ ts: "110.000", text: "New <@U123> mention" })],
        replies: [message({ ts: "110.000", text: "New <@U123> mention" })],
      }));
      yield* TestClock.adjust("2 minutes");
      const result = yield* Fiber.join(events);

      assert.isTrue(Option.isSome(result));
      assert.strictEqual(Option.getOrUndefined(result)?.[0]?.revision, "110.000");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("propagates Retry-After from the Slack client", () =>
    Effect.gen(function* () {
      yield* Ref.set(yield* SlackClientStateRef, {
        search: [],
        history: [],
        reactions: [],
        replies: [],
        failure: new SourceFailure({
          source: "slack",
          reason: "rate-limited",
          retryAfterMillis: 12_000,
          message: "Slack rate limited the request",
        }),
      });
      const source = yield* make;
      const failure = yield* Effect.flip(
        source.observe([subscription("slack.i-am-mentioned", [])]).pipe(Stream.runCollect),
      );

      assert.strictEqual(failure.reason, "rate-limited");
      assert.strictEqual(failure.retryAfterMillis, 12_000);
    }).pipe(Effect.provide(testLayer)),
  );
});
