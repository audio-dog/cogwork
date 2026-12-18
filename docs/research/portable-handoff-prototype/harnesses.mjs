// PROTOTYPE for cogwork issue 1744. Not for main.
//
// One small driver for each Harness. Each one gives the same shape:
//
//   const session = await open({ cwd, ... })
//   const turn = await session.turn("the prompt")
//   turn.text      the reply
//   turn.items     the items of the turn, in the shape of `selection.ts`
//   turn.usage     the tokens that the Harness reports
//   turn.error     set when the turn failed; the turn does not throw
//   session.native the native handle of the native conversation
//
// A driver has no retry and no deadline of its own: `withDeadline` of
// `lib.mjs` bounds each call of a case script.
import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";

const errorOf = (error) => ({
  name: error?.name ?? "Error",
  message: error?.message ?? String(error),
  ...(error?.code === undefined ? {} : { code: String(error.code) }),
  ...(error?.rpc === undefined ? {} : { rpc: error.rpc }),
});

function wireLog(file) {
  if (file === undefined) return () => {};
  mkdirSync(dirname(file), { recursive: true });
  return (direction, message) => {
    appendFileSync(
      file,
      `${JSON.stringify({ direction, message }, (_key, value) => (typeof value === "bigint" ? value.toString() : value))}\n`,
    );
  };
}

// ---------------------------------------------------------------------------
// Claude Code, on the Claude Agent SDK. One `query` for each turn.
// ---------------------------------------------------------------------------

const GATEWAY_KEYS = [
  "ANTHROPIC_BASE_URL",
  "ANTHROPIC_AUTH_TOKEN",
  "ANTHROPIC_CUSTOM_HEADERS",
  "CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY",
  "CLAUDE_CODE_GATEWAY_HINT_HEADERS",
];

// With PROTOTYPE_CLAUDE_GATEWAY=1, the gateway of the user settings carries the model calls.
// The setting sources stay empty, so no other setting of the person applies.
function gatewayEnvironment() {
  if (process.env.PROTOTYPE_CLAUDE_GATEWAY !== "1") return {};
  const settings = JSON.parse(readFileSync(join(homedir(), ".claude", "settings.json"), "utf8"));
  return Object.fromEntries(
    GATEWAY_KEYS.flatMap((key) => (settings.env?.[key] === undefined ? [] : [[key, settings.env[key]]])),
  );
}

