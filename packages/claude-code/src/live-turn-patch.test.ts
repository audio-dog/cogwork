import { assert, describe, it } from "@effect/vitest";
import { claudeCodeText } from "@tanstack/ai-claude-code";
import { createHarnessHost, defineHarness } from "@tanstack/ai-harness";
import { memoryPersistence } from "@tanstack/ai-persistence";
import { defineSandbox, withSandbox } from "@tanstack/ai-sandbox";
import { localProcessSandbox } from "@tanstack/ai-sandbox-local-process";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";

// The only guard of the live-turn patches in `patches/@tanstack__ai*.patch`. No Cogwork code opens
// a `@tanstack/ai-harness` session yet, so a patch that loses a part after a version update fails
// nowhere else. Delete this file and its fixture with the patches when TanStack AI releases the
// live turn; `docs/agents/dependency-updates.md` has the procedure.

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

const openSession = Effect.fn("openSession")(function* (threadId: string) {
  const host = createHarnessHost({ persistence: memoryPersistence() });
  yield* Effect.addFinalizer(() => Effect.promise(() => host.close()));
  return yield* Effect.promise(() => host.open(claudeCodeHarness, { threadId }));
});

type ApprovalAnswer = { readonly approved: boolean; readonly reason?: string };
type QuestionAnswers = Readonly<Record<string, string>>;

const beforeTurnEnds = <Value>(turn: PromiseLike<{ readonly text: string }>, awaited: Effect.Effect<Value>) =>
  Effect.raceFirst(
    awaited,
    Effect.promise(() => turn).pipe(
      Effect.flatMap(({ text }) => Effect.die(new Error(`The turn ended first, with the reply: ${text}`))),
    ),
  );

const turnThatWaitsForAnswer = Effect.fn("turnThatWaitsForAnswer")(function* (
  prompt: string,
  answer: ApprovalAnswer | QuestionAnswers,
) {
  const session = yield* openSession(prompt);
  const turn = session.send(prompt);
  const wait = yield* beforeTurnEnds(
    turn,
    Effect.promise(() => session.waitForRun({ runId: turn.id })),
  );
  yield* Effect.promise(() => session.answer({ questionId: wait.waitId, value: answer }));
  const result = yield* Effect.promise(() => turn);
  return { wait, reply: result.text };
});

describe("Claude Code live turn through the patched TanStack AI packages", { timeout: 30_000 }, () => {
  it.effect("puts a steer into the turn that the CLI process runs", () =>
    Effect.gen(function* () {
      const session = yield* openSession("steer");
      const toolCallStarted = yield* Deferred.make<void>();
      session.onEvent("TOOL_CALL_START", () => {
        Deferred.doneUnsafe(toolCallStarted, Effect.void);
      });

      const turn = session.send("TOOL-CALL-UNTIL-STEER first");
      yield* beforeTurnEnds(turn, Deferred.await(toolCallStarted));
      const steer = session.send("second", { mode: "steer" });
      const receipt = yield* Effect.promise(() => steer.receipt);
      const result = yield* Effect.promise(() => turn);

      assert.strictEqual(result.text, "turn 1: steer=second");
      assert.strictEqual(receipt.status, "accepted");
      assert.strictEqual(receipt.operationId, turn.id);
    }),
  );

  it.effect("holds the CLI until a person approves its tool call", () =>
    Effect.gen(function* () {
      const { wait, reply } = yield* turnThatWaitsForAnswer("APPROVAL", { approved: true });

      assert.strictEqual(wait.message, "Approve Bash: rm -rf build");
      assert.strictEqual(reply, "turn 1: permit=allow");
    }),
  );

  it.effect("gives the CLI the reason when a person denies its tool call", () =>
    Effect.gen(function* () {
      const { reply } = yield* turnThatWaitsForAnswer("APPROVAL", {
        approved: false,
        reason: "Keep the build.",
      });

      assert.strictEqual(reply, "turn 1: permit=deny:Keep the build.");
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
