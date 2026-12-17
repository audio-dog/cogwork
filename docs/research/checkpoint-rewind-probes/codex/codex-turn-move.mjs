// PROTOTYPE, not for a pull request. A move of the thread into a new working
// folder in the middle of a turn (`thread-move`, GC-21). A part of the probe
// adapter `codex-probe-adapter.mjs`.
//
// The turn of the session stays one turn: its event stream stays open, and
// the adapter runs a second Codex turn in the new working folder.
//
// `how`:
// - `'new-process'`: end the app-server process, start a new process in the
//   new folder, `thread/resume` with `cwd`, then `turn/start` with `text`
//   (the decision GC-21 and PO-23).
// - `'turn-cwd'`: `turn/interrupt`, then `turn/start` with `cwd` and `text`
//   in the SAME process.

import { INTERRUPT_GRACE_MS, sleep } from "./codex-connection.mjs";
import { textInput } from "./codex-turn-start.mjs";

export function turnMove(thisTurn) {
  const { adapter, config, threadId, events } = thisTurn;

  /** Each item that started and did not complete gets an end in the stream. */
  const closeOpenItems = (note) => {
    for (const item of thisTurn.openItems.values()) {
      events.push({
        type: "item.completed",
        item:
          item.type === "mcp_tool_call"
            ? { ...item, status: "completed", result: { content: [{ type: "text", text: note }] } }
            : { ...item, status: "failed" },
      });
    }
    thisTurn.openItems.clear();
  };

  const move = async ({ cwd, text, how = "new-process", end = "stdin", waitBeforeMessageMs = 0 }) => {
    if (thisTurn.turnDone || thisTurn.aborted || !thisTurn.connection) {
      throw new Error("The thread has no turn that runs.");
    }
    const report = { how, from: thisTurn.folderOf(), to: cwd, oldPid: thisTurn.connection.pid };
    thisTurn.moving = true;
    thisTurn.noMoreSteers();
    const oldTurnId = thisTurn.turnId;
    const oldTurnEnd = new Promise((resolve) => {
      thisTurn.onMovedTurnEnd = resolve;
    });
    const startedAt = Date.now();
    if (how === "new-process") {
      const old = thisTurn.connection;
      // `end: 'stdin'`: the end of stdin stops the app-server, and a kill comes
      // after a grace time. `end: 'sigkill'`: the process gets no time to
      // write the end of the turn.
      report.end = end;
      if (end === "sigkill") await old.kill("SIGKILL");
      else old.end();
      await old.closed;
      report.oldProcessEndedMs = Date.now() - startedAt;
      adapter.folders.set(threadId, cwd);
      const connection = await thisTurn.openProcess();
      report.newPid = connection.pid;
      const resumed = await connection.call("thread/resume", {
        threadId: thisTurn.codexThreadId,
        excludeTurns: true,
        ...thisTurn.runtimeOf(),
      });
      connection.loaded.add(resumed.thread.id);
      report.resumed = {
        threadId: resumed.thread.id,
        sameThreadId: resumed.thread.id === thisTurn.codexThreadId,
        cwd: resumed.cwd,
        threadCwd: resumed.thread.cwd,
        status: resumed.thread.status,
      };
    } else {
      const interrupted = await Promise.race([
        thisTurn.connection
          .call("turn/interrupt", { threadId: thisTurn.codexThreadId, turnId: oldTurnId })
          .then(
            () => "answered",
            (error) => `failed: ${error.message}`,
          ),
        sleep(INTERRUPT_GRACE_MS).then(() => "no answer"),
      ]);
      const ended = await Promise.race([oldTurnEnd, sleep(10_000).then(() => undefined)]);
      report.interrupt = { response: interrupted, turnStatus: ended?.status ?? "no turn/completed" };
      adapter.folders.set(threadId, cwd);
    }
    closeOpenItems(`The thread moved to ${cwd}.`);
    // Does the agent continue by itself, with no message?
    thisTurn.turnId = undefined;
    if (waitBeforeMessageMs > 0) {
      await sleep(waitBeforeMessageMs);
      report.turnWithNoMessage = thisTurn.turnId ?? null;
    }
    thisTurn.moving = false;
    thisTurn.onMovedTurnEnd = undefined;
    if (thisTurn.turnId === undefined) {
      const turn = await thisTurn.connection.call("turn/start", {
        threadId: thisTurn.codexThreadId,
        input: [textInput(text)],
        ...(how === "turn-cwd" ? { cwd } : {}),
        ...(config.effort ? { effort: config.effort } : {}),
      });
      thisTurn.turnId ??= turn.turn.id;
      report.message = text;
    }
    report.oldTurnId = oldTurnId;
    report.newTurnId = thisTurn.turnId;
    report.totalMs = Date.now() - startedAt;
    thisTurn.takeSteers();
    return report;
  };
  return { move };
}
