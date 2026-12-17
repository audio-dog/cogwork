// PROTOTYPE, not for a pull request. The cases of the call: C5 (wrong input), C6 (a Tool failure),
// C8 (the call id) and C11 (an image), and the case `concurrent` for the run of the three Harnesses.
import { mcpSession } from "../client/mcp-client.mjs";
import { agent, callsOf, logRecords, name, recordsOf, skipAgentPart, useTool, way } from "./case-parts.mjs";
import { firstResultOf, startClaude, textOfResult } from "./claude-process.mjs";
import { check, checks, fact, printLine } from "./probe-setup.mjs";

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};
const shownResult = ({ toolUseResult: _, ...part }) => part;
const passed = (result) => result !== undefined && result.is_error !== true;
const firstText = (content) =>
  typeof content === "string" ? content : content?.find((part) => part.type === "text")?.text;
/** The JSON of the text part of a result. The endpoint sends text only: no structured content. */
const textValue = (result) => parse(firstText(result?.content));

/** C5: wrong input. What comes back, and does the agent correct the call in the same turn? */
async function wrongInput(daemon) {
  // The host way runs each time: `soft_error_result` gives the result as Claude Code got it.
  const host = await startClaude({ label: "c5-host", daemon, thread: "c5-host-thread" });
  await host.waitConnected();
  const soft = { soft_error_result: true };
  const raw = await host.hostCall(name("thread-mark"), { mark: "later" }, soft);
  const plain = await host.hostCall(name("thread-mark"), { mark: "later" });
  const excess = await host.hostCall(name("thread-mark"), { mark: "wait", extra: 1 }, soft);
  const missing = await host.hostCall(name("thread-mark"), {}, soft);
  const hostRecords = logRecords(await recordsOf(daemon, "c5-host-thread"));
  check(
    "Claude Code sent each wrong call: it does not check the input against the JSON Schema (host call)",
    hostRecords.length === 4 && hostRecords.every((record) => record.handling === "wrong-input"),
    hostRecords.map((record) => record.handling),
  );
  const result = raw.response;
  check(
    "the result of the wrong call has isError, and it is text only: the JSON of the Tool failure",
    result?.isError === true &&
      result.structuredContent === undefined &&
      textValue(result)?.reason === "wrong-input",
    result,
  );
  check(
    "with no soft_error_result, the host call fails with the text of the result",
    !plain.ok && plain.error === result?.content?.[0]?.text,
    plain.error,
  );
  check(
    "an excess property gives an issue with the path of the property",
    textValue(excess.response)?.issues?.some((issue) => issue.path[0] === "extra"),
    textValue(excess.response),
  );
  fact("a call with no mark: the issues", textValue(missing.response)?.issues);
  const marks = (await daemon.control.state()).marks;
  check("no wrong call set a mark", marks["c5-host-thread"] === undefined, marks);
  await host.close();

  if (!agent.ready) {
    skipAgentPart(
      "what the agent receives for wrong input, and the corrected call in the same turn, did not run",
    );
    return;
  }
  const claude = await startClaude({ label: "c5-agent", daemon, thread: "c5-agent-thread" });
  const tool = name("thread-mark");
  const one = await claude.turn(
    `Set the mark that says "this thread waits for background work", with the tool ${tool}. Send the mark "later" in your first call, also if you think that it is wrong. If the call fails, read the failure, correct the call, and call the tool one more time in this turn. Then reply with exactly: DONE.`,
  );
  fact("the mark `later`: each tool call of the turn", one.toolUses);
  fact("the mark `later`: each tool result that the agent got", one.toolResults.map(shownResult));
  const [wrong, corrected, ...more] = callsOf(one, tool);
  check(
    "the agent got a result with is_error and the reason wrong-input",
    wrong?.result?.is_error === true && /wrong-input/.test(textOfResult(wrong.result)),
    wrong?.result && shownResult(wrong.result),
  );
  check(
    "the agent corrected the call in the same turn: two calls, and the second call ran",
    more.length === 0 && passed(corrected?.result) && corrected.use.input.mark === "wait",
    one.toolUses,
  );
  const two = await claude.turn(
    `Call the tool ${tool} with the mark "none" and with one more property "extra" that has the value 1. Use this exact input. If the call fails, read the failure, correct the call, and call the tool one more time in this turn. Then reply with exactly: DONE.`,
  );
  fact("an excess property: each tool call of the turn", two.toolUses);
  fact("an excess property: each tool result that the agent got", two.toolResults.map(shownResult));
  const [excessCall, cleanCall] = callsOf(two, tool);
  check(
    "the agent removed the excess property in the same turn, and the second call ran",
    /extra/.test(textOfResult(excessCall?.result)) &&
      passed(cleanCall?.result) &&
      cleanCall.use.input.extra === undefined,
    two.toolUses,
  );
  const records = logRecords(await recordsOf(daemon, "c5-agent-thread"));
  check(
    "the wrong call of the agent reached the Tool host (Claude Code did not stop it)",
    records[0]?.handling === "wrong-input" && records[0].input?.mark === "later",
    records.map((record) => [record.handling, record.input]),
  );
  fact(
    "the handling of each call of the agent",
    records.map((record) => [record.handling, record.input]),
  );

  // A number input. With `Schema.Number` the JSON Schema of `seconds` had a string form, and the
  // agent sent a string (`out/C5-number-as-string.log`). With `Schema.Finite` it is a number only.
  const loaded = await startClaude({
    label: "c5-always-load",
    daemon,
    thread: "c5-always-load-thread",
    entry: { alwaysLoad: true },
  });
  const after = "Do not call it a second time. Then reply with exactly: DONE.";
  await Promise.all([claude, loaded].map((item) => useTool(item, "wait-seconds", { seconds: 1 }, { after })));
  const sent = (await daemon.control.records())
    .filter((record) => record.tool === "wait-seconds")
    .map((record) => ({ thread: record.thread, input: record.input, handling: record.handling }));
  check(
    "an agent call of wait-seconds gets to the Tool host with the number as a JSON number, with tool search and with alwaysLoad, and the Tool runs",
    sent.length === 2 &&
      sent.every((item) => typeof item.input?.seconds === "number" && item.handling === "ran"),
    sent,
  );
  await Promise.all([claude.close(), loaded.close()]);
}

