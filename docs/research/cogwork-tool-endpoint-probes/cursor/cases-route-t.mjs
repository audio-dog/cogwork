// PROTOTYPE, not for a pull request. The route T cases that decision TE-02 depends on: custom
// tools in Full access (C7), `Agent.resume` with custom tools (C4), and the daemon stops (C10).
import { CURSOR_TOOLS, resultTextOf, runCase, toolWords } from "./case-parts.mjs";
import { seen, startAgain } from "./cases-daemon.mjs";
import { callNameOf, callsTo } from "./harness-process.mjs";
import { check, log, logRecords, sleep } from "./probe-kit.mjs";

const tool = (name) => toolWords("T", name);
const readPrompt = (thread) =>
  `Call ${tool("thread-read")} with thread \`${thread}\`. ` +
  "Reply with one line: `TITLE: <the title>`, or `FAILED: <the exact text of the error>`.";
const waitPrompt = (seconds) =>
  `Call ${tool("wait-seconds")} with seconds ${seconds}. Wait for its result. ` +
  "Reply with one line: `WAITED: <the waited value>`, or `FAILED: <the exact text of the error>`.";
const passed = (turn, name) => callsTo(turn, name)[0]?.result?.status === "success";

/**
 * C7, Full access: the sandbox of the SDK off and Auto-review off. The second process has a
 * handler that rejects each request, so a custom tool that asked for approval would fail.
 */
const fullAccess = () =>
  runCase("c7-t-full-access", async (context, open) => {
    const facts = {};
    for (const [label, approveMcpServers] of [
      ["no handler", undefined],
      ["a handler that rejects each request", []],
    ]) {
      const thread = context.thread();
      const harnessProcess = await open({
        route: "T",
        thread,
        tools: CURSOR_TOOLS,
        sandbox: false,
        autoReview: false,
        ...(approveMcpServers ? { approveMcpServers } : {}),
      });
      log(`THE SETTINGS OF THE SDK: sandbox off, Auto-review off, onToolApproval: ${label}`);
      const turn = await harnessProcess.turn(
        `Call ${tool("thread-read")} with thread \`t-9\`. Then call ${tool("thread-mark")} with mark \`wait\`. ` +
          `Then call ${tool("outside-write")} with text \`probe\`. Call each tool one time only. ` +
          "Reply with three lines: `TITLE: <the title>`, `MARK: <the mark>` and `WRITTEN: <the written value>`. If a call fails, write the exact text of the error in its line.",
        { label, timeoutMs: 150_000 },
      );
      const records = await logRecords(context, thread);
      log("EACH REQUEST THAT `onToolApproval` GOT:", harnessProcess.approvals);
      check(
        ["thread-read", "thread-mark", "outside-write"].every(
          (name) => passed(turn, name) && records.some((record) => record.tool === name && record.ok),
        ),
        `${label}: the three calls passed, and the Tool host ran them`,
        records.map((record) => `${record.tool} ${record.handling} ok=${record.ok}`),
      );
      check(
        !harnessProcess.approvals.some((request) => request.kind === "mcp"),
        `${label}: the SDK asked for no approval of a custom tool`,
      );
      facts[label] = {
        sandboxOfTheSdk: harnessProcess.facts.sandboxOfTheSdk,
        records: records.map((record) => `${record.tool} ${record.handling} ok=${record.ok}`),
        approvals: harnessProcess.approvals.map((request) => `${request.kind} -> ${request.approved}`),
        callsOfTheAgent: turn.calls.map(callNameOf),
      };
      await harnessProcess.close();
    }
    return facts;
  });

