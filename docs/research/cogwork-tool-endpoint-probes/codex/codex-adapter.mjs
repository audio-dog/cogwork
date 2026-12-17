// PROTOTYPE, not for a pull request. The Codex adapter of the probe. One `open` call starts one
// `codex app-server` process for one thread of Cogwork, and the adapter object keeps that process
// for each turn of the thread. The adapter gives the agent the Cogwork Tools with ONE MCP server
// entry: `mcp_servers.cogwork` in the `config` of `thread/start` and of `thread/resume`. It gives
// no dynamic tool, and it opens no tool bridge of `@tanstack/ai-sandbox`.
//
// The token: the adapter asks the daemon for one token when the process starts, and it revokes
// the token when the process ends. The token stays in this module: no caller gets it.
import { mcpSession } from "../client/mcp-client.mjs";
import { openAppServer } from "./codex-app-server.mjs";
import { EFFORT, MODEL, hide, log, realCodex, short, work } from "./codex-probe-setup.mjs";
import { turnsOf } from "./codex-turns.mjs";
import { wireLine } from "./codex-wire-log.mjs";

/** The Codex values of each Permission mode (ADR 0052, the mapping of t3code). */
export const MODES = {
  supervised: { approvalPolicy: "untrusted", approvalsReviewer: "user", sandbox: "read-only" },
  "auto-accept-edits": {
    approvalPolicy: "on-request",
    approvalsReviewer: "user",
    sandbox: "workspace-write",
  },
  auto: { approvalPolicy: "on-request", approvalsReviewer: "auto_review", sandbox: "workspace-write" },
  "full-access": {
    approvalPolicy: {
      granular: {
        mcp_elicitations: true,
        request_permissions: false,
        rules: false,
        sandbox_approval: false,
        skill_approval: false,
      },
    },
    approvalsReviewer: "user",
    sandbox: "danger-full-access",
  },
};

/** The name of the environment variable of the form `bearer_token_env_var` (`AUTH=env`). */
const TOKEN_VARIABLE = "COGWORK_MCP_TOKEN";

/**
 * THE ENTRY. The one MCP server entry that the adapter writes, as the value of the key
 * `mcp_servers.cogwork` of the `config` of `thread/start` and of `thread/resume`.
 * - `url`: the address of the endpoint. It is the same for the life of the daemon.
 * - `http_headers`: the token of this Harness process. It goes to Codex on stdin.
 * - `tool_timeout_sec`: the time limit of Codex for one Tool call. With no value it is 300 s.
 */
const cogworkEntry = ({ url, token, toolTimeoutSec, auth, direct, toolsApprovalMode }) => ({
  url,
  ...tokenKeys[auth](token),
  ...(toolTimeoutSec === null ? {} : { tool_timeout_sec: toolTimeoutSec }),
  // `DIRECT=1` only: each Tool is in the first tool list of the model, and not behind its tool search.
  ...(direct ? { omit_tools_from: ["deferred"] } : {}),
  ...(toolsApprovalMode ? { default_tools_approval_mode: toolsApprovalMode } : {}),
});

/** How the token is in the entry. `none` is for the case C2 with no token only. */
const tokenKeys = {
  headers: (token) => ({ http_headers: { Authorization: `Bearer ${token}` } }),
  env: () => ({ bearer_token_env_var: TOKEN_VARIABLE }),
  none: () => ({}),
};

let processes = 0;

