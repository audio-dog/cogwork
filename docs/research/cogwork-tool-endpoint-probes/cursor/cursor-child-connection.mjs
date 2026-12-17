// PROTOTYPE, not for a pull request. The connection of the adapter to the child program
// (`cursor-sdk-child.mjs`): one child process, and JSON-RPC 2.0 lines on its stdio.
//
// - The secrets go to the child in the params of `open`, on stdin. They are not in the environment
//   of the child and not on its command line.
// - `wire` gets each message for the log. `safe` removes each secret before that.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

/** How long the child gets to end after `close` or the end of stdin, before a kill. */
const EXIT_GRACE_MS = 5000;
const CHILD_PROGRAM = fileURLToPath(new URL("./cursor-sdk-child.mjs", import.meta.url));

const isRecord = (value) => typeof value === "object" && value !== null;
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A request for the log: no API key, and no header value of an MCP server entry. */
function safe(message) {
  if (!isRecord(message) || !isRecord(message.params)) return message;
  if (message.params.apiKey === undefined && message.params.mcpServers === undefined) return message;
  const { apiKey, mcpServers, ...params } = message.params ?? {};
  return {
    ...message,
    params: {
      ...params,
      ...(apiKey ? { apiKey: "(not logged)" } : {}),
      ...(mcpServers
        ? {
            mcpServers: Object.fromEntries(
              Object.entries(mcpServers).map(([name, server]) => [
                name,
                {
                  ...server,
                  headers: Object.fromEntries(
                    Object.entries(server.headers ?? {}).map(([header, value]) => [
                      header,
                      String(value).replace(/^(Bearer )?.*$/, "$1(token)"),
                    ]),
                  ),
                },
              ]),
            ),
          }
        : {}),
    },
  };
}

/**
 * Start one child and speak JSON-RPC on its stdio.
 * @param {{ cwd: string, wire: (direction: string, message: unknown) => void }} options
 */
export function openConnection({ cwd, wire }) {
  // The environment of the child has no Cursor API key.
  const { CURSOR_API_KEY: _key, ...env } = process.env;
  const child = spawn(process.execPath, [CHILD_PROGRAM], { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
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
    return new Promise((resolve, reject) => {
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`, (error) =>
        error ? reject(error) : resolve(),
      );
    });
  };
  const connection = {
    pid: child.pid,
    onNotification: undefined,
    onRequest: undefined,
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
      child.stdin.end();
      killTimer ??= setTimeout(() => child.kill("SIGKILL"), EXIT_GRACE_MS);
    },
    /** `close`, then the end of stdin, then a kill. */
    async close() {
      if (!connection.isClosed) {
        await Promise.race([connection.call("close").catch(() => undefined), sleep(EXIT_GRACE_MS)]);
        connection.end();
      }
      await closed;
    },
  };
  const onMessage = (message) => {
    if (!isRecord(message)) return;
    wire("in", message);
    const hasId = message.id !== undefined && message.id !== null;
    if (hasId && typeof message.method === "string") {
      const answer = connection.onRequest;
      if (!answer) {
        void connection.refuse(message.id, "The adapter has no handler for this request.");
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
  let buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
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
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => wire("stderr", String(chunk).slice(0, 600)));
  child.on("close", (code, signal) => {
    ended = true;
    clearTimeout(killTimer);
    for (const waiter of pending.values()) waiter.reject(new Error("The child process ended."));
    pending.clear();
    wire("end", { pid: child.pid, code, signal });
    resolveClosed();
  });
  return connection;
}
