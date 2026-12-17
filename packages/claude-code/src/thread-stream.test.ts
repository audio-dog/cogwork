import { ThreadStream } from "@cogwork/engine";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import {
  answeredTurn,
  fakeClaude,
  isChunk,
  isFact,
  isSettled,
  isTextWith,
  onNewDaemon,
  rolesAndPartsOf,
  send,
  temporaryFolder,
  thread,
  timelineUntil,
  turn,
} from "./thread-stream-fixtures";

const slowWords = Array.from({ length: 40 }, (_, index) => `w${String(index + 1).padStart(2, "0")}`);
const slowReply = `turn 1: ${slowWords.join(" ")}`;

const eachKindOfTurn = Effect.fn("test.eachKindOfTurn")(function* () {
  yield* turn("in-1", "hello");
  yield* send("in-2", "TOOL-CALL-UNTIL-STEER");
  yield* timelineUntil(isChunk("TOOL_CALL_START"));
  yield* send("in-3", "now this", "steer");
  const steerPending = yield* timelineUntil(isFact("harness.input.queued"));
  const steerDelivered = yield* timelineUntil(isSettled("in-2"));
  const approval = yield* answeredTurn("in-4", "APPROVAL", 1, { approved: true });
  const question = yield* answeredTurn("in-5", "QUESTION", 2, { "Which colour?": "blue" });
  yield* turn("in-6", "RUN-ERROR");
  const { timeline } = yield* turn("in-7", "THINK-FIRST");
  return { steerPending, steerDelivered, approval, question, timeline };
});

const turnRows = () => Effect.flatMap(ThreadStream.ThreadStream, (stream) => stream.turnsOf(thread));

describe("the thread stream on the Claude Code adapter", { timeout: 120_000 }, () => {
  it.live("folds each kind of turn of the CLI into the timeline", () =>
    Effect.gen(function* () {
      const folder = yield* temporaryFolder;
      const { steerPending, steerDelivered, approval, question, timeline } = yield* onNewDaemon(
        folder,
        fakeClaude,
        eachKindOfTurn(),
      );

      assert.deepStrictEqual(
        steerPending.timeline.pendingInputs.map(({ inputId, delivery, queued }) => [
          inputId,
          delivery,
          queued,
        ]),
        [["in-3", "steer", true]],
      );
      assert.deepStrictEqual(steerDelivered.timeline.pendingInputs, []);
      assert.deepStrictEqual(steerDelivered.timeline.steerMessageIds, ["user-in-3"]);
      assert.deepStrictEqual(
        [approval.asked, question.asked].map(({ timeline: asked, state }) => [
          asked.requests.map(({ kind, state: requestState }) => [kind, requestState]).at(-1),
          state?.status,
          state?.answerableRequests.length,
        ]),
        [
          [["approval", "open"], "running", 1],
          [["question", "open"], "running", 1],
        ],
      );
      assert.deepStrictEqual(rolesAndPartsOf(timeline.messages), [
        ["user", "text: hello"],
        ["assistant", "text: turn 1: heard=hello"],
        ["user", "text: TOOL-CALL-UNTIL-STEER"],
        ["assistant", 'Bash complete: "slept"', "result complete: slept", "text: turn 1: steer=now this"],
        ["user", "text: now this"],
        ["user", "text: APPROVAL"],
        ["assistant", 'request_approval complete: {"decision":"approved"}'],
        ["assistant", "text: turn 1: permit=allow"],
        ["user", "text: QUESTION"],
        ["assistant", 'ask_user complete: {"answers":{"Which colour?":["blue"]}}'],
        ["assistant", 'text: turn 1: answers={"Which colour?":"blue"}'],
        ["user", "text: RUN-ERROR"],
        ["assistant", "lifecycle complete: {}"],
        ["user", "text: THINK-FIRST"],
        ["assistant", "thinking: The person wants a short reply.", "text: turn 1: thought"],
      ]);
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );

  it.live("gives one row for a turn that a host stop cut, with the facts of the turn", () =>
    Effect.gen(function* () {
      const folder = yield* temporaryFolder;
      yield* onNewDaemon(
        folder,
        fakeClaude,
        send("in-1", "SLOW-REPLY").pipe(Effect.andThen(timelineUntil(isTextWith("w05")))),
      );
      const { timeline, rows } = yield* onNewDaemon(
        folder,
        fakeClaude,
        Effect.all(
          {
            timeline: Effect.map(timelineUntil(isSettled("in-1")), (end) => end.timeline),
            rows: turnRows(),
          },
          { concurrency: 1 },
        ),
      );

      assert.deepStrictEqual(rolesAndPartsOf(timeline.messages), [
        ["user", "text: SLOW-REPLY"],
        ["assistant", `text: ${slowReply}`],
      ]);
      assert.deepStrictEqual(
        rows.map(({ input_id, operations, status, model, total_tokens, started_at, ended_at, last_seq }) => [
          input_id,
          operations,
          status,
          model,
          total_tokens,
          started_at !== null && ended_at !== null && ended_at >= started_at,
          last_seq !== null,
        ]),
        [["in-1", 2, "completed", "claude-code/haiku", 2, true, true]],
      );
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );
});
