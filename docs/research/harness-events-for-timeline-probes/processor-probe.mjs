// Throwaway probe for "Research: the Harness events that the timeline needs".
// Question: which chunks of a Harness adapter does `StreamProcessor` of `@tanstack/ai` fold into
// a message, with no code of Cogwork?
//
//   node processor-probe.mjs
//
// It uses the installed, patched `@tanstack/ai` 1.12.0 of the Cogwork checkout. No model call.
const E = "/Users/taylorsteele/sites/cogwork/packages/engine/node_modules/@tanstack";
const ai = await import(`${E}/ai/dist/esm/index.js`);

const custom = [];
const processor = new ai.StreamProcessor({
  events: { onCustomEvent: (name, value) => custom.push({ name, value }) },
});
const send = (chunk) => processor.processChunk({ timestamp: 1, ...chunk });
const snapshot = () => JSON.parse(JSON.stringify(processor.getMessages()));
const partTypes = () => snapshot().map((m) => `${m.role}[${m.parts.map((p) => p.type).join(",")}]`);

send({ type: "RUN_STARTED", runId: "run-1", threadId: "t" });

// 1. Reasoning, then text, then a tool call with a result: the standard chunks.
send({ type: "REASONING_START", messageId: "r1" });
send({ type: "REASONING_MESSAGE_START", messageId: "r1", role: "reasoning" });
send({ type: "REASONING_MESSAGE_CONTENT", messageId: "r1", delta: "Think." });
send({ type: "REASONING_MESSAGE_END", messageId: "r1" });
send({ type: "REASONING_END", messageId: "r1" });
send({ type: "TEXT_MESSAGE_START", messageId: "m1", role: "assistant" });
send({ type: "TEXT_MESSAGE_CONTENT", messageId: "m1", delta: "I start a Subagent." });
send({ type: "TEXT_MESSAGE_END", messageId: "m1" });
send({ type: "TOOL_CALL_START", toolCallId: "call-agent", toolCallName: "Agent", parentMessageId: "m1" });
send({ type: "TOOL_CALL_ARGS", toolCallId: "call-agent", delta: '{"description":"find the bug"}' });
send({ type: "TOOL_CALL_END", toolCallId: "call-agent" });
console.log("1. after the standard chunks:", partTypes());

// 2. A CUSTOM chunk of an adapter: does it change a message?
const before = JSON.stringify(snapshot());
send({ type: "CUSTOM", name: "cogwork.command.output", value: { toolCallId: "call-agent", delta: "x" } });
console.log("2. a CUSTOM chunk changes the messages:", JSON.stringify(snapshot()) !== before);
console.log(
  "   onCustomEvent got:",
  custom.map((c) => c.name),
);

// 3. A Subagent with the standard chunks: SUBAGENT_STARTED, child chunks with subagentRunId,
//    SUBAGENT_FINISHED.
send({
  type: "SUBAGENT_STARTED",
  subagentRunId: "sub-1",
  name: "Explore",
  description: "find the bug",
  parentToolCallId: "call-agent",
});
send({ type: "TEXT_MESSAGE_START", messageId: "c1", role: "assistant", subagentRunId: "sub-1" });
send({ type: "TEXT_MESSAGE_CONTENT", messageId: "c1", delta: "Child text.", subagentRunId: "sub-1" });
send({ type: "TEXT_MESSAGE_END", messageId: "c1", subagentRunId: "sub-1" });
send({ type: "TOOL_CALL_START", toolCallId: "child-call", toolCallName: "Read", subagentRunId: "sub-1" });
send({
  type: "TOOL_CALL_ARGS",
  toolCallId: "child-call",
  delta: '{"file_path":"a.ts"}',
  subagentRunId: "sub-1",
});
send({ type: "TOOL_CALL_END", toolCallId: "child-call", subagentRunId: "sub-1" });
send({
  type: "TOOL_CALL_RESULT",
  toolCallId: "child-call",
  messageId: "c2",
  content: "file text",
  subagentRunId: "sub-1",
});
const running = snapshot()
  .flatMap((m) => m.parts)
  .find((p) => p.type === "subagent");
console.log("3. a subagent part exists:", running !== undefined);
console.log("   while it runs:", {
  id: running?.subagent.id,
  name: running?.subagent.name,
  status: running?.subagent.status,
  parentToolCallId: running?.subagent.parentToolCallId,
  childMessages: running?.subagent.messages.map((m) => `${m.role}[${m.parts.map((p) => p.type).join(",")}]`),
});
send({ type: "SUBAGENT_FINISHED", subagentRunId: "sub-1", result: "The bug is in a.ts." });
const finished = snapshot()
  .flatMap((m) => m.parts)
  .find((p) => p.type === "subagent");
console.log("   after SUBAGENT_FINISHED:", { status: finished?.subagent.status });
console.log(
  "   the child text is not in a parent message:",
  !snapshot().some((m) => m.parts.some((p) => p.type === "text" && p.content === "Child text.")),
);

// 4. An activity: ACTIVITY_SNAPSHOT replaces the content of one activity message.
send({
  type: "ACTIVITY_SNAPSHOT",
  messageId: "todo",
  activityType: "cogwork.todo",
  content: { items: [{ text: "a", done: false }] },
});
send({
  type: "ACTIVITY_SNAPSHOT",
  messageId: "todo",
  activityType: "cogwork.todo",
  content: { items: [{ text: "a", done: true }] },
});
const activities = snapshot()
  .flatMap((m) => m.parts.map((p) => ({ role: m.role, id: m.id, ...p })))
  .filter((p) => p.type === "activity");
console.log("4. activity parts:", activities.length, JSON.stringify(activities));

// 5. The end of the run, with a cancel outcome.
send({ type: "TOOL_CALL_RESULT", toolCallId: "call-agent", messageId: "m2", content: "The bug is in a.ts." });
send({ type: "RUN_FINISHED", runId: "run-1", threadId: "t", finishReason: "stop" });
console.log("5. final:", partTypes());
