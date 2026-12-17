// PROTOTYPE, not for a pull request. One Harness process of a thread: the child with the SDK
// agent, its token, and its turns. This module has the place of the Cursor adapter.
//
// Route M (Full access): the adapter writes one entry with the name `cogwork` in `mcpServers`:
//   the URL `<origin>/mcp` and the header `Authorization: Bearer <token>`. The sandbox of the SDK
//   is off. The SDK calls the endpoint itself.
// Route T (below Full access): the sandbox of the SDK is on, and the child gets no `mcpServers`
//   entry and no token. The adapter reads the Tool list of the thread from the endpoint, and gives
//   the child one custom tool for each Tool. The callback of a custom tool sends `tool/call` to the
//   adapter. The adapter sends `tools/call` to the endpoint with the token of the thread and
//   `_meta: { "cogwork/callId": <toolCallId> }`, and returns the result to the child.
import { join } from "node:path";

import { mcpSession } from "../client/mcp-client.mjs";
import { openConnection } from "./cursor-child-connection.mjs";
import { json, log, secret } from "./probe-kit.mjs";
import { startWireProxy } from "./wire-proxy.mjs";

/** The update types that the log does not show one by one. */
const QUIET = new Set(["text-delta", "thinking-delta", "token-delta", "partial-tool-call"]);
let processCount = 0;

/** The MCP server entry, exactly as the adapter writes it on route M. */
export const cogworkEntry = (origin, token) => ({
  cogwork: { url: `${origin}/mcp`, headers: { Authorization: `Bearer ${token}` } },
});

/** Route T: one custom tool of the SDK for one Tool of the `tools/list` answer. */
const customToolOf = ({ name, description, inputSchema, annotations }) => ({
  name,
  description,
  inputSchema,
  annotations,
});

/**
 * Route T: the result of the endpoint as the child returns it to the SDK. `failureAs` selects how
 * a failed result goes to the SDK (case C6).
 */
function customToolResultOf({ content, isError }, failureAs) {
  const text = content?.find((part) => part.type === "text")?.text ?? "";
  if (isError && failureAs === "throw") throw new Error(text);
  if (isError && failureAs === "text") return text;
  return { content, ...(isError === undefined ? {} : { isError }) };
}

/**
 * Start one Harness process for a thread.
 * @param context The case (`startCase`).
 * @param options `route`: "M" or "T". `tools`: the Tool names of the grant. `sandbox`, `autoReview`:
 *   the settings of the SDK (the default follows the route). `approveMcpServers`: case C7.
 *   `agentId`: resume this SDK agent. `entry: false`: route M with no `mcpServers` entry.
 *   `wire`: put the recording proxy between the SDK and the endpoint. `progressEverySeconds`: the
 *   stand-in of the proxy for a change to the endpoint. `giveTools: false`: route T with no
 *   custom tool.
 */
