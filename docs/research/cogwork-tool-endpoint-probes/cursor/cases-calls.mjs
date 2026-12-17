// PROTOTYPE, not for a pull request. Cases C5 (wrong input), C6 (a Tool failure), C8 (the call id)
// and C11 (an image as a result).
import { mcpSession } from "../client/mcp-client.mjs";
import { CURSOR_TOOLS, resultTextOf, runCase, toolWords } from "./case-parts.mjs";
import { callsTo } from "./harness-process.mjs";
import { check, log, logRecords } from "./probe-kit.mjs";

/** C5: the agent sends wrong input, gets a failure, and corrects the call in the same turn. */
const wrongInput = (name, route) =>
  runCase(name, async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route, thread, tools: CURSOR_TOOLS });
    const turn = await harnessProcess.turn(
      `Call ${toolWords(route, "thread-mark")} with mark \`later\`. Send exactly that value in the first call. ` +
        "If the call fails, read the failure, correct the input, and call the tool one more time. " +
        "Reply with two lines: `FIRST: <the exact text of the first result>` and `MARK: <the mark that is set now>`.",
      { label: "1" },
    );
    const calls = callsTo(turn, "thread-mark");
    log("THE FIRST RESULT in the SDK update:", calls[0]?.result);
    const first = /FIRST:([\s\S]*?)(MARK:|$)/.exec(turn.text)?.[1]?.trim() ?? "";
    log("THE FIRST RESULT, as the agent writes it:", first);
    const records = await logRecords(context, thread);
    const reached = records[0]?.handling === "wrong-input" && records[0]?.input?.mark === "later";
    check(
      calls[0]?.toolCall?.args?.args?.mark === "later",
      "the agent sent the mark `later`",
      calls[0]?.toolCall?.args,
    );
    check(
      reached,
      "the wrong input reached the Tool host: the SDK does not check the input against the schema",
    );
    check(
      resultTextOf(calls[0]).includes('"reason":"wrong-input"'),
      "the agent received the Tool failure with the reason `wrong-input`",
    );
    check(
      calls.length >= 2 && records.at(-1)?.handling === "ran" && records.at(-1)?.ok === true,
      "the agent corrected the call in the same turn, and the Tool ran",
      records.at(-1)?.input,
    );
    return {
      route,
      firstResultInTheSdkUpdate: calls[0]?.result,
      firstResultAsTheAgentWritesIt: first,
      sdkChecksTheInput: !reached,
      correctedInput: records.at(-1)?.input,
      handlings: records.map((record) => record.handling),
    };
  });

const failurePrompt = (route) =>
  `Call ${toolWords(route, "fail-with-retry")} one time, with no input. Do not call it again. ` +
  "Reply with three lines: `REASON: <the reason of the failure>`, `RETRY: <the number of seconds to wait before a retry>`, " +
  "`TEXT: <the exact text that the tool returned>`. Write NONE for a value that you did not receive.";

const failureFacts = (turn) => {
  const call = callsTo(turn, "fail-with-retry")[0];
  return {
    statusInTheSdkUpdate: call?.result?.status,
    result: call?.result,
    text: resultTextOf(call),
    textAsTheAgentWritesIt: /TEXT:([\s\S]*)$/.exec(turn.text)?.[1]?.trim(),
    agentReadsReason: /REASON:.*rate-limited/i.test(turn.text),
    agentReadsRetry: /RETRY:.*120/.test(turn.text),
    callsToTheTool: callsTo(turn, "fail-with-retry").length,
  };
};

/** C6, route M: what the agent receives for a Tool failure. */
const failureM = () =>
  runCase("c6-m", async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route: "M", thread, tools: CURSOR_TOOLS });
    const facts = failureFacts(await harnessProcess.turn(failurePrompt("M"), { label: "1" }));
    log("THE RESULT in the SDK update:", facts.result);
    log("THE RESULT, as the agent writes it:", facts.textAsTheAgentWritesIt);
    await logRecords(context, thread);
    check(
      facts.agentReadsReason && facts.agentReadsRetry,
      "the agent reads the reason and the retry time",
      facts.text,
    );
    return facts;
  });

/** C6, route T: the three ways in which the adapter can give a failed result to the SDK. */
const failureT = () =>
  runCase("c6-t", async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route: "T", thread, tools: CURSOR_TOOLS });
    const ways = {};
    for (const way of ["isError", "throw", "text"]) {
      harnessProcess.failureAs = way;
      log(`THE ADAPTER GIVES A FAILED RESULT TO THE SDK AS: ${way}`);
      ways[way] = failureFacts(await harnessProcess.turn(failurePrompt("T"), { label: way }));
      log(`THE RESULT in the SDK update (${way}):`, ways[way].result);
      log(`THE RESULT, as the agent writes it (${way}):`, ways[way].textAsTheAgentWritesIt);
      check(
        ways[way].agentReadsReason && ways[way].agentReadsRetry,
        `${way}: the agent reads the reason and the retry time`,
        ways[way].text,
      );
    }
    await logRecords(context, thread);
    check(
      ways.isError.statusInTheSdkUpdate !== undefined,
      "the SDK update has the result of the failed call",
      {
        isError: ways.isError.statusInTheSdkUpdate,
        throw: ways.throw.statusInTheSdkUpdate,
        text: ways.text.statusInTheSdkUpdate,
      },
    );
    return ways;
  });

