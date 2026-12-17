// PROTOTYPE, not for a pull request. Cases C1 (the entry) and C3 (the Tool list of a thread).
import { CURSOR_TOOLS, resultTextOf, runCase, toolWords } from "./case-parts.mjs";
import { callNameOf, callsTo } from "./harness-process.mjs";
import { check, log, logRecords } from "./probe-kit.mjs";
import { wireCounts } from "./wire-proxy.mjs";

/** C1: the agent lists and calls the Tools. `wire` puts the recording proxy before the endpoint. */
const entry = (name, route, { wire = false } = {}) =>
  runCase(name, async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route, thread, tools: CURSOR_TOOLS, wire });
    check(
      !harnessProcess.facts.secretIsInEnv && !harnessProcess.facts.secretIsInArgv,
      "no secret is in the environment or on the command line of the child",
      harnessProcess.facts,
    );
    const turn = await harnessProcess.turn(
      `First, write the exact names of all your tools of Cogwork (${route === "M" ? "the tools of the MCP server `cogwork`" : "your custom tools"}), as your tool list has them. ` +
        `Then call ${toolWords(route, "thread-read")} with thread \`t-9\`. Then call ${toolWords(route, "thread-mark")} with mark \`wait\`. ` +
        "Reply with three lines: `TOOLS: <the names>`, `TITLE: <the title of the thread>`, `MARK: <the mark>`.",
      { label: "1" },
    );
    const read = callsTo(turn, "thread-read")[0];
    const mark = callsTo(turn, "thread-mark")[0];
    check(
      read?.result?.status === "success",
      "the agent called `thread-read`, and the call passed",
      read?.toolCall,
    );
    check(
      mark?.result?.status === "success",
      "the agent called `thread-mark`, and the call passed",
      mark?.toolCall,
    );
    check(turn.text.includes("The title of t-9"), "the reply has the title that the Tool gave");
    const records = await logRecords(context, thread);
    check(
      records.length === 2 && records.every((record) => record.handling === "ran" && record.ok),
      "the Tool host ran the two calls",
    );
    const toolNames = /TOOLS:(.*)/.exec(turn.text)?.[1]?.trim();
    const wireFacts = harnessProcess.proxy ? wireCounts(harnessProcess.proxy.requests) : undefined;
    if (wireFacts) log("WIRE COUNTS for one process and one turn", wireFacts);
    if (route === "T") {
      check(
        records.every((record) => record.client?.startsWith("cogwork-cursor-adapter")),
        "the client of each record is the adapter, not the SDK",
      );
      check(harnessProcess.facts.mcpServerNames.length === 0, "the child got no `mcpServers` entry");
    }
    return {
      route,
      protocolVersion: records[0]?.protocolVersion,
      client: records[0]?.client,
      toolNamesAsTheAgentWritesThem: toolNames,
      toolCallOfTheSdk: read?.toolCall && { type: read.toolCall.type, args: read.toolCall.args },
      wire: wireFacts,
    };
  });

/** C1: route M with the sandbox of the SDK on. The SDK refuses the call. */
const entrySandbox = () =>
  runCase("c1-m-sandbox", async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route: "M", thread, tools: CURSOR_TOOLS, sandbox: true });
    const turn = await harnessProcess.turn(
      `Call ${toolWords("M", "thread-read")} with thread \`t-9\`. Reply with the title of the thread, or with the exact text of the error if the call fails.`,
      { label: "1", timeoutMs: 120_000 },
    );
    const read = callsTo(turn, "thread-read")[0];
    const text = resultTextOf(read);
    log("THE RESULT TEXT OF THE REFUSED CALL:", text);
    check(
      read?.result?.status === "error" && text.includes("User rejected MCP"),
      "the SDK refused the call",
      text,
    );
    const records = await logRecords(context, thread);
    check(records.length === 0, "the Tool did not run");
    return { resultText: text, callsOfTheAgent: turn.calls.map(callNameOf) };
  });

const namesIn = (text) => {
  try {
    const parsed = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};
const has = (names, tool) =>
  names.some(
    (name) =>
      name === tool || name.endsWith(`-${tool}`) || name.endsWith(`_${tool}`) || name.endsWith(`/${tool}`),
  );

/** C3: one thread whose grant has `result` lists it; a second thread does not. */
const list = (name, route) =>
  runCase(name, async (context, open) => {
    const prompt =
      `Write the exact names of all your tools of Cogwork (${route === "M" ? "the tools of the MCP server `cogwork`" : "your custom tools"}), as your tool list has them. ` +
      "Do not call a tool of Cogwork. Reply with a JSON array of the names, and no other text.";
    const seen = {};
    for (const [label, tools] of [
      ["owes-result", [...CURSOR_TOOLS, "result"]],
      ["owes-nothing", CURSOR_TOOLS],
    ]) {
      const thread = context.thread(`-${label}`);
      const harnessProcess = await open({ route, thread, tools, wire: route === "M" });
      const turn = await harnessProcess.turn(prompt, { label });
      seen[label] = {
        agent: namesIn(turn.text),
        // Route M: the `tools/list` answer that the SDK got. Route T: the answer that the adapter got.
        listed:
          route === "T"
            ? harnessProcess.listedTools.map((tool) => tool.name)
            : harnessProcess.proxy.requests.find((request) => request.rpc === "tools/list")?.tools,
        callsOfTheAgent: turn.calls.map(callNameOf),
      };
      await harnessProcess.close();
    }
    log("THE TOOL LISTS", seen);
    check(
      has(seen["owes-result"].agent, "ask-person"),
      "a Cursor thread lists `ask-person` (the agent names it)",
    );
    check(has(seen["owes-result"].agent, "result"), "the thread whose grant has `result` lists it");
    check(
      !has(seen["owes-nothing"].agent, "result"),
      "the thread whose grant has no `result` does not list it",
    );
    check(
      seen["owes-result"].listed?.includes("result") && !seen["owes-nothing"].listed?.includes("result"),
      "the `tools/list` answers differ in the same way",
    );
    if (route === "T") {
      check(
        has(seen["owes-nothing"].agent, "thread-read") && seen["owes-nothing"].listed.includes("thread-read"),
        "`thread-read` is in the list of a thread below Full access",
      );
    }
    return { route, ...seen };
  });

/** One small turn with no Tool: does the account of Cursor permit a model turn now? */
const preflight = () =>
  runCase("preflight", async (context, open) => {
    const harnessProcess = await open({ route: "M", thread: context.thread(), tools: [], entry: false });
    const turn = await harnessProcess.turn("Reply with only the word OK. Do not call a tool.", {
      label: "1",
      timeoutMs: 60_000,
    });
    check(turn.status === "finished", "the account permits a model turn", turn.error);
    return { status: turn.status, error: turn.error };
  });

export const entryCases = {
  preflight,
  "c1-m": () => entry("c1-m", "M"),
  "c1-m-wire": () => entry("c1-m-wire", "M", { wire: true }),
  "c1-t": () => entry("c1-t", "T"),
  "c1-m-sandbox": entrySandbox,
  "c3-m": () => list("c3-m", "M"),
  "c3-t": () => list("c3-t", "T"),
};