/** C4: two turns in one child, then a new child that resumes the SDK agent with custom tools. */
const resume = () =>
  runCase("c4-t", async (context, open) => {
    const thread = context.thread();
    const first = await open({ route: "T", thread, tools: CURSOR_TOOLS });
    const one = await first.turn(readPrompt("t-1"), { label: "1 (child 1)" });
    const two = await first.turn(
      `Call ${tool("thread-mark")} with mark \`wait\`. Reply with one line: \`MARK: <the mark>\`.`,
      { label: "2 (child 1)" },
    );
    check(
      passed(one, "thread-read") && passed(two, "thread-mark"),
      "the Tools work in two turns of one child",
    );
    const { agentId } = first;
    await first.close();

    const second = await open({ route: "T", thread, tools: CURSOR_TOOLS, agentId });
    check(second.agentId === agentId, "a new child resumed the same SDK agent", { agentId });
    const three = await second.turn(
      `Call ${tool("thread-read")} with thread \`t-3\`. Reply with two lines: \`TITLE: <the title>\` and \`FIRST: <the id of the thread that you read in your first turn>\`.`,
      { label: "3 (child 2, resumed, a new token in the adapter, custom tools again)" },
    );
    check(
      passed(three, "thread-read") && three.text.includes("t-1"),
      "the Tools work in the new child, and the agent knows its first turn",
    );
    await second.close();

    const third = await open({ route: "T", thread, tools: CURSOR_TOOLS, agentId, giveTools: false });
    const four = await third.turn(
      `Call ${tool("thread-read")} with thread \`t-4\`. If you do not have that tool now, reply with only the two words NO TOOL. Do not try another way.`,
      { label: "4 (child 3, resumed, with no custom tools)", timeoutMs: 120_000 },
    );
    const records = await logRecords(context, thread);
    check(
      !records.some((record) => record.input?.thread === "t-4"),
      "with no custom tools in the new child, the Tool does not run: the adapter must give them again",
      four.text.slice(-200),
    );
    check(
      new Set(records.map((record) => record.process)).size === 2,
      "the records name the two Harness processes of the thread",
      records.map((record) => `${record.process} ${record.tool}`),
    );
    return {
      agentId,
      withNoCustomTools: { reply: four.text.slice(-200), callsOfTheAgent: four.calls.map(callNameOf) },
    };
  });

/** C10 (a): SIGKILL the daemon during a call. The adapter and the child live. */
const stopsDuringACall = () =>
  runCase(
    "c10a-t",
    async (context, open) => {
      const thread = context.thread();
      const harnessProcess = await open({ route: "T", thread, tools: CURSOR_TOOLS });
      const killer = (async () => {
        await sleep(25_000);
        log(`SIGKILL the daemon, pid ${context.daemon.pid}, 25 s after the start of the turn`);
        await context.daemon.kill();
      })();
      const during = await harnessProcess.turn(waitPrompt(60), {
        label: "1 (the daemon stops during the call)",
        timeoutMs: 240_000,
      });
      await killer;
      const duringFacts = seen(during, "wait-seconds");
      log("STATE 1, the daemon stopped during the call:", duringFacts);
      check(
        duringFacts.results[0]?.status === "error",
        "the callback failed when the daemon stopped, and the SDK ended the call with an error",
        duringFacts.results[0],
      );

      await startAgain(context);
      await harnessProcess.renewToken();
      const recovered = await harnessProcess.turn(readPrompt("t-2"), {
        label: "2 (the daemon runs again, the same child, a new token in the adapter)",
      });
      await logRecords(context, thread, "the new daemon");
      check(
        passed(recovered, "thread-read"),
        "the same child calls the Tools again after the adapter got a new token",
      );
      return { duringTheCall: duringFacts, afterTheRestart: seen(recovered, "thread-read") };
    },
    { needsOwnDaemon: true },
  );