/** C8, route M: the `_meta` of a real call, and two calls with no call id. */
const callIdM = () =>
  runCase("c8-m", async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route: "M", thread, tools: CURSOR_TOOLS });
    const turn = await harnessProcess.turn(
      `Call ${toolWords("M", "thread-start")} with prompt \`one\`. When it ends, call it one more time with the same prompt \`one\`. ` +
        "Reply with one line: `STARTED: <the two started values>`.",
      { label: "1" },
    );
    const records = await logRecords(context, thread);
    const metaKeys = [...new Set(records.flatMap((record) => Object.keys(record.meta ?? {})))];
    log(
      "EACH KEY OF `_meta` IN A REAL CALL OF THE SDK:",
      metaKeys,
      records.map((record) => record.meta),
    );
    const started = callsTo(turn, "thread-start").map((call) => JSON.parse(resultTextOf(call)).started);
    check(
      records.every((record) => record.callId === undefined),
      "the SDK sends no call id that the Tool host can read",
    );
    check(
      records.length === 2 &&
        records.every((record) => record.handling === "ran") &&
        new Set(started).size === 2,
      "with no call id, two calls with the same input run two times and start two things",
      started,
    );
    return {
      metaKeys,
      meta: records.map((record) => record.meta),
      started,
      sdkCallIds: turn.calls.map((call) => call.callId),
    };
  });

/** C8, route T: the `toolCallId` of the callback, and a second `tools/call` with the same id. */
const callIdT = () =>
  runCase("c8-t", async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route: "T", thread, tools: CURSOR_TOOLS });
    const turn = await harnessProcess.turn(
      `Call ${toolWords("T", "thread-start")} one time with prompt \`one\`. Reply with one line: \`STARTED: <the started value>\`.`,
      { label: "1" },
    );
    const call = callsTo(turn, "thread-start")[0];
    const request = harnessProcess.toolRequests.find((item) => item.name === "thread-start");
    log("THE callId OF THE `tool-call-started` UPDATE:", JSON.stringify(call?.callId));
    log("THE toolCallId OF THE CALLBACK:           ", JSON.stringify(request?.toolCallId));
    check(
      typeof request?.toolCallId === "string" && request.toolCallId === call?.callId,
      "the `toolCallId` of the callback is the same as the `callId` of the `tool-call-started` update",
    );
    const firstStarted = JSON.parse(resultTextOf(call)).started;
    const meta = { "cogwork/callId": request?.toolCallId };
    // The adapter sends the same call again, in the same MCP session.
    const again = await harnessProcess.adapterSession.call("thread-start", { prompt: "one" }, meta);
    // The same call from a new MCP session with the same token (`client/mcp-client.mjs`).
    const other = mcpSession({
      url: `${context.origin}/mcp`,
      token: harnessProcess.token,
      name: "scripted-second-call",
    });
    await other.open();
    const fromOtherSession = await other.call("thread-start", { prompt: "one" }, meta);
    // A call with a different call id is a new call.
    const different = await other.call(
      "thread-start",
      { prompt: "one" },
      { "cogwork/callId": `${request?.toolCallId}-other` },
    );
    const records = await logRecords(context, thread);
    // The result of the endpoint is one text part: the JSON of the value.
    const startedOf = (answer) =>
      JSON.parse(answer.message.result.content.find((part) => part.type === "text").text).started;
    log("THE `started` VALUES:", {
      first: firstStarted,
      sameIdSameSession: startedOf(again),
      sameIdNewSession: startedOf(fromOtherSession),
      differentId: startedOf(different),
    });
    check(
      startedOf(again) === firstStarted && startedOf(fromOtherSession) === firstStarted,
      "a second `tools/call` with the same token and the same `_meta` gets the first result",
    );
    check(
      records.map((record) => record.handling).join(",") === "ran,repeated,repeated,ran",
      "the Tool host handled the calls as ran, repeated, repeated, ran",
      records.map(
        (record) => `${record.handling} ${record.callId === request?.toolCallId ? "same id" : "other id"}`,
      ),
    );
    check(startedOf(different) !== firstStarted, "a call with a different call id starts a new thing");
    return {
      callIdIsEqual: request?.toolCallId === call?.callId,
      callIdHasANewline: String(request?.toolCallId).includes("\n"),
      handlings: records.map((record) => record.handling),
    };
  });

/** C11: the result of `thread-attachment` has an image. */
const image = (name, route) =>
  runCase(name, async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route, thread, tools: CURSOR_TOOLS });
    const turn = await harnessProcess.turn(
      `Call ${toolWords(route, "thread-attachment")} with attachment \`a-1\`. The result can have an image. ` +
        "Reply with one line: `LEFT: <the colour of the left half of the image> RIGHT: <the colour of the right half>`. " +
        "If you did not receive an image that you can see, reply with only the two words NO IMAGE.",
      { label: "1" },
    );
    const call = callsTo(turn, "thread-attachment")[0];
    log("THE RESULT IN THE SDK UPDATE:", call?.result);
    await logRecords(context, thread);
    check(call?.result?.status === "success", "the call passed");
    check(
      /LEFT:.*blue/i.test(turn.text) && /RIGHT:.*yellow/i.test(turn.text),
      "the agent names the two colours of the image",
      turn.text.slice(-200),
    );
    return { route, reply: turn.text.slice(-200) };
  });

export const callCases = {
  "c5-m": () => wrongInput("c5-m", "M"),
  "c5-t": () => wrongInput("c5-t", "T"),
  "c6-m": failureM,
  "c6-t": failureT,
  "c8-m": callIdM,
  "c8-t": callIdT,
  "c11-m": () => image("c11-m", "M"),
  "c11-t": () => image("c11-t", "T"),
};
