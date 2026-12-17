// PROTOTYPE, not for a pull request. Case C9: the time of a Tool call.
//   (a) `wait-seconds` with 10 on each route.
//   (b) Route M: the time limit of the SDK for a call to an MCP server.
//   (c) Route T: `ask-person` that the driver answers after 330 seconds.
import { CURSOR_TOOLS, resultTextOf, runCase, toolWords } from "./case-parts.mjs";
import { callNameOf, callsTo } from "./harness-process.mjs";
import { check, log, logRecords, sleep } from "./probe-kit.mjs";
import { wireCounts } from "./wire-proxy.mjs";

const waitPrompt = (route, seconds) =>
  `Call ${toolWords(route, "wait-seconds")} with seconds ${seconds}. Wait for its result. ` +
  "Reply with one line: `WAITED: <the waited value>`, or `FAILED: <the exact text of the error>`.";

/**
 * One call of `wait-seconds`.
 * `wire`: the recording proxy shows what the SDK sends at its time limit.
 * `progressEverySeconds`: the proxy answers with an event stream and sends `notifications/progress`.
 */
const wait = (name, route, seconds, { wire = false, progressEverySeconds, expectLimit = false } = {}) =>
  runCase(name, async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route, thread, tools: CURSOR_TOOLS, wire, progressEverySeconds });
    const turn = await harnessProcess.turn(waitPrompt(route, seconds), {
      label: `wait ${seconds} s`,
      timeoutMs: (seconds + 150) * 1000,
    });
    const calls = callsTo(turn, "wait-seconds");
    const first = calls[0];
    // The update `tool-call-started` can come after the request. The record has the true time.
    const records = await logRecords(context, thread);
    const passed = first?.result?.status === "success" && resultTextOf(first).includes(`"waited":${seconds}`);
    const facts = {
      route,
      seconds,
      passed,
      callsToTheTool: calls.length,
      firstCall: {
        startedAtSeconds: first?.startedAtMs.map((ms) => Math.round(ms / 100) / 10),
        endedAtSeconds:
          first?.completedAtMs === undefined ? undefined : Math.round(first.completedAtMs / 100) / 10,
        result: resultTextOf(first),
      },
      otherCallsOfTheAgent: turn.calls.filter((call) => !calls.includes(call)).map(callNameOf),
      recordsOfTheToolHost: records.map((record) => `${record.handling} ok=${record.ok} ${record.millis} ms`),
      reply: turn.text.slice(-300),
      turnCancelledByTheDriver: turn.cancelled,
      wire: harnessProcess.proxy ? wireCounts(harnessProcess.proxy.requests) : undefined,
    };
    log("THE TIME FACTS", facts);
    if (!passed) {
      // Does the Tool run to its end after the SDK ended the call? Wait for the time of the Tool.
      await sleep(Math.max(0, (seconds + 8) * 1000 - turn.ms));
      const later = await logRecords(context, thread, `${seconds} s after the start of the call`);
      facts.recordsAfterTheTimeOfTheTool = later.map(
        (record) => `${record.handling} ok=${record.ok} ${record.millis} ms`,
      );
    }
    if (expectLimit) {
      check(
        !passed && first?.result?.status === "error",
        `the SDK ended the call of ${seconds} s before its result`,
        facts.firstCall,
      );
    } else {
      check(passed, `the call of ${seconds} s passed, and the agent got the result`, facts.firstCall);
      check(turn.text.includes(`WAITED: ${seconds}`), "the agent reads the result");
      check(
        records[0]?.input?.seconds === seconds,
        "the Tool host got `seconds` as a JSON number",
        records[0]?.input,
      );
    }
    return facts;
  });

/** C9 (c): the question Tool on route T. The driver has the place of the person. */
const question = (waitSeconds) =>
  runCase("c9c-t", async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route: "T", thread, tools: CURSOR_TOOLS });
    let answeredAfterMs;
    const answerLater = async () => {
      // The question is in the state of the daemon when the Tool waits.
      let asked;
      for (let tries = 0; tries < 120 && !asked; tries++) {
        await sleep(1000);
        asked = (await context.control.state()).questions.find((item) => item.thread === thread);
      }
      if (!asked) return log("NO QUESTION reached the Tool host.");
      log(`THE QUESTION REACHED THE TOOL HOST: ${asked.id}. The driver answers after ${waitSeconds} s.`);
      const askedAt = Date.now();
      await sleep(waitSeconds * 1000);
      const answer = await context.control.answer(asked.id, "BLUE");
      answeredAfterMs = Date.now() - askedAt;
      log(`THE DRIVER ANSWERED THROUGH /control after ${answeredAfterMs} ms:`, answer);
    };
    const answering = answerLater();
    const turn = await harnessProcess.turn(
      `Call ${toolWords("T", "ask-person")} with the question \`Which colour?\`. Wait for the answer; it can take many minutes. ` +
        "Do not call another tool. Reply with one line: `ANSWER: <the answer of the person>`.",
      { label: "1", timeoutMs: (waitSeconds + 240) * 1000 },
    );
    await answering;
    const call = callsTo(turn, "ask-person")[0];
    const records = await logRecords(context, thread);
    const requests = harnessProcess.toolRequests.filter((request) => request.name === "ask-person");
    log(
      "EACH `tool-call-started` UPDATE of the call, in seconds after the start of the turn:",
      call?.startedAtMs.map((ms) => Math.round(ms / 1000)),
    );
    log("EACH `tool/call` REQUEST OF THE CHILD (the callback of the custom tool):", requests.length);
    check(turn.text.includes("BLUE"), "the answer of the person reached the agent", turn.text.slice(-200));
    check(
      records.length === 1 && records[0].millis >= waitSeconds * 1000,
      `the Tool host ran the Tool one time, and the call stayed open for more than ${waitSeconds} s`,
      records.map((record) => `${record.handling} ${record.millis} ms`),
    );
    check(requests.length === 1, "the callback of the custom tool ran one time");
    return {
      waitSeconds,
      answeredAfterMs,
      toolCallStartedUpdates: call?.startedAtMs.length,
      toolCallStartedAtSeconds: call?.startedAtMs.map((ms) => Math.round(ms / 1000)),
      callbackRuns: requests.length,
      otherCallsOfTheAgent: turn.calls.filter((item) => item !== call).map(callNameOf),
      updateTypes: turn.updateTypes,
    };
  });

export const timeCases = {
  "c9a-m": () => wait("c9a-m", "M", 10),
  "c9a-t": () => wait("c9a-t", "T", 10),
  "c9b-m-110": () => wait("c9b-m-110", "M", 110),
  // With no progress notice, the SDK ends a call after 120 seconds. The entry has no timeout key.
  "c9b-m-330": () => wait("c9b-m-330", "M", 330, { expectLimit: true }),
  // The wire facts of the time limit: what the SDK sends when it ends a call.
  "c9b-m-150-wire": () => wait("c9b-m-150-wire", "M", 150, { wire: true, expectLimit: true }),
  // A stand-in for a change to the endpoint: progress notices on an event stream.
  "c9b-m-330-progress": () => wait("c9b-m-330-progress", "M", 330, { progressEverySeconds: 30 }),
  "c9b-m-900-progress": () => wait("c9b-m-900-progress", "M", 900, { progressEverySeconds: 30 }),
  "c9b-t-330": () => wait("c9b-t-330", "T", 330),
  "c9c-t": () => question(Number(process.env.ANSWER_AFTER_SECONDS ?? 330)),
};