export async function openClaude({
  cwd,
  model = process.env.PROTOTYPE_CLAUDE_MODEL ?? "sonnet",
  native,
  mcpServers,
  log,
  options = {},
}) {
  const sdk = await import("@anthropic-ai/claude-agent-sdk");
  const wire = wireLog(log);
  let sessionId = native;
  return {
    harness: "claude-code",
    sdk,
    get native() {
      return sessionId;
    },
    set native(value) {
      sessionId = value;
    },
    async turn(prompt, { images, turnOptions = {} } = {}) {
      const items = [];
      const commands = new Map();
      const messageIds = [];
      const toolCalls = [];
      let text = "";
      let result;
      let init;
      const input =
        images === undefined
          ? prompt
          : (async function* () {
              yield {
                type: "user",
                session_id: sessionId ?? "",
                parent_tool_use_id: null,
                message: {
                  role: "user",
                  content: [
                    ...images.map((image) => ({
                      type: "image",
                      source: { type: "base64", media_type: image.mimeType, data: image.data },
                    })),
                    { type: "text", text: prompt },
                  ],
                },
              };
            })();
      try {
        const stream = sdk.query({
          prompt: input,
          options: {
            cwd,
            model,
            permissionMode: "bypassPermissions",
            allowDangerouslySkipPermissions: true,
            // No settings of the person, no CLAUDE.md, no MCP server of the person.
            settingSources: [],
            env: { ...process.env, ...gatewayEnvironment() },
            ...(sessionId === undefined ? {} : { resume: sessionId }),
            ...(mcpServers === undefined ? {} : { mcpServers }),
            ...options,
            ...turnOptions,
          },
        });
        for await (const message of stream) {
          wire("in", message);
          if (message.type === "system" && message.subtype === "init") init = message;
          if (message.type === "assistant") {
            messageIds.push({ role: "assistant", uuid: message.uuid });
            for (const block of message.message.content ?? []) {
              if (block.type === "text") text += block.text;
              if (block.type === "tool_use") {
                toolCalls.push({ id: block.id, name: block.name, input: block.input });
                if (block.name === "Bash") commands.set(block.id, block.input?.command ?? "");
                if (block.name === "Write" || block.name === "Edit") {
                  items.push({ kind: "file_change", paths: [block.input?.file_path ?? ""] });
                }
              }
            }
          }
          if (message.type === "user") {
            if (message.uuid) messageIds.push({ role: "user", uuid: message.uuid });
            const content = Array.isArray(message.message?.content) ? message.message.content : [];
            for (const block of content) {
              if (block.type !== "tool_result") continue;
              const call = toolCalls.find((candidate) => candidate.id === block.tool_use_id);
              const output = Array.isArray(block.content)
                ? block.content.map((part) => (part.type === "text" ? part.text : `[${part.type}]`)).join("")
                : String(block.content ?? "");
              if (call)
                call.result = {
                  output: output.slice(0, 4_000),
                  isError: block.is_error === true,
                  kinds: Array.isArray(block.content) ? block.content.map((part) => part.type) : ["text"],
                };
              if (commands.has(block.tool_use_id)) {
                items.push({
                  kind: "command",
                  command: commands.get(block.tool_use_id),
                  exitCode: block.is_error ? 1 : 0,
                  output,
                });
              }
            }
          }
          if (message.type === "result") result = message;
        }
      } catch (error) {
        return {
          text,
          items,
          toolCalls,
          error: { ...errorOf(error), thrown: true },
          result,
          messageIds,
          init,
        };
      }
      if (result?.session_id) sessionId = result.session_id;
      const modelUsage = Object.values(result?.modelUsage ?? {});
      const usage = result?.usage && {
        inputTokens: result.usage.input_tokens,
        cacheCreationTokens: result.usage.cache_creation_input_tokens,
        cacheReadTokens: result.usage.cache_read_input_tokens,
        outputTokens: result.usage.output_tokens,
        contextWindow: modelUsage[0]?.contextWindow,
        modelCalls: result.num_turns,
      };
      if (text !== "") items.push({ kind: "assistant_message", text });
      return {
        text: text || result?.result || "",
        items,
        toolCalls,
        usage,
        messageIds,
        model: init?.model,
        version: init?.claude_code_version,
        result,
        ...(result?.is_error || result?.subtype !== "success"
          ? {
              error: {
                name: result?.subtype ?? "no_result",
                message: String(result?.result ?? result?.errors?.join("; ") ?? "The turn has no result."),
                thrown: false,
              },
            }
          : {}),
      };
    },
    async close() {},
  };
}

// ---------------------------------------------------------------------------
// Codex, on `codex app-server`: JSON-RPC, one JSON object on each line of stdio.
// ---------------------------------------------------------------------------