/** C10 (b): SIGKILL the daemon between two turns. The adapter and the child live. */
const stopsBetweenTurns = () =>
  runCase(
    "c10b-t",
    async (context, open) => {
      const thread = context.thread();
      const harnessProcess = await open({ route: "T", thread, tools: CURSOR_TOOLS });
      const first = await harnessProcess.turn(readPrompt("t-1"), { label: "1 (the daemon runs)" });
      check(passed(first, "thread-read"), "the Tool works before the stop");

      log(`SIGKILL the daemon, pid ${context.daemon.pid}, between two turns`);
      await context.daemon.kill();
      const stopped = await harnessProcess.turn(readPrompt("t-2"), {
        label: "2 (the daemon is stopped)",
        timeoutMs: 180_000,
      });
      const stoppedFacts = seen(stopped, "thread-read");
      log("STATE 1, the daemon is stopped:", stoppedFacts);
      check(
        stoppedFacts.results[0]?.status === "error",
        "the callback failed while the daemon was stopped",
        stoppedFacts.results[0],
      );

      await startAgain(context);
      await harnessProcess.renewToken();
      const recovered = await harnessProcess.turn(readPrompt("t-3"), {
        label: "3 (the daemon runs again, the same child, a new token in the adapter)",
      });
      await logRecords(context, thread, "the new daemon");
      check(
        passed(recovered, "thread-read"),
        "the same child calls the Tools again after the adapter got a new token",
      );
      return { whileStopped: stoppedFacts, afterTheRestart: seen(recovered, "thread-read") };
    },
    { needsOwnDaemon: true },
  );

/**
 * C10 (c): the daemon has the adapter, so the child loses its stdin when the daemon stops. The
 * driver ends the stdin of the child during a call, stops the daemon, and starts a new child that
 * resumes the SDK agent.
 */
const adapterStopsDuringACall = () =>
  runCase(
    "c10c-t",
    async (context, open) => {
      const thread = context.thread();
      const first = await open({ route: "T", thread, tools: CURSOR_TOOLS });
      const killer = (async () => {
        await sleep(25_000);
        log(
          `END the stdin of the child, and SIGKILL the daemon, pid ${context.daemon.pid}, 25 s after the start of the turn`,
        );
        first.connection.end();
        await context.daemon.kill();
      })();
      const during = await first.turn(waitPrompt(60), {
        label: "1 (the adapter and the daemon stop during the call)",
        timeoutMs: 240_000,
      });
      await killer;
      await first.connection.closed;
      log("STATE 1, the turn of the child that lost its adapter:", {
        status: during.status,
        error: during.error,
      });
      const openCallId = first.toolRequests.find((request) => request.name === "wait-seconds")?.toolCallId;

      await startAgain(context);
      const second = await open({ route: "T", thread, tools: CURSOR_TOOLS, agentId: first.agentId });
      const after = await second.turn(
        "Your earlier call of `wait-seconds` did not end in the normal way. First write what you know about its result. " +
          `Then call ${tool("wait-seconds")} with seconds 5. Reply with two lines: \`EARLIER: <the result or the error of the earlier call, or NONE>\` and \`WAITED: <the waited value of the new call>\`.`,
        { label: "2 (a new daemon, a new child that resumes the agent)" },
      );
      const records = await logRecords(context, thread, "the new daemon");
      const requests = second.toolRequests.map(
        (request) =>
          `${request.name} ${JSON.stringify(request.args)} ${request.toolCallId === openCallId ? "THE ID OF THE OPEN CALL" : "a new id"}`,
      );
      log("EACH `tool/call` REQUEST OF THE NEW CHILD:", requests);
      check(
        callsTo(after, "wait-seconds").some((call) => resultTextOf(call).includes('"waited":5')),
        "the new child that resumes the agent calls the Tools again",
      );
      return {
        turnOfTheFirstChild: { status: during.status, error: during.error },
        requestsOfTheNewChild: requests,
        records: records.map((record) => `${record.tool} ${JSON.stringify(record.input)} ${record.handling}`),
        reply: after.text.slice(-300),
      };
    },
    { needsOwnDaemon: true },
  );

export const routeTCases = {
  "c7-t-full-access": fullAccess,
  "c4-t": resume,
  "c10a-t": stopsDuringACall,
  "c10b-t": stopsBetweenTurns,
  "c10c-t": adapterStopsDuringACall,
};
