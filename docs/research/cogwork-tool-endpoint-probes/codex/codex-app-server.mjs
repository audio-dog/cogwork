// PROTOTYPE, not for a pull request. One `codex app-server` process, and JSON-RPC on its stdio (one
// JSON object on each line, with no `jsonrpc` field). It starts no session of
// `@tanstack/ai-harness`: each result of this driver is "ran, with no session".
import { spawn } from "node:child_process";

/** How long the app-server gets to end after its stdin ends, before a kill. */
const EXIT_GRACE_MS = 5000;

const isRecord = (value) => typeof value === "object" && value !== null;

/**
 * Start `command` and speak JSON-RPC with it. `wire(direction, message)` gets each message.
 * `onNotification` and `onServerRequest` are the handlers of the owner. A server request with no
 * handler gets the JSON-RPC error -32601.
 */
export function openAppServer({ command, cwd, env, wire }) {
  const child = spawn(command, ["app-server"], { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
  let nextId = 1;
  const pending = new Map();
  let ended = false;
  let stdinEnded = false;
  const stderr = [];
  const closed = new Promise((done) =>
    child.once("exit", (code, signal) => {
      ended = true;
      for (const waiter of pending.values())
        waiter.reject(new Error(`The app-server ended (${waiter.method}).`));
      pending.clear();
      done({ code, signal });
    }),
  );
  const send = (message) => {
    if (ended || stdinEnded) return Promise.reject(new Error("The app-server stdin is closed."));
    wire("out", message);
    return new Promise((done, failed) =>
      child.stdin.write(`${JSON.stringify(message)}\n`, (error) => (error ? failed(error) : done())),
    );
  };
  const connection = {
    pid: child.pid,
    stderr,
    onNotification: undefined,
    onServerRequest: undefined,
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
    notify: (method) => send({ method }),
    respond: (id, result) => send({ id, result }).catch(() => undefined),
    refuse: (id, message) => send({ id, error: { code: -32601, message } }).catch(() => undefined),
    /** The end of stdin stops the app-server. A kill comes after a grace time. */
    async end() {
      if (!ended && !stdinEnded) {
        stdinEnded = true;
        child.stdin.end();
        const timer = setTimeout(() => child.kill("SIGKILL"), EXIT_GRACE_MS);
        await closed;
        clearTimeout(timer);
      }
      return closed;
    },
  };
  const onMessage = (message) => {
    if (!isRecord(message)) return;
    wire("in", message);
    const hasId = message.id !== undefined && message.id !== null;
    if (hasId && typeof message.method === "string") {
      const answer = connection.onServerRequest;
      if (!answer) return void connection.refuse(message.id, "The probe has no handler.");
      return void Promise.resolve(answer(message)).catch(() =>
        connection.refuse(message.id, "The probe failed to answer."),
      );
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
  let buffer = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => {
    buffer += chunk;
    for (let end = buffer.indexOf("\n"); end >= 0; end = buffer.indexOf("\n")) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (line === "") continue;
      try {
        onMessage(JSON.parse(line));
      } catch (error) {
        wire("non-json", `${line.slice(0, 300)} (${error})`);
      }
    }
  });
  child.stderr.setEncoding("utf8").on("data", (chunk) => {
    stderr.push(chunk);
    wire("stderr", chunk.trim());
  });
  return connection;
}
