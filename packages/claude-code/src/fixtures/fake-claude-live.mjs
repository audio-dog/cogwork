import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";

// The contract of the real `claude -p --input-format stream-json --replay-user-messages`, which this
// fake must keep: each stdin line is one user message; the CLI writes a message back with `isReplay`
// when the message goes into a turn; a message that comes after the reply starts one more turn of
// the same process; the CLI asks its `--permission-prompt-tool` before a tool runs.

const valueAfter = (flag) => {
  const index = process.argv.indexOf(flag);
  return index === -1 ? null : (process.argv.at(index + 1) ?? null);
};
// The real CLI gives each message and each tool call an id that no other one has. A thread has one
// CLI process for each turn, so the ids of this fake have the process id.
const idOf = (kind, turnNumber) => `${kind}-${process.pid}-${turnNumber}`;

const write = (event) => process.stdout.write(`${JSON.stringify(event)}\n`);

const stdinLines = createInterface({ input: process.stdin })[Symbol.asyncIterator]();

const readMessage = async () => {
  const line = await stdinLines.next();
  return line.done ? null : JSON.parse(line.value).message.content;
};

const putIntoTurn = (content) =>
  write({ type: "user", message: { role: "user", content }, parent_tool_use_id: null, isReplay: true });

const eventStreamData = (body) =>
  body
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice("data:".length))
    .join("");

const permissionToolResult = async (toolName, input) => {
  const [, serverName, permissionTool] = valueAfter("--permission-prompt-tool").split("__");
  const config = JSON.parse(await readFile(valueAfter("--mcp-config"), "utf8"));
  const server = config.mcpServers[serverName];
  const response = await fetch(server.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...server.headers,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: permissionTool, arguments: { tool_name: toolName, input } },
    }),
  });
  const body = await response.text();
  return JSON.parse(JSON.parse(eventStreamData(body) || body).result.content[0].text);
};

const toolCallUntilSteer = async (turnNumber) => {
  const toolUseId = idOf("tool", turnNumber);
  write({
    type: "assistant",
    message: {
      id: idOf("assistant-tool", turnNumber),
      content: [{ type: "tool_use", id: toolUseId, name: "Bash", input: { command: "sleep 12" } }],
    },
    parent_tool_use_id: null,
  });
  const steer = await readMessage();
  putIntoTurn(steer);
  write({
    type: "user",
    message: { role: "user", content: [{ type: "tool_result", tool_use_id: toolUseId, content: "slept" }] },
    parent_tool_use_id: null,
  });
  return `steer=${steer}`;
};

const approval = async () => {
  const result = await permissionToolResult("Bash", { command: "rm -rf build" });
  return `permit=${[result.behavior, result.message].filter(Boolean).join(":")}`;
};

const question = async () => {
  const result = await permissionToolResult("AskUserQuestion", {
    questions: [{ question: "Which colour?", options: [{ label: "red" }, { label: "blue" }] }],
  });
  return `answers=${JSON.stringify(result.updatedInput.answers)}`;
};

const slowWords = Array.from({ length: 40 }, (_, index) => `w${String(index + 1).padStart(2, "0")}`);
const slowWordDelayMs = 150;

const streamEvent = (event) => write({ type: "stream_event", event, parent_tool_use_id: null });

// The real CLI with `--include-partial-messages` writes the text of a reply as `stream_event`
// lines, and then the complete `assistant` message with the same message id.
const slowReply = async (turnNumber) => {
  const body = slowWords.join(" ");
  streamEvent({ type: "message_start", message: { id: idOf("assistant", turnNumber) } });
  streamEvent({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
  for (const part of [`turn ${turnNumber}:`, ...slowWords.map((word) => ` ${word}`)]) {
    streamEvent({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: part } });
    await delay(slowWordDelayMs);
  }
  streamEvent({ type: "content_block_stop", index: 0 });
  return body;
};

const thought = "The person wants a short reply.";

// A reply with a thinking block before its text, as the real CLI streams it.
const thinkFirst = (turnNumber) => {
  streamEvent({ type: "message_start", message: { id: idOf("assistant", turnNumber) } });
  streamEvent({ type: "content_block_start", index: 0, content_block: { type: "thinking", thinking: "" } });
  streamEvent({
    type: "content_block_delta",
    index: 0,
    delta: { type: "thinking_delta", thinking: thought },
  });
  streamEvent({ type: "content_block_stop", index: 0 });
  streamEvent({ type: "content_block_start", index: 1, content_block: { type: "text", text: "" } });
  streamEvent({
    type: "content_block_delta",
    index: 1,
    delta: { type: "text_delta", text: `turn ${turnNumber}: thought` },
  });
  streamEvent({ type: "content_block_stop", index: 1 });
  return "thought";
};

const noMessageAfterReply = () => null;

const turnsByPromptWord = [
  { word: "TOOL-CALL-UNTIL-STEER", reply: toolCallUntilSteer, messageAfterReply: noMessageAfterReply },
  { word: "APPROVAL", reply: approval, messageAfterReply: noMessageAfterReply },
  { word: "QUESTION", reply: question, messageAfterReply: noMessageAfterReply },
  { word: "REPLY-UNTIL-STEER", reply: () => "replied", messageAfterReply: readMessage },
  { word: "SLOW-REPLY", reply: slowReply, messageAfterReply: noMessageAfterReply },
  { word: "THINK-FIRST", reply: thinkFirst, messageAfterReply: noMessageAfterReply },
];

const runErrorWord = "RUN-ERROR";

// The adapter gives a later turn of a thread one prompt: "Previous conversation:", the earlier
// messages, an empty line, and the new message.
const newMessageOf = (prompt) =>
  prompt.startsWith("Previous conversation:") ? prompt.slice(prompt.lastIndexOf("\n\n") + 2) : prompt;

const turnOf = (prompt) =>
  [...turnsByPromptWord, { word: runErrorWord }].find(({ word }) => newMessageOf(prompt).includes(word)) ??
  turnThatRepeats(newMessageOf(prompt));

const turnThatRepeats = (prompt) => ({
  reply: () => `heard=${prompt}`,
  messageAfterReply: noMessageAfterReply,
});

const runTurns = async (turnNumber, prompt) => {
  if (prompt === null) return;
  write({
    type: "system",
    subtype: "init",
    session_id: `fake-claude-live-${process.pid}`,
    model: valueAfter("--model"),
    tools: ["Bash", "AskUserQuestion"],
  });
  putIntoTurn(prompt);
  const { word, reply, messageAfterReply } = turnOf(prompt);
  if (word === runErrorWord) {
    write({ type: "result", subtype: "error_during_execution", errors: ["The fake run failed."] });
    await runTurns(turnNumber + 1, await readMessage());
    return;
  }
  const text = `turn ${turnNumber}: ${await reply(turnNumber)}`;
  write({
    type: "assistant",
    message: { id: idOf("assistant", turnNumber), content: [{ type: "text", text }] },
    parent_tool_use_id: null,
  });
  const lateMessage = await messageAfterReply();
  write({ type: "result", subtype: "success", result: text, usage: { input_tokens: 1, output_tokens: 1 } });
  await runTurns(turnNumber + 1, lateMessage ?? (await readMessage()));
};

await runTurns(1, await readMessage());