/** `daemon`: the result of `startDaemon`. `entryUrl`: an address that replaces `<origin>/mcp` (the tap). */
export function makeCodexAdapter({ daemon, entryUrl }) {
  const open_ = new Set();
  /**
   * Start one Harness process for the thread `thread` of Cogwork.
   * `tools`: the Tool list of the thread. `mode`: the Permission mode. `toolTimeoutSec`: 3900 as
   * t3code sets it; `null` sends no key. `person`: what the person answers to a request.
   */
  async function open({
    thread,
    tools,
    mode = "full-access",
    toolTimeoutSec = 3900,
    auth = process.env.AUTH === "env" ? "env" : "headers",
    person = "accept",
    ephemeral = true,
    withEntry = true,
    direct = process.env.DIRECT === "1",
    toolsApprovalMode,
  }) {
    const name = `process-${++processes}`;
    const url = entryUrl ?? `${daemon.origin}/mcp`;
    // One token for one Harness process.
    const token = hide(await daemon.control.issue({ thread, harness: "codex", process: name, tools }));
    log(
      `TOKEN issued for ${name} of ${thread} (mode ${mode}); the Tool list of the thread: ${tools.join(", ")}`,
    );
    const connection = openAppServer({
      command: realCodex,
      cwd: work,
      env: auth === "env" ? { ...process.env, [TOKEN_VARIABLE]: token } : process.env,
      wire: (direction, message) => {
        const line = wireLine(direction, message);
        if (line !== undefined) log(`WIRE ${name} ${line}`);
      },
    });
    const harness = {
      name,
      thread,
      mode,
      pid: connection.pid,
      connection,
      codexThreadId: undefined,
      /** Each `mcpServer/startupStatus/updated` notification of the server `cogwork`. */
      startup: [],
      person,
      revoked: false,
    };
    const runtime = () => ({
      ...MODES[mode],
      model: MODEL,
      cwd: work,
      // `withEntry: false` is for one check of case C4 only.
      config: withEntry
        ? {
            "mcp_servers.cogwork": cogworkEntry({
              url,
              token,
              toolTimeoutSec,
              auth,
              direct,
              toolsApprovalMode,
            }),
          }
        : {},
    });
    Object.assign(harness, turnsOf(harness, daemon));
    const initialized = await connection.call("initialize", {
      clientInfo: { name: "cogwork_endpoint_probe", title: "Cogwork endpoint probe", version: "0.0.0" },
      capabilities: { experimentalApi: true },
    });
    await connection.notify("initialized");
    log(`PROCESS ${name} started: pid ${connection.pid}, ${short(initialized.userAgent, 120)}`);

    /** `thread/start` with the entry. `experimentalRawEvents` shows what the model gets and sends. */
    harness.start = async () => {
      const started = await connection.call("thread/start", {
        ...runtime(),
        ephemeral,
        experimentalRawEvents: true,
      });
      harness.codexThreadId = started.thread.id;
      harness.path = started.thread.path ?? undefined;
      return started;
    };
    /** `thread/resume` of a thread that this process does not have in memory, with the entry. */
    harness.resume = async (codexThreadId) => {
      const resumed = await connection.call("thread/resume", {
        threadId: codexThreadId,
        excludeTurns: true,
        ...runtime(),
      });
      harness.codexThreadId = resumed.thread.id;
      harness.path = resumed.thread.path ?? undefined;
      return resumed;
    };
    /** What Codex has for the server `cogwork` of this thread: the state, and the names of the Tools. */
    harness.status = async () => {
      const listed = await connection
        .call("mcpServerStatus/list", {
          threadId: harness.codexThreadId,
          serverName: "cogwork",
          detail: "toolsAndAuthOnly",
        })
        .catch((error) => ({ error: String(error) }));
      const server = listed.data?.find((entry) => entry.name === "cogwork");
      return server
        ? {
            runtimeStatus: server.runtimeStatus,
            authStatus: server.authStatus,
            httpUrl: server.httpUrl,
            serverInfo: server.serverInfo,
            toolsError: server.toolsError,
            tools: Object.keys(server.tools ?? {}),
            annotations: Object.fromEntries(
              Object.entries(server.tools ?? {}).map(([tool, value]) => [tool, value.annotations]),
            ),
          }
        : listed;
    };
    /** The owner revokes the token while the process lives (case C2). */
    harness.revoke = async () => {
      await daemon.control.revoke(token);
      harness.revoked = true;
      log(`TOKEN of ${name} revoked while the process lives`);
    };
    /** A scripted MCP session with the token of this process (case C8). The token stays here. */
    harness.scripted = (clientName) => mcpSession({ url: `${daemon.origin}/mcp`, token, name: clientName });
    /** A scripted MCP session with no token (case C2). */
    harness.scriptedWithNoToken = (clientName) =>
      mcpSession({ url: `${daemon.origin}/mcp`, name: clientName });
    /** True if `text` has the token of this process. */
    harness.tokenIsIn = (text) => text.includes(token);
    /** End the process, then revoke its token. */
    harness.close = async () => {
      open_.delete(harness);
      const exit = await connection.end();
      if (!harness.revoked) await daemon.control.revoke(token).catch(() => undefined);
      harness.revoked = true;
      log(`PROCESS ${name} ended (${JSON.stringify(exit)}); TOKEN of ${name} revoked`);
    };
    open_.add(harness);
    return harness;
  }
  return { open, closeAll: () => Promise.all([...open_].map((harness) => harness.close())) };
}