/** C6: a Tool failure with a reason and a retry time. */
async function failure(daemon) {
  const host = await startClaude({ label: "c6-host", daemon, thread: "c6-host-thread" });
  await host.waitConnected();
  const raw = await host.hostCall(name("fail-with-retry"), {}, { soft_error_result: true });
  const plain = await host.hostCall(name("fail-with-retry"), {});
  const result = raw.response;
  check(
    "the failure has isError, and it is text only: the JSON with the reason and the retry time",
    result?.isError === true &&
      result.structuredContent === undefined &&
      textValue(result)?.reason === "rate-limited" &&
      textValue(result)?.retryAfterSeconds === 120,
    result,
  );
  check(
    "with no soft_error_result, the host call fails with the text of the failure",
    !plain.ok && plain.error === result?.content?.[0]?.text,
    plain.error,
  );
  logRecords(await recordsOf(daemon, "c6-host-thread"));
  await host.close();

  if (!agent.ready) {
    skipAgentPart(
      "what the agent receives for a Tool failure, and if it reads the reason and the retry time, did not run",
    );
    return;
  }
  const claude = await startClaude({ label: "c6-agent", daemon, thread: "c6-agent-thread" });
  const turn = await claude.turn(
    `Call the tool ${name("fail-with-retry")} one time, with no input. Do not call it a second time. Then reply with one line: REASON=<the reason that the result gives> RETRY=<the retry time in seconds that the result gives>.`,
  );
  const toolResult = firstResultOf(turn, name("fail-with-retry"));
  fact("the tool result that the agent got", toolResult && shownResult(toolResult));
  fact("the `tool_use_result` of the SDK frame", toolResult?.toolUseResult);
  check(
    "the agent got a result with is_error, the reason and the retry time",
    toolResult?.is_error === true &&
      /rate-limited/.test(textOfResult(toolResult)) &&
      /120/.test(textOfResult(toolResult)),
  );
  check(
    "the agent states the reason and the retry time",
    /rate-limited/.test(turn.text) && /120/.test(turn.text),
    turn.text,
  );
  const records = logRecords(await recordsOf(daemon, "c6-agent-thread"));
  check("the agent called the Tool one time", records.length === 1, records.length);
  await claude.close();
}

