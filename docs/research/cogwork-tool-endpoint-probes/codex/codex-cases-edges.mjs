// PROTOTYPE, not for a pull request. Cases of `real-codex.mjs`, the edges (C10): the daemon stops
// during a call (a), and between two turns (b). The daemon starts again on the same port. Its
// tokens are in memory only, so the token of the Harness process is then not known (HTTP 401).
import { at, codexTools, expect, log, recordLine, sleep } from "./codex-probe-setup.mjs";
import { callsOf, logTurn } from "./codex-turns.mjs";

const fail =
  "If the call fails, do not call a tool again: reply with the exact error text that you received.";
const read = (thread) =>
  `Call the thread-read tool of the cogwork MCP server one time with the thread "${thread}". Then reply with the result as JSON. ${fail}`;

/** One turn that asks for one call, in the state `state` of the daemon. Logs what Codex and the agent got. */
async function callIn(state, harness, daemon, thread) {
  log(`STATE ${state}`);
  const from = daemon.lines.length;
  const turn = await harness.turn(read(thread));
  logTurn(turn);
  log(
    `FACT ${state}:`,
    JSON.stringify({
      item: callsOf(turn).map(({ tool, status, durationMs, error }) => ({ tool, status, durationMs, error })),
      searches: turn.searches,
      turn: turn.status,
      errors: turn.errors,
      reply: turn.reply,
      httpOfTheDaemon: daemon.http(from),
    }),
  );
  log(`CODEX STATUS ${state}:`, JSON.stringify(await harness.status()));
  return turn;
}

/** The daemon starts again on the same port, with no token. Then the agent asks for one more call. */
async function afterRestart(harness, daemon) {
  await daemon.start();
  const up = await callIn(
    "the daemon runs again, and the Harness process has the old token",
    harness,
    daemon,
    "t-10-up",
  );
  log("STARTUP notifications of the server cogwork in this process:", JSON.stringify(harness.startup));
  const records = await daemon.control.records();
  for (const record of records) log("RECORD", recordLine(record));
  expect("the new daemon ran no call of the old token", records.length, 0);
  expect("the call with the old token did not complete", callsOf(up)[0]?.status === "completed", false);
  return up;
}

export const edgeCases = {
  // C10 (a). SIGKILL the daemon during a call.
  async c10a({ daemon, adapter }) {
    const harness = await adapter.open({ thread: "thread-c10a", tools: codexTools });
    await harness.start();
    const live = await harness.begin(
      `Call the wait-seconds tool of the cogwork MCP server one time with 60 seconds. Then reply with the result as JSON. ${fail}`,
    );
    await live.toolStarted();
    await sleep(10_000);
    const killedAt = at();
    await daemon.kill();
    log("DAEMON killed with SIGKILL, 10 seconds after the call started");
    const during = await live.done;
    logTurn(during);
    const [called] = callsOf(during);
    log(
      "FACT the daemon stopped during the call:",
      JSON.stringify({
        item: { status: called?.status, durationMs: called?.durationMs, error: called?.error },
        secondsFromTheKillToTheEndOfTheCall: Number(((during.mcpItems[0]?.at ?? at()) - killedAt).toFixed(1)),
        turn: during.status,
        reply: during.reply,
      }),
    );
    expect("the call failed when the daemon stopped", called?.status, "failed");
    log("CODEX STATUS the daemon is down:", JSON.stringify(await harness.status()));
    await callIn("the daemon is down", harness, daemon, "t-10-down");
    await afterRestart(harness, daemon);
  },

  // C10 (b). SIGKILL the daemon between two turns. At the end: the way back is a new process.
  async c10b({ daemon, adapter }) {
    const harness = await adapter.open({ thread: "thread-c10b", tools: codexTools, ephemeral: false });
    const started = await harness.start();
    const first = await harness.turn(read("t-10-first"));
    logTurn(first);
    expect("the call before the stop completed", callsOf(first)[0]?.status, "completed");
    await daemon.kill();
    log("DAEMON killed with SIGKILL between two turns");
    const down = await callIn("the daemon is down", harness, daemon, "t-10-down");
    expect("the call failed while the daemon was down", callsOf(down)[0]?.status === "completed", false);
    await afterRestart(harness, daemon);
    await harness.close();

    // The way back (PO-50): a new Harness process gets a new token, and `thread/resume` gets the entry.
    const next = await adapter.open({ thread: "thread-c10b", tools: codexTools, ephemeral: false });
    await next.resume(started.thread.id);
    const again = await next.turn(read("t-10-new-process"));
    logTurn(again);
    expect(
      "a new process with a new token calls the Tool",
      callsOf(again)[0]?.value?.calledBy,
      "thread-c10b (codex)",
    );
  },
};