export async function openCodex({
  cwd,
  model,
  native,
  fork,
  experimentalApi = false,
  config,
  sandbox = "workspace-write",
  log,
  env,
  extraArgs = [],
}) {
  const wire = wireLog(log);
  const child = spawn("codex", ["app-server", ...extraArgs], {
    cwd,
    env: { ...process.env, ...env },
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr = (stderr + chunk).slice(-4_000);
  });
  let nextId = 1;
  const pending = new Map();
  let onNotification = () => {};
  let exited;
  const exit = new Promise((resolve) =>
    child.on("exit", (code, signal) => {
      exited = { code, signal };
      for (const waiter of pending.values())
        waiter.reject(
          Object.assign(new Error(`codex app-server ended: ${code ?? signal}`), { code: "process_ended" }),
        );
      pending.clear();
      resolve(exited);
    }),
  );
  const send = (message) => {
    wire("out", message);
    child.stdin.write(`${JSON.stringify(message)}\n`);
  };
  const call = (method, params) =>
    new Promise((resolve, reject) => {
      if (exited)
        return reject(Object.assign(new Error("codex app-server ended"), { code: "process_ended" }));
      const id = nextId++;
      pending.set(id, { resolve, reject, method });
      send({ id, method, params });
    });
  createInterface({ input: child.stdout, crlfDelay: Infinity }).on("line", (line) => {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    wire("in", message);
    const hasId = message.id !== undefined && message.id !== null;
    if (hasId && typeof message.method === "string") {
      // A request of the server: an approval. The cases here need none.
      send({ id: message.id, error: { code: -32601, message: "The prototype answers no request." } });
      return;
    }
    if (hasId) {
      const waiter = pending.get(message.id);
      if (!waiter) return;
      pending.delete(message.id);
      if (message.error)
        waiter.reject(
          Object.assign(new Error(`${waiter.method}: ${message.error.message}`), { rpc: message.error }),
        );
      else waiter.resolve(message.result);
      return;
    }
    onNotification(message);
  });

  const initialize = await call("initialize", {
    clientInfo: { name: "cogwork-handoff-prototype", title: "Cogwork handoff prototype", version: "0.0.0" },
    capabilities: experimentalApi ? { experimentalApi: true } : null,
  });
  send({ method: "initialized" });
  const common = {
    cwd,
    approvalPolicy: "never",
    sandbox,
    ...(model === undefined ? {} : { model }),
    ...(config === undefined ? {} : { config }),
  };
  let threadId;
  let opened;
  let openError;
  try {
    if (fork !== undefined)
      opened = await call("thread/fork", {
        threadId: fork.threadId,
        ...(fork.lastTurnId ? { lastTurnId: fork.lastTurnId } : {}),
        ...common,
      });
    else if (native !== undefined) opened = await call("thread/resume", { threadId: native, ...common });
    else opened = await call("thread/start", common);
    threadId = opened.thread.id;
  } catch (error) {
    openError = errorOf(error);
  }

  return {
    harness: "codex",
    initialize,
    opened,
    openError,
    call,
    get native() {
      return threadId;
    },
    get stderr() {
      return stderr;
    },
    get exited() {
      return exited;
    },
    child,
    async turn(prompt, { images } = {}) {
      const items = [];
      const rawItems = [];
      let text = "";
      let usage;
      let failure;
      const done = new Promise((resolve) => {
        onNotification = (message) => {
          const params = message.params ?? {};
          if (message.method === "item/completed") {
            const item = params.item ?? {};
            rawItems.push(item);
            if (item.type === "agentMessage") text += (text === "" ? "" : "\n") + (item.text ?? "");
            if (item.type === "commandExecution") {
              items.push({
                kind: "command",
                command: item.command,
                exitCode: item.exitCode ?? null,
                output: item.aggregatedOutput ?? "",
              });
            }
            if (item.type === "fileChange") {
              items.push({ kind: "file_change", paths: (item.changes ?? []).map((change) => change.path) });
            }
          }
          if (message.method === "thread/tokenUsage/updated") usage = params.tokenUsage;
          if (message.method === "error") failure = params.error ?? params;
          if (message.method === "turn/completed") resolve(params.turn);
        };
      });
      let started;
      try {
        started = await call("turn/start", {
          threadId,
          input: [
            ...(images ?? []).map((image) => ({ type: "localImage", path: image.path })),
            { type: "text", text: prompt, text_elements: [] },
          ],
        });
      } catch (error) {
        return { text, items, error: { ...errorOf(error), thrown: true } };
      }
      const turn = await Promise.race([done, exit.then(() => undefined)]);
      onNotification = () => {};
      if (text !== "") items.push({ kind: "assistant_message", text });
      return {
        text,
        items,
        rawItems,
        turnId: started.turn?.id,
        toolCalls: rawItems.filter((item) => item.type === "mcpToolCall" || item.type === "dynamicToolCall"),
        usage: usage && {
          inputTokens: usage.last?.inputTokens,
          cachedInputTokens: usage.last?.cachedInputTokens,
          outputTokens: usage.last?.outputTokens,
          totalInputTokens: usage.total?.inputTokens,
          contextWindow: usage.modelContextWindow,
        },
        model: opened?.model,
        ...(turn === undefined
          ? {
              error: {
                name: "process_ended",
                message: `codex app-server ended: ${JSON.stringify(exited)}`,
                stderr,
              },
            }
          : turn.status !== "completed"
            ? { error: { name: turn.status, message: JSON.stringify(turn.error ?? failure ?? null) } }
            : {}),
      };
    },
    async close() {
      if (exited) return;
      child.stdin.end();
      const timer = setTimeout(() => child.kill("SIGKILL"), 3_000);
      await exit;
      clearTimeout(timer);
    },
  };
}

// ---------------------------------------------------------------------------
// Cursor, on `@cursor/sdk`. The SDK runs the agent loop in this process.
// ---------------------------------------------------------------------------

const CURSOR_SIGN_IN_FILE = join(homedir(), ".cogwork-probe", "cursor-sdk", "sign-in.json");

