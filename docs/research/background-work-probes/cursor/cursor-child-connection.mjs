// PROTOTYPE, not for a pull request. The connection of the probe adapter to
// the child program (`cursor-sdk-child.mjs`), and the child of the thread.
//
// - the process: `sandbox.process.spawn`, which has an open stdin in the
//   published `@tanstack/ai-sandbox`. The adapter splits the lines itself.
// - the lines: JSON-RPC 2.0, as `codex app-server` and MCP use on stdio.
// - the API key: in the params of `open`, on stdin. Not in the environment
//   of the child, and not on its command line.
// - The child lives for the thread. The adapter object keeps the connection,
//   and it reads the connection BETWEEN turns: a `background` notice of the
//   child comes when no `chat()` call runs.
// - `closeAll()`: the end of the thread.
import { appendFileSync } from "node:fs";

import { ASK_PERSON } from "./cursor-child-tools.mjs";

/** How long the child gets to end after `close` or the end of stdin, before a kill. */
const EXIT_GRACE_MS = 5000;

export const isRecord = (value) => typeof value === "object" && value !== null;
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const now = () => Date.now();

/** A line for the log. It has no API key and no bearer token. */
function safe(message) {
  if (!isRecord(message) || message.method !== "open") return message;
  const { apiKey, mcpServers, ...params } = message.params ?? {};
  return {
    ...message,
    params: {
      ...params,
      ...(apiKey ? { apiKey: "(not logged)" } : {}),
      ...(mcpServers ? { mcpServers: Object.keys(mcpServers) } : {}),
    },
  };
}

/**
 * One child process of the sandbox, and JSON-RPC on its stdio. The read of
 * the process does not depend on a consumer.
 */
async function openConnection(sandbox, { command, env, wire }) {
  const handle = await sandbox.process.spawn(command, env ? { env } : {});
  let nextId = 1;
  const pending = new Map();
  let stdinEnded = false;
  let ended = false;
  let killTimer;
  let resolveClosed;
  const closed = new Promise((resolve) => {
    resolveClosed = resolve;
  });
  const send = (message) => {
    if (stdinEnded || ended) return Promise.reject(new Error("The stdin of the child is closed."));
    wire("out", safe(message));
    return handle.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  };
  const connection = {
    pid: handle.pid,
    onNotification: undefined,
    onRequest: undefined,
    onClose: undefined,
    closed,
    get isClosed() {
      return ended || stdinEnded;
    },
    call: (method, params) =>
      new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject, method });
        send({ id, method, params }).catch((error) => {
          pending.delete(id);
          reject(error);
        });
      }),
    respond: (id, result) => send({ id, result }).catch(() => undefined),
    refuse: (id, message) => send({ id, error: { code: -32000, message } }).catch(() => undefined),
    /** The end of stdin stops the child. A kill comes after a grace time. */
    end() {
      if (stdinEnded || ended) return;
      stdinEnded = true;
      // Not awaited: after a kill the `end()` of a provider can stay open.
      void handle.stdin.end().catch(() => undefined);
      killTimer ??= setTimeout(() => void handle.kill("SIGKILL").catch(() => undefined), EXIT_GRACE_MS);
    },
    kill: () => handle.kill("SIGKILL").catch(() => undefined),
  };
  const onMessage = (message) => {
    if (!isRecord(message)) return;
    wire("in", message);
    const hasId = message.id !== undefined && message.id !== null;
    if (hasId && typeof message.method === "string") {
      const answer = connection.onRequest;
      if (!answer) {
        void connection.refuse(message.id, "No turn is in progress.");
        return;
      }
      Promise.resolve()
        .then(() => answer(message))
        .then(
          (result) => connection.respond(message.id, result),
          (error) => connection.refuse(message.id, error?.message ?? "The adapter failed to answer."),
        );
      return;
    }
    if (hasId) {
      const waiter = pending.get(message.id);
      if (!waiter) return;
      pending.delete(message.id);
      if (message.error) {
        waiter.reject(
          Object.assign(new Error(`${waiter.method}: ${message.error.message}`), { rpc: message.error }),
        );
      } else waiter.resolve(message.result);
      return;
    }
    if (typeof message.method === "string") connection.onNotification?.(message);
  };
  void (async () => {
    let buffer = "";
    try {
      for await (const chunk of handle.stdout) {
        buffer += chunk;
        for (let at = buffer.indexOf("\n"); at >= 0; at = buffer.indexOf("\n")) {
          const line = buffer.slice(0, at).trim();
          buffer = buffer.slice(at + 1);
          if (line === "") continue;
          let message;
          try {
            message = JSON.parse(line);
          } catch {
            wire("non-json", line.slice(0, 300));
            continue;
          }
          onMessage(message);
        }
      }
    } catch (error) {
      wire("read-error", String(error));
    } finally {
      ended = true;
      clearTimeout(killTimer);
      for (const waiter of pending.values()) waiter.reject(new Error("The child process ended."));
      pending.clear();
      wire("end", { pid: handle.pid });
      connection.onClose?.();
      resolveClosed();
    }
  })();
  void (async () => {
    for await (const chunk of handle.stderr) wire("stderr", String(chunk).slice(0, 500));
  })().catch(() => undefined);
  return connection;
}

