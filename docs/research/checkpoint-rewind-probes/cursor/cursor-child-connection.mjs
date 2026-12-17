// PROTOTYPE, not for a pull request. The connection of the probe adapter to
// the child program (`cursor-sdk-child.mjs`), and the child of one Session.
// It is `cursor-child-connection.mjs` of the probes of issue 1718, cut down:
// no custom tool, no tool bridge, no background list.
//
// - the process: `sandbox.process.spawn`. The adapter splits the lines itself.
// - the lines: JSON-RPC 2.0.
// - the API key: in the params of `open`, on stdin. Not in the environment
//   of the child, and not on its command line.
// - The child lives for the Session. The adapter object keeps the connection.
// - `closeAll()`: the end of the Session.
import { appendFileSync } from "node:fs";

/** How long the child gets to end after `close` or the end of stdin, before a kill. */
const EXIT_GRACE_MS = 5000;

const isRecord = (value) => typeof value === "object" && value !== null;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const now = () => Date.now();

/** A line for the log. It has no API key. */
function safe(message) {
  if (!isRecord(message) || message.method !== "open") return message;
  const { apiKey, ...params } = message.params ?? {};
  return { ...message, params: { ...params, ...(apiKey ? { apiKey: "(not logged)" } : {}) } };
}

/** One child process of the sandbox, and JSON-RPC on its stdio. */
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
    /** The end of stdin stops the child. A kill comes after a grace time. */
    end() {
      if (stdinEnded || ended) return;
      stdinEnded = true;
      void handle.stdin.end().catch(() => undefined);
      killTimer ??= setTimeout(() => void handle.kill("SIGKILL").catch(() => undefined), EXIT_GRACE_MS);
    },
    kill: () => handle.kill("SIGKILL").catch(() => undefined),
  };
  const onMessage = (message) => {
    if (!isRecord(message)) return;
    wire("in", message);
    const hasId = message.id !== undefined && message.id !== null;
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
 * The part of the adapter object that keeps the child of the Session:
 * `openChild` (`Agent.create`, or `Agent.resume` when `config.agentId` is
 * set) and `closeAll`.
 */
export const withChildConnection = (Base) =>
  class extends Base {
    /** The open child of the Session. */
    connection;
    /** The SDK agent of the Session. A new child resumes it. */
    agentId;

    /** One line of the probe log (`config.probeLog`), and `config.onNote`. */
    note(entry) {
      const { probeLog, onNote } = this.adapterConfig;
      if (probeLog) appendFileSync(probeLog, `${JSON.stringify({ at: now(), ...entry })}\n`);
      onNote?.(entry);
    }
    wire(direction, message) {
      const { wireLog } = this.adapterConfig;
      if (wireLog) appendFileSync(wireLog, `${JSON.stringify({ at: now(), direction, message })}\n`);
    }

    /** Stop the child of the Session. The child calls `agent.close()`. */
    async closeAll() {
      const connection = this.connection;
      this.connection = undefined;
      if (connection && !connection.isClosed) {
        await Promise.race([connection.call("close").catch(() => undefined), sleep(EXIT_GRACE_MS)]);
        connection.end();
        await connection.closed;
      }
    }

    /** Start the child of the Session, and make or resume the SDK agent. */
    async openChild({ sandbox, call }) {
      const config = this.adapterConfig;
      const startedAt = now();
      const connection = await openConnection(sandbox, {
        command: config.command,
        env: config.env,
        wire: (direction, message) => this.wire(direction, message),
      });
      connection.onNotification = (message) => this.turn?.onNotification(message);
      connection.onClose = () => {
        if (this.connection === connection) this.connection = undefined;
        this.turn?.onClose();
      };
      const agentId = this.agentId ?? config.agentId;
      const opened = await connection.call("open", {
        ...(config.apiKey ? { apiKey: config.apiKey } : {}),
        ...(config.model ? { model: config.model } : {}),
        ...(config.sdk ? { sdk: config.sdk } : {}),
        ...(config.name ? { name: config.name } : {}),
        storeDir: config.storeDir,
        ...(agentId ? { agentId } : {}),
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
      });
      this.connection = connection;
      return connection;
    }
  };
