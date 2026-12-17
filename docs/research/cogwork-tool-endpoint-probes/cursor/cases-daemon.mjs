// PROTOTYPE, not for a pull request. Case C10 (the daemon stops, route M) and the case
// `concurrent` (one turn against a daemon that the parent driver shares with the other Harnesses).
import { control } from "../client/mcp-client.mjs";
import { CURSOR_TOOLS, resultTextOf, runCase, toolWords } from "./case-parts.mjs";
import { callNameOf, callsTo, cogworkEntry } from "./harness-process.mjs";
import { check, log, logRecords, raw, secret, sleep, startDaemon } from "./probe-kit.mjs";

const readPrompt = (thread) =>
  `Call ${toolWords("M", "thread-read")} with thread \`${thread}\`. ` +
  "Reply with one line: `TITLE: <the title>`, or `FAILED: <the exact text of the error>`.";

/** What one turn shows about the calls to a Tool. */
export const seen = (turn, tool) => {
  const calls = callsTo(turn, tool);
  return {
    callsToTheTool: calls.length,
    results: calls.map((call) => ({
      status: call.result?.status,
      text: resultTextOf(call),
      endedAtSeconds:
        call.completedAtMs === undefined ? undefined : Math.round(call.completedAtMs / 100) / 10,
    })),
    otherCallsOfTheAgent: turn.calls.filter((call) => !calls.includes(call)).map(callNameOf),
    reply: turn.text.slice(-300),
    turnCancelledByTheDriver: turn.cancelled,
  };
};

/** Start the daemon again on the same port. Its tokens are in memory, so each old token is gone. */
export async function startAgain(context) {
  context.daemon = await startDaemon(context.port);
  context.control = control(context.daemon.origin);
  log(
    `THE DAEMON STARTED AGAIN on ${context.daemon.origin}, pid ${context.daemon.pid}. It knows no old token.`,
  );
}

/** C10 (a): SIGKILL the daemon during a call. */
const stopsDuringACall = () =>
  runCase(
    "c10a-m",
    async (context, open) => {
      const thread = context.thread();
      const harnessProcess = await open({ route: "M", thread, tools: CURSOR_TOOLS });
      let killedAtMs;
      const startedAt = Date.now();
      const killer = (async () => {
        // The call is open when the Tool host has no record of it and 15 seconds passed.
        await sleep(25_000);
        killedAtMs = Date.now() - startedAt;
        log(`SIGKILL the daemon, pid ${context.daemon.pid}, ${killedAtMs} ms after the start of the turn`);
        await context.daemon.kill();
      })();
      const during = await harnessProcess.turn(
        `Call ${toolWords("M", "wait-seconds")} with seconds 60. Wait for its result. ` +
          "Reply with one line: `WAITED: <the waited value>`, or `FAILED: <the exact text of the error>`.",
        { label: "1 (the daemon stops during the call)", timeoutMs: 240_000 },
      );
      await killer;
      const duringFacts = seen(during, "wait-seconds");
      log("STATE 1, the daemon stopped during the call:", duringFacts);
      check(
        duringFacts.results[0]?.status === "error",
        "the SDK ended the open call with an error when the daemon stopped",
        duringFacts.results[0],
      );

      await startAgain(context);
      const after = await harnessProcess.turn(readPrompt("t-2"), {
        label: "2 (the daemon runs again, the old token is gone)",
        timeoutMs: 180_000,
      });
      const afterFacts = seen(after, "thread-read");
      log("STATE 2, the daemon runs again and the process has its old token:", afterFacts);
      const records = await logRecords(context, thread, "the new daemon");
      check(records.length === 0, "the new daemon did not run a Tool for the old token");

      // The owner of the Harness process ends the process and starts a new one with a new token.
      const { agentId } = harnessProcess;
      await harnessProcess.close();
      const next = await open({ route: "M", thread, tools: CURSOR_TOOLS, agentId });
      const recovered = await next.turn(readPrompt("t-3"), { label: "3 (a new child, a new token)" });
      check(
        callsTo(recovered, "thread-read")[0]?.result?.status === "success",
        "a new child that resumes the agent with a new token calls the Tools again",
      );
      return { killedAtMs, duringTheCall: duringFacts, afterTheRestart: afterFacts };
    },
    { needsOwnDaemon: true },
  );

