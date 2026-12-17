// PROTOTYPE, not for a pull request. The case `concurrent` of `real-codex.mjs`: one Codex process
// against a daemon that the drivers of Claude Code and of Cursor use at the same time.
//
//   ORIGIN=http://127.0.0.1:<port> node real-codex.mjs concurrent
//
// It issues its own token, starts one process, and runs one turn with three calls. It prints one
// line `CONCURRENT-RESULT {json}` with what the agent got. `THREAD` sets the name of the thread.
import { codexTools, expect, log, print, recordLine } from "./codex-probe-setup.mjs";
import { callsOf, logTurn } from "./codex-turns.mjs";

export const concurrentCases = {
  async concurrent({ daemon, adapter }) {
    if (daemon.owned) log("NOTE no ORIGIN: the case runs against its own daemon, with no other Harness.");
    const thread = process.env.THREAD ?? "thread-concurrent-codex";
    const harness = await adapter.open({ thread, tools: codexTools });
    await harness.start();
    const turn = await harness.turn(
      'Call these tools of the cogwork MCP server one time each, one after the other, in this order:\n1. thread-read with the thread "shared-1"\n2. wait-seconds with 10 seconds\n3. thread-mark with the mark "wait"\nThen reply with the three results as one JSON array, and nothing else.',
    );
    logTurn(turn);
    const records = (await daemon.control.records()).filter(
      (record) => record.process === harness.name && record.thread === thread,
    );
    for (const record of records)
      log("RECORD", recordLine({ ...record, meta: { callId: record.meta?.callId } }));
    const calls = callsOf(turn).map(({ tool, status, durationMs, value, error }) => ({
      tool,
      status,
      durationMs,
      result: value,
      error,
    }));
    expect(
      "the three calls completed, in the order of the prompt",
      calls.map((entry) => `${entry.tool} ${entry.status}`),
      ["thread-read completed", "wait-seconds completed", "thread-mark completed"],
    );
    expect("thread-read names the thread of this token", calls[0]?.result?.calledBy, `${thread} (codex)`);
    expect("thread-mark set the mark of the thread of this token", calls[2]?.result?.thread, thread);
    expect(
      "the Tool host recorded the three calls for this thread",
      records.map((record) => record.tool),
      ["thread-read", "wait-seconds", "thread-mark"],
    );
    print(
      `CONCURRENT-RESULT ${JSON.stringify({ harness: "codex", thread, process: harness.name, turn: turn.status, calls, reply: turn.reply })}`,
    );
  },
};
