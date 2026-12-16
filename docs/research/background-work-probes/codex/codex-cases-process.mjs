// PROTOTYPE, not for a pull request. Cases of `real-codex.mjs`: what ends
// with the process (case P).

import { cogwork, open, send, within, listTerminals } from "./codex-probe-cogwork.mjs";
import { report } from "./codex-probe-report.mjs";
import {
  realCodex,
  log,
  sleep,
  spawns,
  short,
  isAlive,
  osProcesses,
  THREAD,
  facts,
  expect,
  expectActivity,
  waitFor,
} from "./codex-probe-setup.mjs";
import { mark, marker, BACKGROUND_RULES } from "./codex-probe-tools.mjs";

export const processCases = {
  // Case P. What ends with the process (PO-31, PO-40).
  async "process-end"() {
    const how = process.env.KILL ?? "sigkill";
    const [a, b] = [marker(), marker()];
    const session = await open({ ephemeral: false }, [mark]);
    const finished = [];
    session.onEvent("RUN_FINISHED", ({ event }) => finished.push(event.runId));
    const first = await send(
      session,
      `Do three steps. Step 1: start the shell command \`sleep 200.${a}; echo done-${a}\`. ${BACKGROUND_RULES} Step 2: call the mark tool for that command with the mark "wait" (the id is the session ID of the command). Step 3: use your spawn_agent tool one time to start a sub-agent with this task: "Run the shell command \`sleep 150.${b}; echo sub-${b}\` and wait until it finishes. Then reply with exactly: SUBDONE". Do not call wait_agent and do not close the sub-agent. Then reply with exactly one word: STARTED.`,
    );
    log("FIRST", first.text);
    await waitFor("the first turn ended", () => finished.length >= 1, 5000);
    await waitFor("the command of the Subagent runs", () => osProcesses(`sleep 150.${b}`).length > 0, 30_000);
    await expectActivity("before the end of the process", "working");
    const state = cogwork.adapter.stateOf(THREAD);
    const codexThreadId = state.codexThreadId;
    const childThreadId = [...state.subagents.keys()][0];
    const commandId = facts.state().background.find((item) => item.kind === "command")?.id;
    expect(
      "background work before the end of the process",
      facts.state().background.map(({ kind, holds }) => ({ kind, holds })),
      [
        { kind: "command", holds: true },
        { kind: "subagent", holds: true },
      ],
    );
    await listTerminals("before the end of the process");
    const codexPid = spawns().find((entry) => entry.event === "start")?.pid;
    const osBefore = {
      appServer: osProcesses(`${realCodex} app-server`),
      command: osProcesses(`sleep 200.${a}`),
      commandOfSubagent: osProcesses(`sleep 150.${b}`),
    };
    log("OS before:", JSON.stringify(osBefore));
    // A request that waits when the process ends.
    const pending = cogwork.adapter
      .rpc(THREAD, "thread/read", { threadId: codexThreadId, includeTurns: true })
      .then(
        () => "answered",
        (error) => `rejected: ${error.message}`,
      );
    const killedAt = Date.now();
    log(`END THE PROCESS: ${how}`);
    if (how === "stdin") await cogwork.adapter.closeAll();
    else if (how === "sigterm") await cogwork.adapter.kill(THREAD, "SIGTERM");
    else if (how === "sigkill") await cogwork.adapter.kill(THREAD, "SIGKILL");
    else {
      cogwork.adapter.stateOf(THREAD).endReason = "the host sent SIGKILL to the app-server process only";
      process.kill(codexPid, "SIGKILL");
    }
    const ended = await waitFor(
      "the fact process.ended",
      () => facts.facts.find((fact) => fact.type === "process.ended"),
      15_000,
    );
    log(`process.ended after ${Date.now() - killedAt} ms:`, JSON.stringify(ended));
    log("a request that waited:", await within(pending, 3000, "no answer and no rejection after 3 s"));
    const after = facts.state();
    log(
      "STATE after process.ended:",
      JSON.stringify({
        activity: after.activity,
        background: after.background,
        lost: after.lost,
        hasProcess: after.hasProcess,
      }),
    );
    expect(
      "the lost work",
      after.lost.map(({ kind, held }) => ({ kind, held })),
      [
        { kind: "command", held: true },
        { kind: "subagent", held: true },
      ],
    );
    await expectActivity("after the process ended", "idle");
    await sleep(3000);
    const osAfter = {
      appServerIsAlive: isAlive(codexPid),
      command: osProcesses(`sleep 200.${a}`),
      commandOfSubagent: osProcesses(`sleep 150.${b}`),
    };
    log("OS 3 s after:", JSON.stringify(osAfter));
    log(
      "the wrapper of the CLI recorded:",
      JSON.stringify(spawns().filter((entry) => entry.event === "exit")),
    );
    // A new process, and `thread/resume`: what Codex has of the lost work.
    const second = await send(
      session,
      `Do not start a new command and do not start a sub-agent. Call your write_stdin tool one time with the session ID ${commandId} and empty chars, to see if that command still runs. Then reply with one line: RUNNING or GONE, and then the text of the tool result.`,
    );
    log("SECOND (a new process)", second.text);
    const resumedList = await listTerminals("in the new process, after thread/resume");
    const read = await cogwork.adapter
      .rpc(THREAD, "thread/read", { threadId: codexThreadId, includeTurns: true })
      .catch((error) => ({ error: error.message }));
    const items = (read.thread?.turns ?? []).flatMap((turn) =>
      turn.items
        .filter((item) => ["commandExecution", "collabAgentToolCall", "mcpToolCall"].includes(item.type))
        .map(({ type, id, status, processId, exitCode, tool, receiverThreadIds, agentsStates, command }) => ({
          turn: turn.id,
          turnStatus: turn.status,
          type,
          id,
          status,
          processId,
          exitCode,
          tool,
          command,
          receiverThreadIds,
          agentsStates,
        })),
    );
    log("thread/read of the thread, in the new process:", short(items, 1800));
    const child = childThreadId
      ? await cogwork.adapter
          .rpc(THREAD, "thread/read", { threadId: childThreadId, includeTurns: true })
          .then(
            (result) => ({
              status: result.thread.status,
              turns: result.thread.turns.map((turn) => ({
                id: turn.id,
                status: turn.status,
                items: turn.items.map(({ type, status, exitCode }) => ({ type, status, exitCode })),
              })),
            }),
            (error) => ({ error: error.message }),
          )
      : undefined;
    log("thread/read of the Subagent thread, in the new process:", short(child, 1200));
    expect("the list of Codex in the new process", resumedList.length, 0);
    // The probe leaves no process.
    for (const line of [...osProcesses(`sleep 200.${a}`), ...osProcesses(`sleep 150.${b}`)]) {
      const pid = Number(line.split(" ")[0]);
      log("CLEANUP: the probe stops the process that stayed:", line);
      try {
        process.kill(pid, "SIGKILL");
      } catch {
        // It ended between the list and the signal.
      }
    }
    await report(session, {
      how,
      processEnded: ended,
      endedAfterMs: Date.now() - killedAt,
      osBefore,
      osAfter,
      lost: after.lost,
      secondText: second.text,
      threadReadItems: items,
      subagentThread: child,
    });
  },
};
