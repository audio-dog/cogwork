import { assert, describe, it } from "@effect/vitest";
import { claudeCodeText } from "@tanstack/ai-claude-code";
import { createHarnessHost, defineHarness } from "@tanstack/ai-harness";
import { memoryPersistence } from "@tanstack/ai-persistence";
import { defineSandbox, withSandbox } from "@tanstack/ai-sandbox";
import { localProcessSandbox } from "@tanstack/ai-sandbox-local-process";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";

// No Cogwork code opens a `@tanstack/ai-harness` session, so only this file fails when a patch in
// `patches/` loses a part of the live turn.

const fakeClaude = `node ${new URL("./fixtures/fake-claude-live.mjs", import.meta.url).pathname}`;

const claudeCodeHarness = defineHarness({
  name: "cogwork/claude-code-live-turn",
  adapter: claudeCodeText("haiku", {
    claudeExecutable: fakeClaude,
    permissionMode: "default",
    emitDiff: false,
  }),
  middleware: [
    withSandbox(
      defineSandbox({
        id: "cogwork-claude-code-live-turn",
        provider: localProcessSandbox({}),
        lifecycle: { reuse: "none", snapshot: "none", destroyOnComplete: true },
      }),
    ),
  ],
});

const openSession = Effect.fn("openSession")(function* () {
  const host = createHarnessHost({ persistence: memoryPersistence() });
  yield* Effect.addFinalizer(() => Effect.promise(() => host.close()));
  return yield* Effect.promise(() => host.open(claudeCodeHarness, { threadId: "live-turn" }));
});

const beforeTurnEnds = <Value>(turn: PromiseLike<{ readonly text: string }>, awaited: Effect.Effect<Value>) =>
  Effect.raceFirst(
    awaited,
    Effect.promise(() => turn).pipe(
      Effect.flatMap(({ text }) => Effect.die(new Error(`The turn ended first, with the reply: ${text}`))),
    ),
  );

type SteerPoint = "TOOL_CALL_START" | "TEXT_MESSAGE_CONTENT";

const turnThatTakesSteer = Effect.fn("turnThatTakesSteer")(function* (
  prompt: string,
  steerPoint: SteerPoint,
) {
  const session = yield* openSession();
  const steerPointReached = yield* Deferred.make<void>();
  const stopListening = session.onEvent(steerPoint, () => {
    Deferred.doneUnsafe(steerPointReached, Effect.void);
  });
  yield* Effect.addFinalizer(() => Effect.sync(stopListening));
  const turn = session.send(prompt);
  yield* beforeTurnEnds(turn, Deferred.await(steerPointReached));
  const receipt = yield* Effect.promise(() => session.send("second", { mode: "steer" }).receipt);
  const result = yield* Effect.promise(() => turn);
  return { reply: result.text, receipt, turnId: turn.id, modelCalls: session.usage().total.calls };
});

type ApprovalAnswer = { readonly approved: boolean; readonly reason?: string };
type QuestionAnswers = Readonly<Record<string, string>>;

const turnThatWaitsForAnswer = Effect.fn("turnThatWaitsForAnswer")(function* (
  prompt: string,
  answer: ApprovalAnswer | QuestionAnswers,
) {
  const session = yield* openSession();
  const turn = session.send(prompt);
  const wait = yield* beforeTurnEnds(
    turn,
    Effect.promise((signal) => session.waitForRun({ runId: turn.id, signal })),
  );
  yield* Effect.promise(() => session.answer({ questionId: wait.waitId, value: answer }));
  const result = yield* Effect.promise(() => turn);
  return { wait, reply: result.text };
});

describe("Claude Code live turn through the patched TanStack AI packages", { timeout: 30_000 }, () => {
  it.effect.each([
    {
      steerComes: "during a tool call",
      prompt: "TOOL-CALL-UNTIL-STEER",
      steerPoint: "TOOL_CALL_START",
      reply: "turn 1: steer=second",
    },
    {
      steerComes: "after the reply",
      prompt: "REPLY-UNTIL-STEER",
      steerPoint: "TEXT_MESSAGE_CONTENT",
      reply: "turn 1: repliedturn 2: heard=second",
    },
  ] as const)(
    "gives a steer that comes $steerComes to the CLI process of the turn",
    ({ prompt, steerPoint, reply }) =>
      Effect.gen(function* () {
        const steered = yield* turnThatTakesSteer(prompt, steerPoint);

        assert.strictEqual(steered.reply, reply);
        assert.strictEqual(steered.modelCalls, 1);
        assert.strictEqual(steered.receipt.status, "accepted");
        assert.strictEqual(steered.receipt.operationId, steered.turnId);
      }),
  );

  it.effect.each([
    { answer: { approved: true }, reply: "turn 1: permit=allow" },
    { answer: { approved: false, reason: "Keep the build." }, reply: "turn 1: permit=deny:Keep the build." },
  ])("holds the CLI for the answer of a person to its tool call, then gives it $reply", ({ answer, reply }) =>
    Effect.gen(function* () {
      const answered = yield* turnThatWaitsForAnswer("APPROVAL", answer);

      assert.strictEqual(answered.wait.message, "Approve Bash: rm -rf build");
      assert.strictEqual(answered.reply, reply);
    }),
  );

  it.effect("gives the CLI the answer of a person to its question", () =>
    Effect.gen(function* () {
      const { wait, reply } = yield* turnThatWaitsForAnswer("QUESTION", { "Which colour?": "blue" });

      assert.strictEqual(wait.message, "Which colour?");
      assert.deepStrictEqual(wait.schema, {
        type: "object",
        properties: { "Which colour?": { type: "string", examples: ["red", "blue"] } },
        required: ["Which colour?"],
      });
      assert.strictEqual(reply, 'turn 1: answers={"Which colour?":"blue"}');
    }),
  );
});
