// PROTOTYPE, not for a pull request. The adapter object of the probe: one Claude Code process for
// one thread. It drives the Claude Agent SDK directly: one `query()` with an input that stays open,
// so the process lives for more than one turn. No `@tanstack/ai-harness` session is here, so each
// result of this driver has the label "ran, with no session".
//
// The adapter writes ONE MCP server entry, with the name `cogwork`. It asks the daemon for one
// token when the process starts, and it revokes the token when the process ends.
import { spawn } from "node:child_process";

import { query } from "@anthropic-ai/claude-agent-sdk";

import {
  claudeExecutable,
  keepSecret,
  log,
  model as defaultModel,
  modelAccessEnv,
  sleep,
  work,
} from "./probe-setup.mjs";

/** The Tools of a Claude thread in the probe. `result` and `ask-person` are not here. */
export const baseTools = [
  "thread-read",
  "thread-attachment",
  "thread-mark",
  "thread-start",
  "wait-seconds",
  "fail-with-retry",
  "outside-write",
];

/** The allow rule of ADR 0054: each Tool of the MCP server `cogwork`. */
export const cogworkRule = "mcp__cogwork";

function openQueue() {
  const items = [];
  let wake;
  let ended = false;
  return {
    push(item) {
      items.push(item);
      wake?.();
    },
    end() {
      ended = true;
      wake?.();
    },
    async *[Symbol.asyncIterator]() {
      for (;;) {
        while (items.length > 0) yield items.shift();
        if (ended) return;
        await new Promise((resolve) => {
          wake = resolve;
        });
      }
    },
  };
}

const userMessage = (text) => ({
  type: "user",
  message: { role: "user", content: text },
  parent_tool_use_id: null,
});

/** A content part for the log. The bytes of an image are not in the log. */
const shownPart = (part) => {
  if (part?.type === "image") {
    const { data, ...source } = part.source ?? {};
    return { type: "image", source: { ...source, data: `<${data?.length ?? 0} base64 characters>` } };
  }
  if (part?.type === "thinking" || part?.type === "redacted_thinking") return { type: part.type };
  if (part?.type === "tool_result" && Array.isArray(part.content)) {
    return { ...part, content: part.content.map(shownPart) };
  }
  return part;
};

const short = (value, max) => {
  const text = typeof value === "string" ? value : (JSON.stringify(value) ?? "undefined");
  return text.length > max ? `${text.slice(0, max)}…` : text;
};

/** One line of the log for each frame of the SDK. A tool call and its result are complete. */
function describe(message) {
  const { type, subtype } = message;
  if (type === "system" && subtype === "init") {
    const mcpTools = message.tools.filter((name) => name.startsWith("mcp__"));
    return `system/init session=${message.session_id} model=${message.model} permissionMode=${message.permissionMode} mcp_servers=${JSON.stringify(message.mcp_servers)} mcpTools=${JSON.stringify(mcpTools)} otherTools=${message.tools.length - mcpTools.length}`;
  }
  if (type === "assistant") {
    const parts = message.message.content.map(shownPart);
    const error = message.error ? ` error=${JSON.stringify(message.error)}` : "";
    return `assistant${error} ${JSON.stringify(parts)}`;
  }
  if (type === "user") {
    const content = message.message?.content;
    const parts = Array.isArray(content) ? content.map(shownPart) : content;
    const extra =
      message.tool_use_result === undefined
        ? ""
        : ` tool_use_result=${short(Array.isArray(message.tool_use_result) ? message.tool_use_result.map(shownPart) : message.tool_use_result, 3000)}`;
    return `user ${JSON.stringify(parts)}${extra}`;
  }
  if (type === "result") {
    return `result subtype=${subtype} is_error=${message.is_error} num_turns=${message.num_turns} duration_ms=${message.duration_ms} cost_usd=${message.total_cost_usd} permission_denials=${JSON.stringify(message.permission_denials ?? [])} result=${JSON.stringify(message.result ?? message.errors)}`;
  }
  const { uuid: _uuid, session_id: _session, type: _type, ...rest } = message;
  return `${type}${subtype ? `/${subtype}` : ""} ${short(rest, 600)}`;
}

