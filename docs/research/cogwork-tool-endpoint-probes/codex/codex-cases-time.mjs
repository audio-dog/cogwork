// PROTOTYPE, not for a pull request. Cases of `real-codex.mjs`, time (C9): a Tool that runs 10
// seconds, a Tool that waits longer than the limit of Codex with no `tool_timeout_sec`, and a Tool
// that waits 330 seconds with `tool_timeout_sec`.
import { at, codexTools, expect, log, recordLine, sleep, waitFor } from "./codex-probe-setup.mjs";
import { callsOf, logTurn } from "./codex-turns.mjs";

const PERSON_WAIT_MS = Number(process.env.PERSON_WAIT_MS ?? 330_000);
const ask =
  'Call the ask-person tool of the cogwork MCP server one time with the question "Which color: red or blue?". Then reply with only the answer of the person.';

/** The questions of `thread` that wait in the daemon. */
const questionsOf = async (daemon, thread) =>
  (await daemon.control.state()).questions.filter((question) => question.thread === thread);

// The cases c9b and c9c run against one daemon: each driver has a process with the name `process-1`.
const recordsOf = async (daemon, harness) =>
  (await daemon.control.records()).filter(
    (record) => record.process === harness.name && record.thread === harness.thread,
  );

/** A Tool that runs 10 seconds. `toolTimeoutSec: null` sends no `tool_timeout_sec`. */
async function tenSeconds({ daemon, adapter }, toolTimeoutSec) {
  const harness = await adapter.open({ thread: "thread-c9a", tools: codexTools, toolTimeoutSec });
  await harness.start();
  const turn = await harness.turn(
    "Call the wait-seconds tool of the cogwork MCP server one time with 10 seconds. Then reply with the result as JSON, and nothing else.",
  );
  logTurn(turn);
  for (const record of await recordsOf(daemon, harness)) log("RECORD", recordLine(record));
  const [called] = callsOf(turn);
  expect("the call of 10 seconds completed", [called?.status, called?.value], ["completed", { waited: 10 }]);
  expect("the call took 10 seconds", called?.durationMs >= 10_000 && called?.durationMs < 12_000, true);
}