/** C8: the `_meta` of a call. A second call with the same call id gets the first result. */
async function callId(daemon) {
  const claude = await startClaude({ label: "c8", daemon, thread: "c8-thread" });
  await claude.waitConnected();
  // A host call has a call id only with `check_permissions`.
  const host = { check_permissions: true };
  const first = await useTool(claude, "thread-start", { prompt: "one" }, { host });
  const [record] = logRecords(await recordsOf(daemon, "c8-thread"));
  check(`${way()} called thread-start`, first.ok && typeof first.value?.started === "string", first.text);
  fact("the `_meta` of the tools/call request", record?.meta);
  for (const [key, value] of Object.entries(record?.meta ?? {})) fact(`a key of _meta: ${key}`, value);
  check(
    "the `_meta` has claudecode/toolUseId, and the Tool host reads it as the call id",
    typeof record?.callId === "string",
    record?.callId,
  );
  if (agent.ready) {
    check(
      "the call id is the id of the tool_use part of the model",
      record?.callId === callsOf(first.turn, name("thread-start"))[0]?.use.id,
      { callId: record?.callId, toolUses: first.turn.toolUses.map((use) => [use.name, use.id]) },
    );
  } else {
    const plain = await claude.hostCall(name("thread-read"), { thread: "t-8" });
    const [, plainRecord] = await recordsOf(daemon, "c8-thread");
    fact("a host call with no check_permissions: the `_meta`", plainRecord?.meta);
    check("the plain host call ran", plain.ok);
    skipAgentPart(
      "the `_meta` of a call of the model was not captured; the id here is the id of a host call",
    );
  }

  // The same token and the same `_meta`, from the scripted client: a second session of the thread.
  const before = (await daemon.control.state()).started;
  const repeat = await claude.withToken(async (token) => {
    const session = mcpSession({ url: `${daemon.origin}/mcp`, token, name: "scripted-repeat" });
    await session.open();
    return session.call("thread-start", { prompt: "one" }, record?.meta);
  });
  const after = (await daemon.control.state()).started;
  const records = logRecords(await recordsOf(daemon, "c8-thread"));
  check(
    "the second call with the same `_meta` got the first result",
    textValue(repeat.message?.result)?.started === first.value?.started,
    repeat.message?.result,
  );
  check("`state.started` did not grow", after.length === before.length, { before, after });
  check(
    "the Tool host recorded the second call with the handling `repeated`",
    records.at(-1)?.handling === "repeated" && records.at(-1)?.client?.startsWith("scripted-repeat"),
    records.map((item) => [item.tool, item.handling, item.client]),
  );

  // A new call of Claude Code has a new call id, and it starts one more thing.
  const second = await useTool(claude, "thread-start", { prompt: "two" }, { host });
  const last = (await recordsOf(daemon, "c8-thread")).at(-1);
  check(
    "a new call has a new call id and starts one more thing",
    second.ok && last?.callId !== record?.callId && second.value?.started !== first.value?.started,
    { first: record?.callId, second: last?.callId, started: (await daemon.control.state()).started },
  );
  await claude.close();
}