/** C10 (b): SIGKILL the daemon between two turns. */
const stopsBetweenTurns = () =>
  runCase(
    "c10b-m",
    async (context, open) => {
      const thread = context.thread();
      const harnessProcess = await open({ route: "M", thread, tools: CURSOR_TOOLS });
      const first = await harnessProcess.turn(readPrompt("t-1"), { label: "1 (the daemon runs)" });
      check(callsTo(first, "thread-read")[0]?.result?.status === "success", "the Tool works before the stop");
      await logRecords(context, thread, "the first daemon");

      log(`SIGKILL the daemon, pid ${context.daemon.pid}, between two turns`);
      await context.daemon.kill();
      const stopped = await harnessProcess.turn(readPrompt("t-2"), {
        label: "2 (the daemon is stopped)",
        timeoutMs: 180_000,
      });
      const stoppedFacts = seen(stopped, "thread-read");
      log("STATE 1, the daemon is stopped:", stoppedFacts);

      await startAgain(context);
      const after = await harnessProcess.turn(readPrompt("t-3"), {
        label: "3 (the daemon runs again, the old token is gone)",
        timeoutMs: 180_000,
      });
      const afterFacts = seen(after, "thread-read");
      log("STATE 2, the daemon runs again and the process has its old token:", afterFacts);
      const records = await logRecords(context, thread, "the new daemon, before a new token");
      check(records.length === 0, "the new daemon did not run a Tool for the old token");

      // The same child gets a new entry for one run (`SendOptions.mcpServers` of the SDK).
      const newToken = secret(
        await context.control.issue({
          thread,
          harness: "cursor",
          process: harnessProcess.processId,
          tools: CURSOR_TOOLS,
        }),
      );
      const withNewEntry = await harnessProcess.turn(readPrompt("t-4"), {
        label: "4 (the same child, a new token in the entry of this run)",
        entryForThisRun: cogworkEntry(context.origin, newToken),
        timeoutMs: 180_000,
      });
      const newEntryFacts = seen(withNewEntry, "thread-read");
      log("STATE 3, the same child with a new token in `send({ mcpServers })`:", newEntryFacts);
      await logRecords(context, thread, "the new daemon, after a new token");
      await context.control.revoke(newToken);
      return {
        whileStopped: stoppedFacts,
        afterTheRestart: afterFacts,
        sameChildWithANewEntry: {
          works: newEntryFacts.results[0]?.status === "success",
          ...newEntryFacts,
        },
      };
    },
    { needsOwnDaemon: true },
  );

const concurrentRoute = process.env.CURSOR_ROUTE === "T" ? "T" : "M";

/** `concurrent`: one turn with three calls, on route M or on the route of `CURSOR_ROUTE`. The parent driver reads the last line. */
const concurrent = () =>
  runCase(concurrentRoute === "T" ? "concurrent-t" : "concurrent", async (context, open) => {
    const thread = context.thread();
    const route = concurrentRoute;
    const harnessProcess = await open({ route, thread, tools: CURSOR_TOOLS });
    const turn = await harnessProcess.turn(
      `Call ${toolWords(route, "thread-read")} with thread \`shared-1\`. Then call ${toolWords(route, "wait-seconds")} with seconds 10. ` +
        `Then call ${toolWords(route, "thread-mark")} with mark \`wait\`. Reply with three lines: \`TITLE: <the title>\`, \`WAITED: <the waited value>\`, \`MARK: <the mark>\`.`,
      { label: "1" },
    );
    const records = await logRecords(context, thread);
    const result = {
      harness: "cursor",
      route,
      thread,
      calledBy: resultTextOf(callsTo(turn, "thread-read")[0]),
      waited: resultTextOf(callsTo(turn, "wait-seconds")[0]),
      mark: resultTextOf(callsTo(turn, "thread-mark")[0]),
      records: records.map(
        (record) => `${record.tool} ${record.handling} ok=${record.ok} ${record.millis} ms`,
      ),
      reply: turn.text.slice(-200),
    };
    check(
      records.length === 3 && records.every((record) => record.ok && record.thread === thread),
      "the Tool host ran the three calls for this thread",
    );
    check(result.calledBy.includes(`${thread} (cursor)`), "`calledBy` names this thread");
    raw(`CONCURRENT-RESULT ${JSON.stringify(result)}`);
    return result;
  });

export const daemonCases = {
  "c10a-m": stopsDuringACall,
  "c10b-m": stopsBetweenTurns,
  concurrent,
};
