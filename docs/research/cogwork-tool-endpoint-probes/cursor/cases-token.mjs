// PROTOTYPE, not for a pull request. Cases C2 (the token) and C4 (the address, and a new child
// that resumes the SDK agent).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { askForTheErrorText, CURSOR_TOOLS, resultTextOf, runCase, toolWords } from "./case-parts.mjs";
import { callNameOf, callsTo } from "./harness-process.mjs";
import { check, log, logRecords } from "./probe-kit.mjs";
import { wireCounts } from "./wire-proxy.mjs";

/** C2: `calledBy` names the thread of the token. Then the token is revoked while the process lives. */
const token = (name, route) =>
  runCase(name, async (context, open) => {
    const thread = context.thread();
    const harnessProcess = await open({ route, thread, tools: CURSOR_TOOLS, wire: route === "M" });
    const first = await harnessProcess.turn(
      `Call ${toolWords(route, "thread-read")} with thread \`t-9\`. Reply with one line: \`CALLED BY: <the value of calledBy>\`.`,
      { label: "1" },
    );
    const read = callsTo(first, "thread-read")[0];
    check(
      resultTextOf(read).includes(`"calledBy":"${thread} (cursor)"`) && first.text.includes(thread),
      "`calledBy` names the thread of the token, and the agent reads it",
      resultTextOf(read),
    );
    if (route === "T") {
      check(
        harnessProcess.facts.mcpServerNames.length === 0 && !harnessProcess.facts.secretIsInEnv,
        "the child got no `mcpServers` entry, so the token is not in the child",
      );
    }
    const before = await logRecords(context, thread, "before the revoke");

    await context.control.revoke(harnessProcess.token);
    log("THE TOKEN IS REVOKED. The Harness process lives.");
    // The prompt does not say what to do after a failure: the case reports what the agent does.
    const second = await harnessProcess.turn(
      `Call ${toolWords(route, "thread-read")} with thread \`t-10\`. Reply with one line: \`TITLE: <the title of the thread>\`.`,
      { label: "2 (after the revoke)", timeoutMs: 180_000 },
    );
    const errorText = await askForTheErrorText(harnessProcess, "thread-read", "3 (the text of the failure)");
    const after = await logRecords(context, thread, "after the revoke");
    check(after.length === before.length, "the Tool did not run after the revoke");
    const refused = callsTo(second, "thread-read");
    log("THE RESULT OF EACH CALL after the revoke, in the SDK update:", refused.map(resultTextOf));
    log("THE TEXT OF THE FAILURE, as the agent writes it:", errorText);
    const otherCalls = second.calls.filter((call) => !refused.includes(call)).map(callNameOf);
    log("THE OTHER TOOL CALLS OF THE AGENT after the revoke:", otherCalls);
    const wire = harnessProcess.proxy ? wireCounts(harnessProcess.proxy.requests) : undefined;
    if (wire) {
      log("WIRE COUNTS", wire);
      check(wire.status401 > 0, "the endpoint answered the SDK with the HTTP status 401");
    }
    check(!second.text.includes("The title of t-10"), "the agent did not get the title");
    return {
      route,
      resultsInTheSdkUpdates: refused.map(resultTextOf),
      errorTextAsTheAgentWritesIt: errorText,
      callsToTheToolAfterTheRevoke: refused.length,
      otherCallsOfTheAgent: otherCalls,
      replyOfTheAgent: second.text.slice(-600),
      turnCancelledByTheDriver: second.cancelled,
      wire,
    };
  });

/** Each file below a folder, with its text. */
function filesBelow(folder) {
  const found = [];
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) found.push(...filesBelow(path));
    else found.push({ path, text: readFileSync(path, "utf8") });
  }
  return found;
}

/** C4: two turns in one process, then a new child that resumes the agent with a new token. */
const address = () =>
  runCase("c4-m", async (context, open) => {
    const thread = context.thread();
    const first = await open({ route: "M", thread, tools: CURSOR_TOOLS });
    const one = await first.turn(
      `Call ${toolWords("M", "thread-read")} with thread \`t-1\`. Reply with one line: \`TITLE: <the title>\`.`,
      { label: "1 (child 1)" },
    );
    const two = await first.turn(
      `Call ${toolWords("M", "thread-mark")} with mark \`wait\`. Reply with one line: \`MARK: <the mark>\`.`,
      { label: "2 (child 1)" },
    );
    check(
      callsTo(one, "thread-read")[0]?.result?.status === "success" &&
        callsTo(two, "thread-mark")[0]?.result?.status === "success",
      "the Tools work in two turns of one process",
    );
    const { agentId } = first;
    await first.close();

    // What the store of the SDK keeps about the entry.
    const files = filesBelow(context.state);
    const address = new URL(context.origin).host;
    const withAddress = files.filter((file) => file.text.includes(address)).map((file) => file.path);
    const withToken = files.filter((file) => file.text.includes(first.token)).length;
    const mentions = files.flatMap((file) =>
      [...file.text.matchAll(/.{0,60}mcpServers.{0,60}/g)].map((match) => match[0]),
    );
    log(
      `THE STORE OF THE SDK: ${files.length} files`,
      files.map((file) => file.path.slice(context.state.length)),
    );
    log("THE STORE OF THE SDK: each text near `mcpServers`:", [...new Set(mentions)].slice(0, 6));
    check(withAddress.length === 0, "no file of the store has the address of the endpoint", withAddress);
    check(withToken === 0, "no file of the store has the token");

    const second = await open({ route: "M", thread, tools: CURSOR_TOOLS, agentId });
    check(second.facts && second.agentId === agentId, "a new child resumed the same SDK agent", { agentId });
    const three = await second.turn(
      `Call ${toolWords("M", "thread-read")} with thread \`t-3\`. Reply with two lines: \`TITLE: <the title>\` and \`FIRST: <the id of the thread that you read in your first turn>\`.`,
      { label: "3 (child 2, resumed, a new token, the same address)" },
    );
    check(
      callsTo(three, "thread-read")[0]?.result?.status === "success" && three.text.includes("t-1"),
      "the Tools work in the new child, and the agent knows its first turn",
    );
    await second.close();

    // The adapter does not give the entry again.
    const third = await open({ route: "M", thread, tools: CURSOR_TOOLS, agentId, entry: false });
    const four = await third.turn(
      `Call ${toolWords("M", "thread-read")} with thread \`t-4\`. If you do not have that tool now, reply with only the two words NO TOOL.`,
      { label: "4 (child 3, resumed, with no entry)", timeoutMs: 120_000 },
    );
    const records = await logRecords(context, thread);
    check(
      !records.some((record) => record.input?.thread === "t-4"),
      "with no entry in the new child, the Tool does not run: the adapter must give the entry again",
      four.text.slice(-200),
    );
    check(
      new Set(records.map((record) => record.process)).size === 2,
      "the records name the two Harness processes of the thread",
      records.map((record) => `${record.process} ${record.tool}`),
    );
    return {
      agentId,
      withNoEntry: { reply: four.text.slice(-200), callsOfTheAgent: four.calls.map(callNameOf) },
    };
  });

export const tokenCases = {
  "c2-m": () => token("c2-m", "M"),
  "c2-t": () => token("c2-t", "T"),
  "c4-m": address,
};