/**
 * The part of the adapter object that keeps the child of the thread:
 * `openChild` (start, or resume of the SDK agent in a new child) and
 * `closeAll`. `nodeHttpBridgeProvisioner` is from `@tanstack/ai-sandbox`.
 */
export const withChildConnection = (Base, { nodeHttpBridgeProvisioner }) =>
  class extends Base {
    /** The open child of the thread. */
    connection;
    /** The tool bridge of the open child (`toolRoute: 'mcp'`). */
    bridge;
    /** The SDK agent of the thread. A new child resumes it. */
    agentId;

    wire(direction, message) {
      const { wireLog } = this.adapterConfig;
      if (wireLog) appendFileSync(wireLog, `${JSON.stringify({ at: now(), direction, message })}\n`);
    }

    /** Stop the child of the thread. */
    async closeAll() {
      const connection = this.connection;
      const bridge = this.bridge;
      this.connection = undefined;
      this.bridge = undefined;
      if (connection && !connection.isClosed) {
        this.endReason = "closed by the adapter";
        await Promise.race([connection.call("close").catch(() => undefined), sleep(EXIT_GRACE_MS)]);
        connection.end();
        await connection.closed;
      }
      await bridge?.close().catch(() => undefined);
    }

    /** Start the child of the thread. A second child resumes the SDK agent. */
    async openChild({ sandbox, tools, threadId, context, call }) {
      const config = this.adapterConfig;
      const custom = [
        ...(config.askTool ? [ASK_PERSON] : []),
        ...(config.toolRoute === "custom"
          ? tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))
          : []),
      ];
      let bridge;
      if (config.toolRoute === "mcp" && tools.length > 0) {
        bridge = await nodeHttpBridgeProvisioner.provision(tools, {
          provider: sandbox.provider,
          threadId,
          context,
        });
        this.note({ event: "bridge.open", name: bridge.name, url: bridge.url });
      }
      const startedAt = now();
      const connection = await openConnection(sandbox, {
        command: config.command,
        env: config.env,
        wire: (direction, message) => this.wire(direction, message),
      });
      // The handlers of the connection live as long as the child, not as long as a turn.
      connection.onNotification = (message) => {
        if (message.method === "background") this.onBackground(message.params);
        else if (message.method === "hook") this.note({ event: "hook", ...message.params });
        else this.turn?.onNotification(message);
      };
      connection.onRequest = (message) => {
        if (!this.turn) throw new Error("No turn is in progress.");
        return this.turn.onRequest(message);
      };
      connection.onClose = () => {
        if (this.connection === connection) this.connection = undefined;
        this.onProcessEnd(this.endReason ?? "the child process ended");
        this.endReason = undefined;
        this.turn?.onClose();
      };
      const resumes = this.agentId !== undefined;
      const opened = await connection.call("open", {
        ...(config.apiKey ? { apiKey: config.apiKey } : {}),
        ...(config.model ? { model: config.model } : {}),
        ...(config.sdk ? { sdk: config.sdk } : {}),
        ...(config.sandbox ? { sandbox: true } : {}),
        ...(config.backgroundHook ? { backgroundHook: true } : {}),
        ...(config.keepShells === false ? { keepShells: false } : {}),
        ...(config.stopShellsOnExit === false ? { stopShellsOnExit: false } : {}),
        storeDir: config.storeDir,
        tools: custom,
        ...(bridge
          ? {
              mcpServers: {
                [bridge.name]: {
                  type: "http",
                  url: bridge.url,
                  headers: { Authorization: `Bearer ${bridge.token}` },
                },
              },
            }
          : {}),
        ...(resumes ? { agentId: this.agentId } : {}),
      });
      this.agentId = opened.agentId;
      this.note({
        event: "child.open",
        call,
        pid: connection.pid,
        how: opened.how,
        agentId: opened.agentId,
        openMs: now() - startedAt,
        facts: opened.facts,
        customTools: custom.map((tool) => tool.name),
        bridgeTools: bridge ? tools.map((tool) => tool.name) : [],
      });
      this.connection = connection;
      await this.bridge?.close().catch(() => undefined);
      this.bridge = bridge;
      return connection;
    }
  };