/** The credential of the earlier probe of the Cursor SDK. It is never printed. */
async function cursorApiKey(sdk) {
  const fromEnvironment = process.env.CURSOR_API_KEY?.trim();
  if (fromEnvironment) return fromEnvironment;
  const stored = await new sdk.FileCredentialStore(CURSOR_SIGN_IN_FILE).load();
  if (!stored || (stored.apiKeyExpiresAtMs !== undefined && stored.apiKeyExpiresAtMs <= Date.now())) {
    throw new Error("No Cursor credential. Run `node cursor-credential.mjs sign-in` of the earlier probe.");
  }
  return stored.apiKey;
}

export async function openCursor({
  cwd,
  storeDir,
  model = "default",
  native,
  mcpServers,
  customTools,
  sandbox = false,
  log,
}) {
  const sdk = await import("@cursor/sdk");
  const wire = wireLog(log);
  const apiKey = await cursorApiKey(sdk);
  const options = {
    apiKey,
    model: { id: model },
    name: "portable handoff prototype",
    local: {
      cwd,
      store: new sdk.JsonlLocalAgentStore(storeDir),
      // No ambient Cursor settings, hooks, rules, or MCP servers.
      settingSources: [],
      sandboxOptions: { enabled: sandbox },
      autoReview: false,
      ...(customTools === undefined ? {} : { customTools }),
    },
    ...(mcpServers === undefined ? {} : { mcpServers }),
  };
  let agent;
  let openError;
  try {
    agent = native === undefined ? await sdk.Agent.create(options) : await sdk.Agent.resume(native, options);
  } catch (error) {
    openError = {
      ...errorOf(error),
      class: error?.constructor?.name,
      isAgentNotFound: error instanceof sdk.AgentNotFoundError,
    };
  }
  return {
    harness: "cursor",
    sdk,
    agent,
    openError,
    get native() {
      return agent?.agentId;
    },
    async turn(prompt, { images } = {}) {
      const items = [];
      const toolCalls = [];
      let text = "";
      let usage;
      let result;
      try {
        const run = await agent.send(
          images === undefined
            ? prompt
            : {
                text: prompt,
                images: images.map((image) => ({ data: image.data, mimeType: image.mimeType })),
              },
          {
            onDelta: ({ update }) => {
              wire("in", update);
              if (update.type === "text-delta") text += update.text ?? "";
              if (update.type === "tool-call-completed") {
                toolCalls.push(update);
                const call = update.toolCall ?? {};
                const value = call.result?.value ?? {};
                if (call.type === "shell") {
                  items.push({
                    kind: "command",
                    command: call.args?.command ?? "",
                    exitCode: value.exitCode ?? null,
                    output: `${value.stdout ?? ""}${value.stderr ?? ""}`,
                  });
                }
                if (call.type === "edit" || call.type === "write" || call.type === "delete") {
                  items.push({
                    kind: "file_change",
                    paths: [call.args?.path ?? call.args?.filePath ?? call.args?.targetFile ?? ""],
                  });
                }
              }
              if (update.type === "turn-ended" && update.usage) {
                usage =
                  usage === undefined
                    ? { ...update.usage, modelCalls: 1 }
                    : {
                        ...update.usage,
                        inputTokens: usage.inputTokens + update.usage.inputTokens,
                        outputTokens: usage.outputTokens + update.usage.outputTokens,
                        modelCalls: usage.modelCalls + 1,
                      };
              }
            },
          },
        );
        result = await run.wait();
        wire("in", { type: "result", result: { ...result, error: result.error && errorOf(result.error) } });
      } catch (error) {
        return {
          text,
          items,
          toolCalls,
          error: { ...errorOf(error), class: error?.constructor?.name, thrown: true },
        };
      }
      if (text === "" && result.result) text = result.result;
      if (text !== "") items.push({ kind: "assistant_message", text });
      return {
        text,
        items,
        toolCalls,
        usage: usage ?? result.usage,
        model: result.model?.id ?? model,
        result: { status: result.status, durationMs: result.durationMs },
        ...(result.status === "finished"
          ? {}
          : {
              error: {
                name: result.status,
                message: result.error?.message ?? "The Cursor run did not finish.",
                code: result.error?.code,
              },
            }),
      };
    },
    async close() {
      try {
        await agent?.close();
      } catch {
        // The script ends anyway.
      }
    },
  };
}