/** A debug line of Claude Code about the `cogwork` server, with no line that only repeats the setup. */
const isMcpLine = (line) =>
  /MCP server "cogwork"|\[MCP\]/.test(line) &&
  !/Node version|Environment:|Parsed URL|Using loopback|Testing basic HTTP|transport created/.test(line);

/** When each frame came, in milliseconds. */
const cameAt = new WeakMap();

/** The tool calls, the tool results and the reply of the frames of one turn. */
function summarise(frames) {
  const toolUses = [];
  const toolResults = [];
  for (const frame of frames) {
    const content = frame.message?.content;
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      if (frame.type === "assistant" && part.type === "tool_use") {
        toolUses.push({ id: part.id, name: part.name, input: part.input, at: cameAt.get(frame) });
      }
      if (frame.type === "user" && part.type === "tool_result") {
        toolResults.push({ ...part, toolUseResult: frame.tool_use_result, at: cameAt.get(frame) });
      }
    }
  }
  const result = frames.findLast((frame) => frame.type === "result");
  const said = frames
    .filter((frame) => frame.type === "assistant")
    .flatMap((frame) => frame.message.content.filter((part) => part.type === "text").map((part) => part.text))
    .join("\n");
  return { toolUses, toolResults, result, text: result?.result ?? said, said, frames };
}

/**
 * Start one Claude Code process for one thread.
 *
 * `daemon`: `{ origin, control }`. `tools`: the grant of the thread. `entry`: more keys for the
 * `cogwork` entry (only the time case uses it). `url`: only the wire tap uses it.
 * `answer`: what `canUseTool` answers ("allow" or "deny"). Each request is in `approvals`.
 */