/** C11: an image in the result of a Tool call. */
async function image(daemon) {
  const claude = await startClaude({ label: "c11", daemon, thread: "c11-thread" });
  await claude.waitConnected();
  const got = await useTool(
    claude,
    "thread-attachment",
    { attachment: "a-1" },
    {
      after:
        "The result can have an image. Reply with the two colours of the image, the left half first. If you got no image, reply with exactly: NO IMAGE.",
    },
  );
  const parts = agent.ready ? got.toolResult?.content : got.response?.content;
  const kinds = Array.isArray(parts)
    ? parts.map((part) => (part.type === "image" ? `image ${part.source?.media_type}` : part.type))
    : typeof parts;
  check(
    `the result that ${way()} got has an image part`,
    Array.isArray(parts) && parts.some((part) => part.type === "image"),
    kinds,
  );
  check("the result has the JSON of the Tool as text", /"attachment":"a-1"/.test(got.text), got.text);
  if (agent.ready) {
    check("the agent names the two colours", /blue/i.test(got.said) && /yellow/i.test(got.said), got.said);
  } else {
    skipAgentPart(
      "the agent did not name the colours; the host call shows the image part that Claude Code makes for the model",
    );
  }
  logRecords(await recordsOf(daemon, "c11-thread"));
  await claude.close();
}

/** `concurrent`: one process and one turn against a daemon that the other Harnesses use also. */
async function concurrent(daemon) {
  const thread = "concurrent-claude";
  const claude = await startClaude({ label: "concurrent-claude", daemon, thread });
  await claude.waitConnected();
  let read;
  let wait;
  let mark;
  let said;
  if (agent.ready) {
    const turn = await claude.turn(
      `Call these three tools in this sequence, one at a time: 1. ${name("thread-read")} with thread "shared-1". 2. ${name("wait-seconds")} with seconds 10. 3. ${name("thread-mark")} with mark "wait". Then reply with exactly: DONE.`,
    );
    const valueOf = (tool) => parse(textOfResult(firstResultOf(turn, name(tool))));
    [read, wait, mark, said] = [
      valueOf("thread-read"),
      valueOf("wait-seconds"),
      valueOf("thread-mark"),
      turn.text,
    ];
  } else {
    read = (await useTool(claude, "thread-read", { thread: "shared-1" })).value;
    wait = (await useTool(claude, "wait-seconds", { seconds: 10 })).value;
    mark = (await useTool(claude, "thread-mark", { mark: "wait" })).value;
    skipAgentPart("the three calls are host calls, not one turn of the agent");
  }
  const records = logRecords(await recordsOf(daemon, thread));
  check(
    "thread-read names the thread of this token",
    read?.calledBy === `${thread} (claude)` && read?.thread === "shared-1",
    read,
  );
  check(
    "wait-seconds waited 10 seconds",
    wait?.waited === 10 && records.some((item) => item.tool === "wait-seconds" && item.millis >= 9500),
    wait,
  );
  check("thread-mark set the mark of this thread", mark?.thread === thread && mark?.mark === "wait", mark);
  check(
    "the Tool host recorded three calls of this thread that ran",
    records.length === 3 && records.every((item) => item.handling === "ran" && item.ok),
  );
  await claude.close();
  const line = `CONCURRENT-RESULT ${JSON.stringify({
    harness: "claude",
    via: agent.ready ? "agent (one turn)" : "host calls (mcp_call, no model turn)",
    agentBlockedBy: agent.blockedBy,
    ok: checks.every((item) => item.pass),
    thread,
    read,
    wait,
    mark,
    said,
    protocolVersion: records[0]?.protocolVersion,
    client: records[0]?.client,
    calls: records.map((item) => ({
      tool: item.tool,
      handling: item.handling,
      ok: item.ok,
      millis: item.millis,
      callId: item.callId,
    })),
  })}`;
  printLine(line);
}

export const callCases = { C5: wrongInput, C6: failure, C8: callId, C11: image, concurrent };
