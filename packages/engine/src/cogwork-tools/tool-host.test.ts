import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Inspectable from "effect/Inspectable";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Scope from "effect/Scope";

import { LogProbe } from "../testing/log-probe";
import {
  type CallerFacts,
  CallingThread,
  defineTool,
  fullAccessOutsidePlanMode,
  noInput,
  ThreadId,
  ToolCallId,
} from "./tool-definition";
import { ToolFailure } from "./tool-failure";
import { type CallRecord, openToolHost, type ToolResult } from "./tool-host";
import { callerFactsLayer, callOf, changeFacts, heron, plainTool, readTool } from "./tool-host-fixtures";

const settingsTool = defineTool({
  ...plainTool,
  name: "settings",
  input: Schema.Struct({
    action: Schema.Literals(["find", "set"]),
    limit: Schema.optionalKey(Schema.Int),
  }),
  checksByAction: { set: fullAccessOutsidePlanMode },
  handler: ({ action }) => Effect.succeed({ value: `${action} ran` }),
});

const callerTool = defineTool({
  ...plainTool,
  name: "thread-start",
  handler: () =>
    Effect.gen(function* () {
      const { id, projectId, lineage, permissionMode } = yield* CallingThread;
      return { value: { id, projectId, lineage, permissionMode, callId: yield* ToolCallId } };
    }),
});

class ThreadTitles extends Context.Service<ThreadTitles, ReadonlyArray<string>>()(
  "@cogwork/engine/cogwork-tools/tool-host.test/ThreadTitles",
) {}

const brokenTool = (defect: string) =>
  defineTool({
    ...plainTool,
    name: "mark",
    handler: () => Effect.die(defect),
  });

const makeWaitingTool = Effect.fn("makeWaitingTool")(function* () {
  const runs = yield* Ref.make(0);
  const started = yield* Deferred.make<void>();
  const release = yield* Deferred.make<void>();
  const tool = defineTool({
    ...plainTool,
    name: "thread-send",
    handler: () =>
      Effect.gen(function* () {
        const run = yield* Ref.updateAndGet(runs, (count) => count + 1);
        yield* Deferred.succeed(started, undefined);
        yield* Deferred.await(release);
        return { value: `run ${run}` };
      }),
  });
  return { tool, started, release, runs: Ref.get(runs) };
});

const readJson = Schema.decodeOption(Schema.fromJsonString(Schema.Json));

const readIssues = ({ content: [{ text }] }: ToolResult) =>
  Schema.decodeEffect(
    Schema.fromJsonString(
      Schema.Struct({ issues: Schema.Array(Schema.Struct({ path: Schema.Array(Schema.String) })) }),
    ),
  )(text);

const textOf = ({ content: [{ text }] }: ToolResult) => Option.getOrThrow(readJson(text));

const statesOf = (records: ReadonlyArray<CallRecord>) => records.map(({ state }) => state);

const internalOfMark = {
  reason: "internal",
  cause: "The Cogwork Tool `mark` met an error that it did not expect. The log of the daemon has the error.",
};

