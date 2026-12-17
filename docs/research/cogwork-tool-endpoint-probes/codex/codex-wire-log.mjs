// PROTOTYPE, not for a pull request. One JSON-RPC message of `codex app-server` as one log line.
// The messages that prove a claim are complete: the thread requests with the MCP entry, the items
// of an MCP tool call, the raw items of the model for a tool call, and each approval request. Each
// other message is short, and the text deltas are not in the log.

const isRecord = (value) => typeof value === "object" && value !== null;

/** Methods that the log does not need. */
const skipped = new Set([
  "item/agentMessage/delta",
  "item/reasoning/summaryTextDelta",
  "item/reasoning/summaryPartAdded",
  "item/reasoning/textDelta",
  "item/plan/delta",
  "thread/tokenUsage/updated",
  "account/rateLimits/updated",
  "rawResponse/completed",
  // The hooks and the plugins of the Codex configuration of this machine.
  "hook/started",
  "hook/completed",
  "skills/changed",
  "thread/readState/changed",
  "remoteControl/status/changed",
]);

/** Item types that the log does not need: the facts of a case are in the other items. */
const skippedItems = new Set(["reasoning", "userMessage"]);

/** The types of a raw item of the model that are a tool call or its output. */
const rawToolTypes = new Set([
  "function_call",
  "function_call_output",
  "custom_tool_call",
  "custom_tool_call_output",
  "tool_search_call",
  "tool_search_output",
  "mcp_tool_call_output",
]);

/** A long base64 text (an image) as its length. */
const noBase64 = (text) =>
  text.replace(/[A-Za-z0-9+/]{240,}={0,2}/g, (data) => `(base64, ${data.length} chars)`);

const shortOf = (value, max) => {
  const text = noBase64(JSON.stringify(value) ?? "");
  return text.length > max ? `${text.slice(0, max)}…(${text.length} chars)` : text;
};

/**
 * The output of a tool search of the model: the tools of the namespace `mcp__cogwork` are
 * complete, and each other namespace is its name only.
 */
const searchOutput = (item) => ({
  ...item,
  tools: (item.tools ?? []).map((entry) =>
    entry.name === "mcp__cogwork"
      ? entry
      : { type: entry.type, name: entry.name, tools: `(${entry.tools?.length ?? 0} tools, not logged)` },
  ),
});

const isComplete = (method, params) => {
  if (method === "thread/start" || method === "thread/resume") return true;
  if (method === "mcpServer/elicitation/request") return true;
  if (method === "mcpServer/startupStatus/updated") return params?.name === "cogwork";
  if (method === "error" || method === "turn/completed" || method === "turn/start") return true;
  if (method.startsWith("item/autoApprovalReview/")) return true;
  if (method === "item/started" || method === "item/completed") return params?.item?.type === "mcpToolCall";
  if (method === "rawResponseItem/completed") return rawToolTypes.has(params?.item?.type);
  return false;
};

/** `undefined`: the message is not in the log. */
export function wireLine(direction, message) {
  if (!isRecord(message)) return `${direction} ${shortOf(message, 600)}`;
  const { id, method, params, result, error } = message;
  if (typeof method === "string") {
    if (skipped.has(method)) return undefined;
    // A raw item that is no tool call (a message, a reasoning item) is in the app-server items.
    if (method === "rawResponseItem/completed" && !rawToolTypes.has(params?.item?.type)) return undefined;
    if ((method === "item/started" || method === "item/completed") && skippedItems.has(params?.item?.type))
      return undefined;
    // The MCP servers of the Codex configuration of this machine are not a part of the probe.
    if (method === "mcpServer/startupStatus/updated" && params?.name !== "cogwork") return undefined;
    if (method === "rawResponseItem/completed" && params.item.type === "tool_search_output") {
      return `<- notification ${method} ${shortOf({ ...params, item: searchOutput(params.item) }, 20_000)}`;
    }
    if (method === "account/chatgptAuthTokens/refresh") return `<- request id=${id} ${method} (not logged)`;
    const arrow = direction === "out" ? "->" : "<-";
    const kind = id === undefined || id === null ? "notification" : `request id=${id}`;
    return `${arrow} ${kind} ${method} ${shortOf(params, isComplete(method, params) ? 20_000 : 260)}`;
  }
  const arrow = direction === "out" ? "->" : "<-";
  if (error) return `${arrow} response id=${id} ERROR ${shortOf(error, 2000)}`;
  // The response of the driver to a server request is complete. A response of Codex is short.
  return `${arrow} response id=${id} ${shortOf(result, direction === "out" ? 2000 : 700)}`;
}