export async function startClaude({
  label,
  daemon,
  thread,
  tools = baseTools,
  permissionMode = "default",
  allowedTools = [cogworkRule],
  entry = {},
  url,
  resume,
  answer = "deny",
  model = defaultModel,
  debug = false,
  allowHook = false,
}) {
  const token = keepSecret(await daemon.control.issue({ thread, harness: "claude", process: label, tools }));
  const cogwork = {
    type: "http",
    url: url ?? `${daemon.origin}/mcp`,
    headers: { Authorization: `Bearer ${token}` },
    ...entry,
  };
  log(
    `${label} START thread=${thread} permissionMode=${permissionMode} allowedTools=${JSON.stringify(allowedTools)} resume=${resume ?? "-"} grant=${JSON.stringify(tools)}`,
  );
  log(`${label} ENTRY mcpServers=${JSON.stringify({ cogwork })}`);

  const input = openQueue();
  const self = {
    label,
    thread,
    sessionId: undefined,
    init: undefined,
    pid: undefined,
    frames: [],
    approvals: [],
    hookCalls: [],
    stderr: [],
    ended: false,
    exit: undefined,
    waiting: undefined,
  };

  const run = query({
    prompt: input,
    options: {
      model,
      cwd: work,
      pathToClaudeCodeExecutable: claudeExecutable,
      // No settings file of the person: the probe shows what the entry and the allow rule do alone.
      settingSources: [],
      strictMcpConfig: true,
      mcpServers: { cogwork },
      permissionMode,
      ...(permissionMode === "bypassPermissions" ? { allowDangerouslySkipPermissions: true } : {}),
      ...(allowedTools.length > 0 ? { allowedTools } : {}),
      ...(resume ? { resume } : {}),
      // The debug lines of Claude Code about MCP go to `stderr` below, and to no file.
      ...(debug ? { debug: true, extraArgs: { "debug-to-stderr": null } } : {}),
      includePartialMessages: false,
      // Only the permission case uses it: a PreToolUse hook that answers "allow" for each Tool of cogwork.
      ...(allowHook
        ? {
            hooks: {
              PreToolUse: [
                {
                  matcher: "mcp__cogwork__.*",
                  hooks: [
                    async (hookInput) => {
                      self.hookCalls.push(hookInput.tool_name);
                      log(
                        `${label} HOOK PreToolUse ${hookInput.tool_name} permission_mode=${hookInput.permission_mode} -> allow`,
                      );
                      return {
                        hookSpecificOutput: {
                          hookEventName: "PreToolUse",
                          permissionDecision: "allow",
                          permissionDecisionReason:
                            "A Cogwork Tool has an allow rule in each mode (ADR 0054).",
                        },
                      };
                    },
                  ],
                },
              ],
            },
          }
        : {}),
      env: { ...process.env, ...modelAccessEnv, DISABLE_AUTOUPDATER: "1" },
      canUseTool: async (toolName, toolInput, options) => {
        self.approvals.push({ toolName, toolInput, toolUseID: options.toolUseID });
        log(
          `${label} APPROVAL REQUEST canUseTool ${toolName} ${JSON.stringify(toolInput)} toolUseID=${options.toolUseID} -> ${answer}`,
        );
        return answer === "allow"
          ? { behavior: "allow", updatedInput: toolInput, toolUseID: options.toolUseID }
          : {
              behavior: "deny",
              message: "The probe permits only the Tools of cogwork.",
              toolUseID: options.toolUseID,
            };
      },
      spawnClaudeCodeProcess: (options) => {
        const child = spawn(options.command, options.args, {
          cwd: options.cwd,
          env: options.env,
          stdio: ["pipe", "pipe", "pipe"],
          signal: options.signal,
        });
        self.pid = child.pid;
        // The SDK does not read the stderr of a process that the host starts. With `debug`, the
        // lines of Claude Code about MCP are here.
        let rest = "";
        child.stderr.on("data", (chunk) => {
          const lines = (rest + String(chunk)).split("\n");
          rest = lines.pop() ?? "";
          for (const line of lines) {
            self.stderr.push(line);
            if (isMcpLine(line)) log(`${label} stderr ${short(line.trim(), 500)}`);
          }
        });
        const argv = options.args.join(" ");
        log(
          `${label} SPAWN pid=${child.pid} the token is on the command line: ${argv.includes(token) ? "YES" : "no"}; args: ${short(argv, 500)}`,
        );
        child.on("exit", (code, signal) => {
          self.exit = { code, signal };
          log(`${label} THE CLAUDE CODE PROCESS ENDED code=${code} signal=${signal}`);
        });
        return child;
      },
    },
  });

  const reader = (async () => {
    try {
      for await (const message of run) {
        self.frames.push(message);
        cameAt.set(message, Date.now());
        log(`${label} < ${describe(message)}`);
        if (message.type === "system" && message.subtype === "init") {
          self.init = message;
          self.sessionId = message.session_id;
        }
        if (message.type === "result" && message.parent_tool_use_id == null) self.waiting?.resolve(message);
      }
    } catch (error) {
      log(`${label} THE READER FAILED: ${error instanceof Error ? error.message : String(error)}`);
    }
    self.ended = true;
    self.waiting?.resolve(undefined);
  })();

  /** One turn: send the text of the person, and wait for the `result` frame. */
  self.turn = async (prompt, { timeoutMs = 180_000 } = {}) => {
    const start = self.frames.length;
    self.waiting = Promise.withResolvers();
    log(`${label} > user ${JSON.stringify(prompt)}`);
    input.push(userMessage(prompt));
    const result = await Promise.race([self.waiting.promise, sleep(timeoutMs).then(() => "timeout")]);
    if (result === "timeout") log(`${label} THE TURN DID NOT END IN ${timeoutMs / 1000} s`);
    return { ...summarise(self.frames.slice(start)), timedOut: result === "timeout" };
  };

  const readStatus = async () => {
    const all = await Promise.race([run.mcpServerStatus().catch((error) => String(error)), sleep(10_000)]);
    const cogworkStatus = Array.isArray(all) ? all.find((server) => server.name === "cogwork") : all;
    return cogworkStatus?.name
      ? {
          status: cogworkStatus.status,
          error: cogworkStatus.error,
          serverInfo: cogworkStatus.serverInfo,
          tools: cogworkStatus.tools?.map((tool) => tool.name),
        }
      : (cogworkStatus ?? "no answer in 10 s");
  };

  /** The state of the `cogwork` server as Claude Code reports it. */
  self.status = async () => {
    const shown = await readStatus();
    log(`${label} mcpServerStatus() cogwork=${JSON.stringify(shown)}`);
    return shown;
  };

  /** Wait until Claude Code reports that the `cogwork` server is connected. */
  self.waitConnected = async (timeoutMs = 20_000) => {
    const start = Date.now();
    let shown = await readStatus();
    while (shown?.status !== "connected" && Date.now() - start < timeoutMs) {
      await sleep(150);
      shown = await readStatus();
    }
    log(`${label} mcpServerStatus() after ${Date.now() - start} ms: cogwork=${JSON.stringify(shown)}`);
    return shown;
  };

  /** Give the live process a new set of MCP servers (only the daemon case uses it). */
  self.setEntry = async (nextToken) => {
    keepSecret(nextToken);
    const next = { cogwork: { ...cogwork, headers: { Authorization: `Bearer ${nextToken}` } } };
    const answerOf = await run.setMcpServers(next).catch((error) => String(error));
    log(`${label} setMcpServers(${JSON.stringify(next)}) -> ${JSON.stringify(answerOf)}`);
    return answerOf;
  };

  /**
   * A host call: the control request `mcp_call`. Claude Code calls the Tool with its own MCP client
   * and with NO model turn, so it needs no usage of the account. `request` is a method of the
   * `Query` object at run time; the types of the SDK do not declare it. With `check_permissions`,
   * Claude Code decides the call as it decides a call of the model.
   */
  self.hostCall = async (tool, input, more = {}, timeoutMs = 60_000) => {
    const started = Date.now();
    log(`${label} > control_request mcp_call ${JSON.stringify({ tool, arguments: input, ...more })}`);
    const answerOf = await Promise.race([
      run
        .request({ subtype: "mcp_call", tool, arguments: input, ...more })
        .then((reply) => ({ ok: true, response: reply.response }))
        .catch((error) => ({ ok: false, error: error instanceof Error ? error.message : String(error) })),
      sleep(timeoutMs).then(() => ({
        ok: false,
        error: `the driver got no answer in ${timeoutMs / 1000} s`,
      })),
    ]);
    const seconds = Math.round((Date.now() - started) / 100) / 10;
    const response = answerOf.response;
    const shown =
      response && Array.isArray(response.content)
        ? { ...response, content: response.content.map(shownPart) }
        : response;
    log(
      `${label} < control_response mcp_call after ${seconds} s: ${JSON.stringify(answerOf.ok ? shown : { error: answerOf.error })}`,
    );
    return { ...answerOf, seconds };
  };

  /** Ask Claude Code to connect to the `cogwork` server again. */
  self.reconnect = async () => {
    const answerOf = await Promise.race([
      run
        .reconnectMcpServer("cogwork")
        .then(() => "ok")
        .catch((error) => `failed: ${error instanceof Error ? error.message : String(error)}`),
      sleep(40_000).then(() => "no answer in 40 s"),
    ]);
    log(`${label} reconnectMcpServer("cogwork") -> ${answerOf}`);
    return answerOf;
  };

  /** Revoke the token of the process. The process lives. */
  self.revoke = async () => {
    await daemon.control.revoke(token).catch(() => undefined);
    log(`${label} THE DRIVER REVOKED THE TOKEN`);
  };

  /** A scripted MCP session can use the token of this process (the call id case). */
  self.withToken = (use) => use(token);

  /** End the process: the end of the input, then `close()`, then revoke the token. */
  self.close = async () => {
    input.end();
    await Promise.race([reader, sleep(5000)]);
    run.close();
    await daemon.control.revoke(token).catch(() => undefined);
    log(`${label} CLOSED: the process ended and the driver revoked its token`);
  };

  return self;
}

/** The first tool result of a turn, as the agent got it. */
export const firstResultOf = (turn, toolName) => {
  const use = turn.toolUses.find((item) => item.name === toolName);
  return use ? turn.toolResults.find((item) => item.tool_use_id === use.id) : undefined;
};

/** The text of a tool result (a string, or the text parts). */
export const textOfResult = (toolResult) =>
  typeof toolResult?.content === "string"
    ? toolResult.content
    : (toolResult?.content ?? [])
        .filter((part) => part.type === "text")
        .map((part) => part.text)
        .join("\n");