export const timeCases = {
  // C9 (a). A Tool that runs 10 seconds, with `tool_timeout_sec: 3900` and with no key.
  c9a: (context) => tenSeconds(context, 3900),
  "c9a-default": (context) => tenSeconds(context, null),

  // C9 (b). `ask-person` with NO `tool_timeout_sec`: the limit of Codex is 300 seconds. The prompt
  // does not say what to do after a failure, so the log shows what the agent does itself.
  async c9b({ daemon, adapter, tap }) {
    const harness = await adapter.open({ thread: "thread-c9b", tools: codexTools, toolTimeoutSec: null });
    await harness.start();
    const live = await harness.begin(ask, { timeoutMs: 460_000 });
    const first = await waitFor(
      "the agent asked",
      async () => (await questionsOf(daemon, harness.thread))[0],
      120_000,
    );
    expect("the agent called ask-person", first !== undefined, true);
    log(`QUESTION ${first?.id} waits. The person does not answer it. The entry has no tool_timeout_sec.`);
    // A second question of the thread: the agent called `ask-person` again. The person answers it after 3 seconds.
    let turnEnded = false;
    const later = (async () => {
      const answered = [];
      while (!turnEnded) {
        const next = (await questionsOf(daemon, harness.thread)).find(
          (question) => question.id !== first?.id && !answered.includes(question.id),
        );
        if (next) {
          log(
            `QUESTION ${next.id} waits: the agent called ask-person again. The person answers "blue" after 3 seconds.`,
          );
          await sleep(3000);
          await daemon.control.answer(next.id, "blue");
          answered.push(next.id);
        }
        await sleep(500);
      }
      return answered;
    })();
    const turn = await live.done;
    turnEnded = true;
    const answeredLater = await later;
    logTurn(turn);
    const calls = turn.mcpItems.map(({ id, tool, status, durationMs, error, at: ended }) => ({
      id,
      tool,
      status,
      durationMs,
      error,
      endedAt: ended,
    }));
    log("FACT each MCP tool call of the turn, with its call id (the item id):", JSON.stringify(calls));
    expect(
      "Codex ended the first call after its limit of 300 seconds",
      [calls[0]?.status, Math.round((calls[0]?.durationMs ?? 0) / 1000)],
      ["failed", 300],
    );
    log(
      "FACT what the agent did after the limit:",
      JSON.stringify({
        callsAfterTheLimit: calls.slice(1).map((entry) => entry.tool),
        secondQuestionsAnswered: answeredLater,
        reply: turn.reply,
      }),
    );
    if (calls.length > 1) expect("the next call has a new call id", calls[1].id !== calls[0].id, true);
    // Is the handler of the first call alive in the daemon? An answer to its question ends it, and
    // the Tool host then writes a record. With no record, the daemon stopped the handler.
    const before = (await recordsOf(daemon, harness)).length;
    const answered = await daemon.control.answer(first.id, "late");
    await sleep(1500);
    const records = await recordsOf(daemon, harness);
    for (const record of records) log("RECORD", recordLine(record));
    log(
      "FACT the first call in the daemon after the limit of Codex:",
      JSON.stringify({
        answerReachedAQuestion: answered,
        aRecordCameAfterTheLateAnswer: records.length > before,
        meaning:
          records.length > before
            ? "the handler waited after Codex ended the call"
            : "the daemon stopped the handler when Codex ended the call",
      }),
    );
    if (tap) log("TAP the MCP requests of the case:", JSON.stringify(tap.counts()));
    log("HTTP (the stdout of the daemon):", JSON.stringify(daemon.http()));
  },

  // C9 (c). `ask-person` with `tool_timeout_sec: 3900`: the person answers after 330 seconds.
  async c9c({ daemon, adapter }) {
    const harness = await adapter.open({ thread: "thread-c9c", tools: codexTools, toolTimeoutSec: 3900 });
    await harness.start();
    const live = await harness.begin(ask, { timeoutMs: PERSON_WAIT_MS + 180_000 });
    const question = await waitFor(
      "the agent asked",
      async () => (await questionsOf(daemon, harness.thread))[0],
      120_000,
    );
    expect("the agent called ask-person", question !== undefined, true);
    log(
      `QUESTION ${question?.id} waits. The person answers after ${PERSON_WAIT_MS / 1000} seconds. The entry has tool_timeout_sec 3900.`,
    );
    const askedAt = at();
    const early = await Promise.race([live.done, sleep(PERSON_WAIT_MS).then(() => undefined)]);
    expect(
      "the turn is open after the wait, and the app-server process lives",
      [early === undefined, harness.connection.isClosed],
      [true, false],
    );
    log(`the person answers "blue" ${(at() - askedAt).toFixed(0)} seconds after the question`);
    log("ANSWER", JSON.stringify(await daemon.control.answer(question.id, "blue")));
    const turn = early ?? (await live.done);
    logTurn(turn);
    for (const record of await recordsOf(daemon, harness)) log("RECORD", recordLine(record));
    const [called] = callsOf(turn);
    expect(
      "the call completed with the answer",
      [called?.status, called?.value],
      ["completed", { answer: "blue" }],
    );
    expect("the call waited longer than 300 seconds", called?.durationMs > 300_000, true);
    expect("the answer reached the agent", /blue/i.test(turn.reply), true);
  },

  // C9 (d). The limit with a small `tool_timeout_sec`, and the call after the limit: a new call id.
  async c9d({ daemon, adapter }) {
    const harness = await adapter.open({ thread: "thread-c9d", tools: codexTools, toolTimeoutSec: 5 });
    await harness.start();
    const turn = await harness.turn(
      "Call the wait-seconds tool of the cogwork MCP server with 12 seconds. If the call fails, call the wait-seconds tool one more time with 1 second. Then reply with the result or the exact error text of each call.",
    );
    logTurn(turn);
    const calls = turn.mcpItems.map(({ id, tool, status, input, durationMs, error }) => ({
      id,
      tool,
      status,
      input,
      durationMs,
      error,
    }));
    log("FACT each MCP tool call of the turn, with its call id (the item id):", JSON.stringify(calls));
    // A handler that the daemon did not stop ends 12 seconds after its start, and the Tool host
    // then writes a record. Read the records 16 seconds after the start of the first call.
    const firstStarted = turn.started[0]?.at ?? at();
    await sleep(Math.max(0, (firstStarted + 16 - at()) * 1000));
    const records = await recordsOf(daemon, harness);
    for (const record of records)
      log("RECORD", recordLine({ ...record, meta: { callId: record.meta?.callId } }));
    expect(
      "Codex ended the first call after tool_timeout_sec (5 seconds)",
      [calls[0]?.status, Math.round((calls[0]?.durationMs ?? 0) / 1000)],
      ["failed", 5],
    );
    expect("the agent called again after the limit, and that call completed", calls[1]?.status, "completed");
    expect(
      "the call after the limit has a new call id",
      calls.length > 1 && calls[1].id !== calls[0].id,
      true,
    );
    expect(
      "16 seconds after the start, the Tool host has a record of the second call only: the daemon stopped the first handler",
      records.map((record) => record.callId),
      [calls[1]?.id],
    );
  },
};