describe("the Tool host", () => {
  it.effect("[TO-22] a handler reads the thread of its caller and the call id of its call", () =>
    Effect.gen(function* () {
      yield* changeFacts({
        projectId: "project-lighthouse",
        lineage: { parent: ThreadId.make("thread-egret"), relation: "subagent" },
      });
      const host = yield* openToolHost([callerTool], heron);

      const withId = yield* host.call(callOf("thread-start", {}, "call-1"));
      const withNoId = yield* host.call(callOf("thread-start"));

      const caller = {
        id: "thread-heron",
        projectId: "project-lighthouse",
        lineage: { parent: "thread-egret", relation: "subagent" },
        permissionMode: "full-access",
      };
      assert.deepStrictEqual(textOf(withId), { ...caller, callId: "call-1" });
      assert.deepStrictEqual(textOf(withNoId), { ...caller, callId: null });
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[TO-22] a handler gets the services that the opener of the scope has", () =>
    Effect.gen(function* () {
      const titles = defineTool({
        ...plainTool,
        name: "thread-list",
        handler: () => Effect.map(ThreadTitles, (value) => ({ value })),
      });
      const host = yield* openToolHost([titles], heron).pipe(
        Effect.provideService(ThreadTitles, ["Fix the login"]),
      );

      assert.deepStrictEqual(textOf(yield* host.call(callOf("thread-list"))), ["Fix the login"]);
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[TO-22] the check of the Permission mode comes before the check of the input", () =>
    Effect.gen(function* () {
      yield* changeFacts({ permissionMode: "approval-required" });
      const host = yield* openToolHost([settingsTool], heron);

      const answerTo = (input: Schema.Json) => Effect.map(host.call(callOf("settings", input)), textOf);

      assert.deepInclude(yield* answerTo({ action: "set", limit: "ten" }), { reason: "mode-refused" });
      assert.deepInclude(yield* answerTo({ action: "constructor" }), { reason: "wrong-input" });
      assert.deepInclude(yield* answerTo(null), { reason: "wrong-input" });
      assert.strictEqual(yield* answerTo({ action: "find" }), "find ran");
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[TO-24, MA-1023, HM-5] an open scope keeps its Tool list, and a new scope has the change", () =>
    Effect.gen(function* () {
      const definitions = [
        readTool("old", ({ projectId }) => projectId === null),
        readTool("new", ({ projectId }) => projectId !== null),
      ];
      const open = yield* openToolHost(definitions, heron);
      yield* changeFacts({ projectId: "project-lighthouse" });
      const next = yield* openToolHost(definitions, heron);

      assert.deepStrictEqual(
        open.tools.map(({ name }) => name),
        ["old"],
      );
      assert.deepStrictEqual(
        next.tools.map(({ name }) => name),
        ["new"],
      );
      assert.strictEqual(textOf(yield* open.call(callOf("old"))), "old ran");
      assert.deepInclude(textOf(yield* open.call(callOf("new"))), { reason: "tool-not-listed" });
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[TO-40, EN-01] each failure of the Tool host is JSON with its reason and its cause", () =>
    Effect.gen(function* () {
      const host = yield* openToolHost([settingsTool, brokenTool("a defect")], heron);
      const unlisted = yield* host.call(callOf("result"));
      const defect = yield* host.call(callOf("mark"));
      const wrongInput = yield* host.call(callOf("settings", { action: "burn", colour: "red" }));
      yield* changeFacts({ planMode: true });
      const refused = yield* host.call(callOf("settings", { action: "set" }));

      assert.deepStrictEqual(
        [unlisted, defect, wrongInput, refused].map(({ isError }) => isError),
        [true, true, true, true],
      );
      assert.deepStrictEqual(textOf(unlisted), {
        reason: "tool-not-listed",
        cause: "This thread does not have the Cogwork Tool `result`.",
      });
      assert.deepStrictEqual(textOf(defect), internalOfMark);
      assert.deepStrictEqual(textOf(wrongInput), {
        reason: "wrong-input",
        cause:
          "The input of the Cogwork Tool `settings` is not valid. Correct each issue and call the Tool again.",
        issues: [
          { path: ["colour"], message: "Expected no excess property" },
          { path: ["action"], message: 'Expected "find" | "set"' },
        ],
      });
      assert.deepStrictEqual(textOf(refused), {
        reason: "mode-refused",
        cause:
          "This call works only for a thread in Full access that is not in plan mode. The call makes no approval request.",
      });
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  const wrongInputs: ReadonlyArray<{
    readonly form: string;
    readonly schema: Schema.Codec<unknown, unknown>;
    readonly input: Schema.Json;
    readonly paths: ReadonlyArray<ReadonlyArray<string>>;
  }> = [
    {
      form: "a wrong value and an excess field",
      schema: Schema.Struct({ action: Schema.Literal("find") }),
      input: { action: "burn", colour: "red" },
      paths: [["colour"], ["action"]],
    },
    {
      form: "two fields for a Tool with no input",
      schema: noInput,
      input: { colour: "red", size: 1 },
      paths: [["colour"], ["size"]],
    },
  ];

  it.effect.each(wrongInputs)(
    "[TO-40] $form give the path of each issue, and the handler does not run",
    ({ schema, input, paths }) =>
      Effect.gen(function* () {
        const runs = yield* Ref.make(0);
        const counted = defineTool({
          ...plainTool,
          name: "mark",
          input: schema,
          handler: () =>
            Effect.as(
              Ref.update(runs, (count) => count + 1),
              { value: null },
            ),
        });
        const host = yield* openToolHost([counted], heron);

        const answer = yield* host.call(callOf("mark", input));

        assert.isTrue(answer.isError);
        assert.deepStrictEqual(
          (yield* readIssues(answer)).issues.map(({ path }) => path),
          paths,
        );
        assert.strictEqual(yield* Ref.get(runs), 0);
      }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[TO-40] the log has the defect of a handler with the thread, the Tool and the call id", () =>
    Effect.gen(function* () {
      const host = yield* openToolHost([brokenTool("the secret detail")], heron);

      yield* host.call(callOf("mark", {}, "call-1"));

      const entries = yield* (yield* LogProbe).entries;
      assert.deepStrictEqual(
        entries.map(({ annotations }) => annotations),
        [{ thread: "thread-heron", tool: "mark", callId: "call-1" }],
      );
      assert.include(Inspectable.toStringUnknown(entries), "the secret detail");
    }).pipe(Effect.provide(Layer.merge(callerFactsLayer, LogProbe.captureLayer))),
  );

  it.effect("[TO-40] a handler that ends with its own interrupt gives an `internal` failure", () =>
    Effect.gen(function* () {
      const stopped = defineTool({ ...plainTool, name: "mark", handler: () => Effect.interrupt });
      const host = yield* openToolHost([stopped], heron);

      const answer = yield* Effect.exit(host.call(callOf("mark")));

      assert.deepStrictEqual(Exit.map(answer, textOf), Exit.succeed(internalOfMark));
      assert.deepStrictEqual(statesOf(yield* host.records), ["ended"]);
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[TO-40] a failure of a handler has the state that the Tool reached and an ISO retry time", () =>
    Effect.gen(function* () {
      const limited = defineTool({
        ...plainTool,
        name: "stack-state",
        handler: () =>
          Effect.fail(
            new ToolFailure({
              reason: "not-available",
              cause: "The request budget is empty.",
              state: "The branch is on the remote.",
              retryAt: DateTime.makeUnsafe("2026-12-28T12:00:00Z"),
            }),
          ),
      });
      const host = yield* openToolHost([limited], heron);

      assert.deepStrictEqual(textOf(yield* host.call(callOf("stack-state"))), {
        reason: "not-available",
        cause: "The request budget is empty.",
        state: "The branch is on the remote.",
        retryAt: "2026-12-28T12:00:00.000Z",
      });
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[EN-01, HM-6] a result has one text part and one image part for each image, and no more", () =>
    Effect.gen(function* () {
      const image = { mimeType: "image/png", data: new Uint8Array([1, 2]) };
      const pictures = defineTool({
        ...plainTool,
        name: "thread-read",
        handler: () => Effect.succeed({ value: { title: "Heron" }, images: [image, image] }),
      });
      const host = yield* openToolHost([pictures], heron);

      assert.deepStrictEqual(yield* host.call(callOf("thread-read")), {
        content: [
          { type: "text", text: '{"title":"Heron"}' },
          { type: "image", ...image },
          { type: "image", ...image },
        ],
        isError: false,
      });
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[TO-31, HM-8] a second call with the same id gets the first result, and no id always runs", () =>
    Effect.gen(function* () {
      const { tool, release, runs } = yield* makeWaitingTool();
      yield* Deferred.succeed(release, undefined);
      const host = yield* openToolHost([tool], heron);

      const texts = yield* Effect.forEach(
        ["call-1", "call-1", null, null],
        (callId) => Effect.map(host.call(callOf("thread-send", {}, callId)), textOf),
        { concurrency: 1 },
      );

      assert.deepStrictEqual(texts, ["run 1", "run 1", "run 2", "run 3"]);
      assert.strictEqual(yield* runs, 3);
      assert.deepStrictEqual(
        (yield* host.records).map(({ callId }) => callId),
        ["call-1", null, null],
      );
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[TO-31, HM-9] two calls with the same id at the same time run the Tool one time", () =>
    Effect.gen(function* () {
      const { tool, started, release, runs } = yield* makeWaitingTool();
      const host = yield* openToolHost([tool], heron);
      const call = host.call(callOf("thread-send", {}, "call-1"));

      const both = yield* Effect.all([call, call], { concurrency: 2 }).pipe(Effect.forkChild);
      yield* Deferred.await(started);
      yield* Deferred.succeed(release, undefined);

      assert.deepStrictEqual((yield* Fiber.join(both)).map(textOf), ["run 1", "run 1"]);
      assert.strictEqual(yield* runs, 1);
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[MA-1024] an interrupted call stops its handler, and a later call with its id runs again", () =>
    Effect.gen(function* () {
      const { tool, started, release } = yield* makeWaitingTool();
      const host = yield* openToolHost([tool], heron);
      const call = host.call(callOf("thread-send", {}, "call-1"));

      const first = yield* Effect.forkChild(call);
      yield* Deferred.await(started);
      const second = yield* Effect.forkChild(call, { startImmediately: true });
      assert.deepStrictEqual(statesOf(yield* host.records), ["runs"]);
      yield* Fiber.interrupt(first);
      assert.deepStrictEqual(statesOf(yield* host.records), ["interrupted"]);
      assert.isTrue(Exit.hasInterrupts(yield* Fiber.await(second)));

      yield* Deferred.succeed(release, undefined);
      const again = yield* Effect.exit(call);
      assert.deepStrictEqual(Exit.map(again, textOf), Exit.succeed("run 2"));
      assert.deepStrictEqual(statesOf(yield* host.records), ["interrupted", "ended"]);
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[TO-31] the end of a second call that waits does not stop the first call", () =>
    Effect.gen(function* () {
      const { tool, started, release } = yield* makeWaitingTool();
      const host = yield* openToolHost([tool], heron);
      const call = host.call(callOf("thread-send", {}, "call-1"));

      const first = yield* Effect.forkChild(call);
      yield* Deferred.await(started);
      yield* Fiber.interrupt(yield* Effect.forkChild(call, { startImmediately: true }));
      yield* Deferred.succeed(release, undefined);

      const ended = yield* Fiber.await(first);
      assert.deepStrictEqual(Exit.map(ended, textOf), Exit.succeed("run 1"));
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("the end of the scope stops a call that runs, and a new scope knows none of its call ids", () =>
    Effect.gen(function* () {
      const { tool, started, release } = yield* makeWaitingTool();
      const process = yield* Scope.make();
      const host = yield* openToolHost([tool], heron).pipe(Scope.provide(process));
      const call = callOf("thread-send", {}, "call-1");

      const running = yield* Effect.forkChild(host.call(call), { startImmediately: true });
      yield* Deferred.await(started);
      yield* Scope.close(process, Exit.void);
      assert.deepStrictEqual(statesOf(yield* host.records), ["interrupted"]);
      assert.isTrue(Exit.hasInterrupts(yield* Fiber.await(running)));

      yield* Deferred.succeed(release, undefined);
      const next = yield* openToolHost([tool], heron);
      assert.strictEqual(textOf(yield* next.call(call)), "run 2");
      assert.lengthOf(yield* next.records, 1);
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("a record has the call as it came, its `_meta`, its time and its result", () =>
    Effect.gen(function* () {
      const host = yield* openToolHost([readTool("thread-read")], heron);
      const call = { tool: "thread-read", input: {}, callId: "call-1", meta: { callId: "call-1" } };

      const result = yield* host.call(call);

      assert.deepStrictEqual(yield* host.records, [{ ...call, startedAtMillis: 0, state: "ended", result }]);
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  const refusedCallers: ReadonlyArray<Partial<CallerFacts>> = [
    { permissionMode: "approval-required" },
    { permissionMode: "auto-accept-edits" },
    { permissionMode: "auto" },
    { permissionMode: null },
    { planMode: true },
    { planMode: null },
  ];

  it.effect.each(refusedCallers)(
    "[AM-02] a change of the thread to %o in an open scope refuses the next call",
    (change) =>
      Effect.gen(function* () {
        const host = yield* openToolHost([settingsTool], heron);
        const set = host.call(callOf("settings", { action: "set" }));

        assert.strictEqual(textOf(yield* set), "set ran");
        yield* changeFacts(change);
        assert.deepInclude(textOf(yield* set), { reason: "mode-refused" });
      }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[AM-02] an action that the schema changes to `set` does not pass the check", () =>
    Effect.gen(function* () {
      const trimmed = defineTool({
        ...plainTool,
        name: "settings",
        input: Schema.Struct({ action: Schema.Trim.pipe(Schema.decodeTo(Schema.Literal("set"))) }),
        checksByAction: { set: fullAccessOutsidePlanMode },
        handler: ({ action }) => Effect.succeed({ value: `${action} ran` }),
      });
      yield* changeFacts({ permissionMode: "approval-required" });
      const host = yield* openToolHost([trimmed], heron);

      const answer = yield* host.call(callOf("settings", { action: "set " }));

      assert.deepInclude(textOf(answer), { reason: "mode-refused" });
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[AM-03] a handler gets the Permission mode that its caller has at the time of the call", () =>
    Effect.gen(function* () {
      const host = yield* openToolHost([callerTool], heron);
      yield* changeFacts({ permissionMode: "approval-required" });

      assert.deepInclude(textOf(yield* host.call(callOf("thread-start"))), {
        permissionMode: "approval-required",
      });
    }).pipe(Effect.provide(callerFactsLayer)),
  );
});
