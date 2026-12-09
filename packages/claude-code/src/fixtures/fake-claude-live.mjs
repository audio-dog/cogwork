import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline";

// Stands in for `claude -p --input-format stream-json --replay-user-messages`. Like the real CLI, it
// reads one user message from each stdin line, writes the message back with `isReplay` when the
// message goes into a turn, and calls its `--permission-prompt-tool` on the MCP server of
// `--mcp-config` before a tool runs.

const valueAfter = (flag) => {
  const index = process.argv.indexOf(flag);
  return index === -1 ? null : (process.argv.at(index + 1) ?? null);
};
const write = (event) => process.stdout.write(`${JSON.stringify(event)}\n`);

const stdinLines = createInterface({ input: process.stdin })[Symbol.asyncIterator]();

const takeMessage = async () => {
  const line = await stdinLines.next();
  if (line.done) return null;
  const content = JSON.parse(line.value).message.content;
  write({ type: "user", message: { role: "user", content }, parent_tool_use_id: null, isReplay: true });
  return content;
};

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
  const toolUseId = `tool-${turnNumber}`;
  write({
    type: "assistant",
    message: {
      id: `assistant-tool-${turnNumber}`,
      content: [{ type: "tool_use", id: toolUseId, name: "Bash", input: { command: "sleep 12" } }],
    },
    parent_tool_use_id: null,
  });
  const steer = await takeMessage();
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

const workByPromptWord = [
  ["TOOL-CALL-UNTIL-STEER", toolCallUntilSteer],
  ["APPROVAL", approval],
  ["QUESTION", question],
];

const runTurns = async (turnNumber) => {
  const prompt = await takeMessage();
  if (prompt === null) return;
  write({
    type: "system",
    subtype: "init",
    session_id: `fake-claude-live-${process.pid}`,
    model: valueAfter("--model") ?? "sonnet",
    tools: ["Bash", "AskUserQuestion"],
  });
  const [, work] = workByPromptWord.find(([word]) => prompt.includes(word));
  const text = `turn ${turnNumber}: ${await work(turnNumber)}`;
  write({
    type: "assistant",
    message: { id: `assistant-${turnNumber}`, content: [{ type: "text", text }] },
    parent_tool_use_id: null,
  });
  write({ type: "result", subtype: "success", result: text, usage: { input_tokens: 1, output_tokens: 1 } });
  await runTurns(turnNumber + 1);
};

await runTurns(1);