export async function openProcess(context, options) {
  const { route, thread, tools, agentId, approveMcpServers, wire, progressEverySeconds } = options;
  const sandbox = options.sandbox ?? route === "T";
  const autoReview = options.autoReview ?? false;
  const processId = `cursor-child-${++processCount}`;
  // One token for one Harness process.
  const issueToken = async () =>
    secret(await context.control.issue({ thread, harness: "cursor", process: processId, tools }));
  const token = await issueToken();
  log(`PROCESS ${processId}: route ${route}, thread ${thread}, the grant has ${json(tools)}`);
  const self = {
    route,
    thread,
    processId,
    token,
    agentId: undefined,
    facts: undefined,
    /** Route T: each `tool/call` request of the child. */
    toolRequests: [],
    /** Case C7: each request that `onToolApproval` got. */
    approvals: [],
    /** Route T: how a failed result goes to the SDK: "isError", "throw" or "text". */
    failureAs: "isError",
    proxy: undefined,
    adapterSession: undefined,
    listedTools: [],
  };

  let entry;
  let customTools = [];
  if (route === "M" && options.entry !== false) {
    if (wire || progressEverySeconds !== undefined) {
      self.proxy = await startWireProxy({ target: context.origin, log, progressEverySeconds });
      log(
        `WIRE the entry has the address of the recording proxy, ${self.proxy.origin}, in the place of ${context.origin}`,
      );
    }
    entry = cogworkEntry(self.proxy?.origin ?? context.origin, token);
    log("ENTRY mcpServers =", cogworkEntry(self.proxy?.origin ?? context.origin, "(token)"));
  }
  const openAdapterSession = async () => {
    self.adapterSession = mcpSession({
      url: `${context.origin}/mcp`,
      token: self.token,
      name: "cogwork-cursor-adapter",
    });
    return self.adapterSession.open();
  };
  /** Route T, after the daemon started again: a new token for the adapter. The child does not change. */
  self.renewToken = async () => {
    self.token = await issueToken();
    await openAdapterSession();
    log(`ADAPTER ${processId}: a new token and a new MCP session. The child is the same.`);
  };
  if (route === "T") {
    // The adapter reads the Tool list of the thread with the token of the thread.
    const opened = await openAdapterSession();
    const listed = await self.adapterSession.list();
    self.listedTools = listed.message.result.tools;
    customTools = options.giveTools === false ? [] : self.listedTools.map(customToolOf);
    log(
      `ADAPTER tools/list (protocol ${opened.message.result.protocolVersion}): ` +
        json(self.listedTools.map((tool) => tool.name)),
    );
    log("ADAPTER the shape of one custom tool =", customTools[0]);
  }

  let onDelta = () => {};
  let onRunDone = () => {};
  const connection = openConnection({
    cwd: context.work,
    wire: (direction, message) => {
      if (direction === "in" && (message.method === "delta" || message.method === "runDone")) return;
      if (direction === "in" && message.method === undefined && message.result?.runId) return;
      log(`CHILD ${direction}`, message);
    },
  });
  self.connection = connection;
  connection.onNotification = (message) => {
    if (message.method === "delta") onDelta(message.params.update);
    else if (message.method === "runDone") onRunDone(message.params);
    else if (message.method === "approval") self.approvals.push(message.params);
  };
  connection.onRequest = async (message) => {
    if (message.method !== "tool/call") throw new Error(`No method ${message.method}`);
    const { name, args, toolCallId } = message.params;
    self.toolRequests.push({ name, args, toolCallId });
    // The Tool host reads the call id of a Cursor thread from this key.
    const meta = { "cogwork/callId": toolCallId };
    const startedAt = Date.now();
    const answer = await self.adapterSession.call(name, args, meta).catch((error) => {
      const cause = error?.cause?.code ?? error?.cause?.message ?? error?.message;
      log(`ADAPTER tools/call ${name} -> no answer after ${Date.now() - startedAt} ms: ${cause}`);
      throw new Error(`Cogwork could not run ${name}: the daemon does not answer (${cause}).`);
    });
    log(
      `ADAPTER tools/call ${name} -> HTTP ${answer.status} after ${Date.now() - startedAt} ms, result =`,
      answer.message?.result ?? answer.message,
    );
    if (answer.status !== 200 || answer.message?.result === undefined) {
      throw new Error(`Cogwork could not run ${name}: HTTP ${answer.status}.`);
    }
    return customToolResultOf(answer.message.result, self.failureAs);
  };

  const opened = await connection.call("open", {
    apiKey: context.credential.apiKey,
    model: context.model,
    storeDir: join(context.state, "sdk-store"),
    cwd: context.work,
    sandbox,
    autoReview,
    ...(customTools.length > 0 ? { tools: customTools } : {}),
    ...(entry ? { mcpServers: entry } : {}),
    ...(approveMcpServers ? { approveMcpServers } : {}),
    ...(agentId ? { agentId } : {}),
  });
  self.agentId = opened.agentId;
  self.facts = opened.facts;

  /**
   * One turn: a run on the SDK agent. It returns the reply and each tool call of the agent.
   * `onToolStarted` gets the first `tool-call-started` update of each call. `entryForThisRun` is
   * an `mcpServers` value for this run only.
   */
  self.turn = async (
    prompt,
    { label = "turn", timeoutMs = 240_000, onToolStarted, entryForThisRun } = {},
  ) => {
    log(`TURN ${label}: SEND`, prompt);
    const startedAt = Date.now();
    const calls = new Map();
    const updateTypes = {};
    let text = "";
    onDelta = (update) => {
      updateTypes[update.type] = (updateTypes[update.type] ?? 0) + 1;
      if (update.type === "text-delta") text += update.text ?? "";
      if (QUIET.has(update.type)) return;
      if (update.type === "tool-call-started") {
        const known = calls.get(update.callId);
        const call = known ?? { callId: update.callId, toolCall: update.toolCall, startedAtMs: [] };
        call.startedAtMs.push(Date.now() - startedAt);
        calls.set(update.callId, call);
        log(`SDK UPDATE tool-call-started${known ? " (AGAIN, the same callId)" : ""}`, update);
        if (!known) onToolStarted?.(call);
      } else if (update.type === "tool-call-completed") {
        const call = calls.get(update.callId) ?? { callId: update.callId, startedAtMs: [] };
        call.toolCall = update.toolCall;
        call.result = update.toolCall?.result;
        call.completedAtMs = Date.now() - startedAt;
        calls.set(update.callId, call);
        log("SDK UPDATE tool-call-completed", update);
      }
    };
    const runDone = new Promise((resolve) => {
      onRunDone = resolve;
    });
    await connection.call("send", { prompt, ...(entryForThisRun ? { mcpServers: entryForThisRun } : {}) });
    let cancelled = false;
    const timer = setTimeout(() => {
      cancelled = true;
      log(`TURN ${label}: the time limit of the driver (${timeoutMs / 1000} s): cancel the run`);
      connection.call("cancel").catch(() => undefined);
    }, timeoutMs);
    const outcome = await Promise.race([
      runDone,
      connection.closed.then(() => ({ error: { message: "The child process ended." } })),
    ]);
    clearTimeout(timer);
    const turn = {
      text: text.trim(),
      status: outcome.result?.status,
      error: outcome.error ?? outcome.result?.error,
      cancelled,
      ms: Date.now() - startedAt,
      calls: [...calls.values()],
      updateTypes,
    };
    log(`TURN ${label}: END`, {
      status: turn.status,
      error: turn.error,
      cancelled,
      ms: turn.ms,
      toolCalls: turn.calls.map((call) => callNameOf(call)),
      updateTypes,
    });
    log(`TURN ${label}: REPLY OF THE AGENT`, turn.text);
    return turn;
  };

  /** End the Harness process, and revoke its token. */
  let isClosed = false;
  self.close = async () => {
    if (isClosed) return;
    isClosed = true;
    await connection.close();
    await context.control.revoke(self.token).catch(() => undefined);
    await self.proxy?.close();
    log(`PROCESS ${processId}: ended, and its token is revoked`);
  };
  return self;
}

/** A short name of a tool call of the agent: `mcp cogwork/thread-read`, or `shell`. */
export function callNameOf(call) {
  const { type, args } = call.toolCall ?? {};
  if (type === "mcp") return `mcp ${args?.providerIdentifier}/${args?.toolName}`;
  if (type === "shell") return `shell: ${String(args?.command).slice(0, 160)}`;
  return String(type);
}

/** The calls of a turn to one Tool of Cogwork, on each route. */
export const callsTo = (turn, tool) =>
  turn.calls.filter((call) => call.toolCall?.type === "mcp" && call.toolCall.args?.toolName === tool);
