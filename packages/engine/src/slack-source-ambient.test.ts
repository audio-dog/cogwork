import { WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { make } from "./slack-source";
import { message, SlackClientStateRef, subscription, testLayer } from "./slack-source-fixtures";
import { SourceFailure } from "./triggers/trigger-source";

describe("Slack ambient conversations", () => {
  it.effect("keeps ambient observation moving past an unavailable thread", () =>
    Effect.gen(function* () {
      const root = message({ ts: "90.000", text: "Review this conversation" });
      yield* Ref.set(yield* SlackClientStateRef, {
        search: [],
        history: [root],
        reactions: [],
        replies: [],
        failure: null,
        contextFailure: new SourceFailure({
          source: "slack",
          reason: "unavailable",
          retryAfterMillis: null,
          message: "Slack API error: thread_not_found",
        }),
      });
      yield* TestClock.setTime(100_000);
      const source = yield* make;
      const events = yield* source
        .observe([
          subscription("slack.message-in-channel", [
            { id: "channel", value: "C123" },
            { id: "quiet-for", value: "0" },
            { id: "at-most-every", value: "0" },
          ]),
        ])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.strictEqual(events[0]?.revision, "90.000");
      assert.include(events[0]?.workContext?.body ?? "", "Review this conversation");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("waits for a quiet conversation", () =>
    Effect.gen(function* () {
      const state = yield* SlackClientStateRef;
      const root = message({ ts: "950.000", text: "First message" });
      yield* Ref.set(state, {
        search: [],
        history: [root],
        reactions: [],
        replies: [root],
        failure: null,
      });
      yield* TestClock.setTime(1_000_000);
      const source = yield* make;
      const eventsFiber = yield* source
        .observe([
          subscription("slack.message-in-channel", [
            { id: "channel", value: "C123" },
            { id: "quiet-for", value: "300000" },
            { id: "at-most-every", value: "0" },
          ]),
        ])
        .pipe(Stream.take(1), Stream.runCollect, Effect.forkChild({ startImmediately: true }));
      yield* TestClock.adjust("4 minutes");
      assert.isUndefined(eventsFiber.pollUnsafe());
      yield* TestClock.adjust("1 minute");
      const events = yield* Fiber.join(eventsFiber);

      assert.strictEqual(events[0]?.revision, "950.000");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("emits a changed conversation at most every configured interval", () =>
    Effect.gen(function* () {
      const state = yield* SlackClientStateRef;
      const root = message({ ts: "600.000", text: "First message" });
      yield* Ref.set(state, {
        search: [],
        history: [root],
        reactions: [],
        replies: [root],
        failure: null,
      });
      yield* TestClock.setTime(1_000_000);
      const source = yield* make;
      const firstEvent = yield* Deferred.make<void>();
      const selected = subscription("slack.message-in-channel", [
        { id: "channel", value: "C123" },
        { id: "quiet-for", value: "0" },
        { id: "at-most-every", value: "120000" },
      ]);
      const eventsFiber = yield* source.observe([selected]).pipe(
        Stream.tap((event) => source.acknowledge?.(event, [selected]) ?? Effect.void),
        Stream.tap(() => Deferred.succeed(firstEvent, undefined)),
        Stream.take(2),
        Stream.runCollect,
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Deferred.await(firstEvent);
      yield* Ref.update(state, (current) => ({
        ...current,
        replies: [root, message({ ts: "1001.000", threadTs: root.ts, text: "Second message" })],
      }));
      assert.isUndefined(eventsFiber.pollUnsafe());
      yield* TestClock.adjust("1 minute");
      assert.isUndefined(eventsFiber.pollUnsafe());
      yield* TestClock.adjust("1 minute");
      const events = yield* Fiber.join(eventsFiber);

      assert.deepStrictEqual(
        events.map((event) => event.revision),
        ["600.000", "1001.000"],
      );
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("emits a later reply after the conversation root leaves channel history", () =>
    Effect.gen(function* () {
      const state = yield* SlackClientStateRef;
      const root = message({ ts: "600.000", text: "First message" });
      yield* Ref.set(state, {
        search: [],
        history: [],
        reactions: [],
        replies: [root],
        failure: null,
      });
      yield* TestClock.setTime(540_000);
      const source = yield* make;
      const selected = subscription("slack.message-in-channel", [
        { id: "channel", value: "C123" },
        { id: "quiet-for", value: "0" },
        { id: "at-most-every", value: "0" },
        { id: "catch-up-at-most", value: "0" },
      ]);
      const firstEvent = yield* Deferred.make<void>();
      const eventsFiber = yield* source.observe([selected]).pipe(
        Stream.tap((event) => source.acknowledge?.(event, [selected]) ?? Effect.void),
        Stream.tap(() => Deferred.succeed(firstEvent, undefined)),
        Stream.take(2),
        Stream.runCollect,
        Effect.timeoutOption("3 minutes"),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Effect.yieldNow;
      yield* Ref.update(state, (current) => ({ ...current, history: [root] }));
      yield* TestClock.adjust("1 minute");
      yield* Deferred.await(firstEvent);
      yield* Ref.set(state, {
        search: [],
        history: [],
        reactions: [],
        replies: [root, message({ ts: "660.000", threadTs: root.ts, text: "Later reply" })],
        failure: null,
      });
      yield* TestClock.adjust("2 minutes");
      const result = yield* Fiber.join(eventsFiber);

      assert.isTrue(Option.isSome(result));
      assert.deepStrictEqual(
        Option.getOrElse(result, () => []).map(({ revision }) => revision),
        ["600.000", "660.000"],
      );
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("discovers a recent reply after restart when its root is outside channel history", () =>
    Effect.gen(function* () {
      const root = message({ ts: "600.000", text: "First message" });
      const laterReply = message({
        ts: "1001.000",
        threadTs: root.ts,
        text: "Later reply",
      });
      yield* Ref.set(yield* SlackClientStateRef, {
        search: [laterReply],
        history: [],
        reactions: [],
        replies: [root, laterReply],
        failure: null,
      });
      yield* TestClock.setTime(1_100_000);
      const source = yield* make;
      const selected = subscription("slack.message-in-channel", [
        { id: "channel", value: "C123" },
        { id: "quiet-for", value: "0" },
        { id: "at-most-every", value: "0" },
        { id: "catch-up-at-most", value: "120000" },
      ]);
      const eventFiber = yield* source
        .observe([selected])
        .pipe(
          Stream.take(1),
          Stream.runCollect,
          Effect.timeoutOption("2 minutes"),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("2 minutes");
      const result = yield* Fiber.join(eventFiber);
      const events = Option.getOrElse(result, () => []);

      assert.isTrue(Option.isSome(result));
      assert.strictEqual(events[0]?.revision, laterReply.ts);
      assert.deepStrictEqual(
        events[0]?.key,
        WorkItemRef.cases.SlackConversation.make({ team: "T123", channel: "C123", threadTs: root.ts }),
      );
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("re-emits an ambient event until admission succeeds", () =>
    Effect.gen(function* () {
      const root = message({ ts: "600.000", text: "First message" });
      yield* Ref.set(yield* SlackClientStateRef, {
        search: [],
        history: [root],
        reactions: [],
        replies: [root],
        failure: null,
      });
      yield* TestClock.setTime(1_000_000);
      const source = yield* make;
      const events = yield* source
        .observe([
          subscription("slack.message-in-channel", [
            { id: "channel", value: "C123" },
            { id: "quiet-for", value: "0" },
            { id: "at-most-every", value: "120000" },
          ]),
        ])
        .pipe(
          Stream.take(2),
          Stream.runCollect,
          Effect.timeoutOption("61 seconds"),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* TestClock.adjust("61 seconds");
      const result = yield* Fiber.join(events);

      assert.isTrue(Option.isSome(result));
      assert.deepStrictEqual(
        Option.getOrElse(result, () => []).map(({ revision }) => revision),
        ["600.000", "600.000"],
      );
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("keeps a Cogwork post from moving an ambient revision", () =>
    Effect.gen(function* () {
      const root = message({ ts: "600.000", text: "Human message" });
      const cogwork = message({
        ts: "900.000",
        threadTs: root.ts,
        text: "Cogwork reply",
        appId: "A0CD4UYHKPX",
        metadata: { eventType: "cogwork_write", writeKey: "run-1:step-1" },
      });
      yield* Ref.set(yield* SlackClientStateRef, {
        search: [],
        history: [root],
        reactions: [],
        replies: [root, cogwork],
        failure: null,
      });
      yield* TestClock.setTime(1_000_000);
      const source = yield* make;
      const events = yield* source
        .observe([
          subscription("slack.message-in-channel", [
            { id: "channel", value: "C123" },
            { id: "quiet-for", value: "0" },
            { id: "at-most-every", value: "0" },
          ]),
        ])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.strictEqual(events[0]?.revision, "600.000");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("keeps ambient throttles across observation restarts", () =>
    Effect.gen(function* () {
      const state = yield* SlackClientStateRef;
      const root = message({ ts: "950.000", text: "First message" });
      yield* Ref.set(state, {
        search: [],
        history: [root],
        reactions: [],
        replies: [root],
        failure: null,
      });
      yield* TestClock.setTime(1_000_000);
      const source = yield* make;
      const selected = subscription("slack.message-in-channel", [
        { id: "channel", value: "C123" },
        { id: "quiet-for", value: "0" },
        { id: "at-most-every", value: "120000" },
      ]);
      const [first] = yield* source.observe([selected]).pipe(Stream.take(1), Stream.runCollect);
      assert.isDefined(first);
      if (!first) return;
      yield* source.acknowledge?.(first, [selected]) ?? Effect.void;
      yield* Ref.update(state, (current) => ({
        ...current,
        replies: [root, message({ ts: "1001.000", threadTs: root.ts, text: "Second message" })],
      }));
      const throttled = yield* source
        .observe([selected])
        .pipe(
          Stream.take(1),
          Stream.runCollect,
          Effect.timeoutOption("1 minute"),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* TestClock.adjust("1 minute");
      assert.isTrue(Option.isNone(yield* Fiber.join(throttled)));

      yield* TestClock.adjust("1 minute");
      const resumed = yield* source.observe([selected]).pipe(Stream.take(1), Stream.runCollect);
      assert.strictEqual(resumed[0]?.revision, "1001.000");
    }).pipe(Effect.provide(testLayer)),
  );
});
