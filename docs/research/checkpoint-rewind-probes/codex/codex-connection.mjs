// PROTOTYPE, not for a pull request. One `codex app-server` process of the
// sandbox, and JSON-RPC on its stdio (one JSON object on each line). A part
// of the probe adapter `codex-probe-adapter.mjs`.

import { appendFileSync } from "node:fs";

/** How long the app-server gets to end after its stdin ends, before a kill. */
export const EXIT_GRACE_MS = 5000;
/** How long `turn/interrupt` gets before the stdin ends. */
export const INTERRUPT_GRACE_MS = 2000;

export const isRecord = (value) => typeof value === "object" && value !== null;
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  promise.catch(() => undefined);
  return { promise, resolve, reject };
}

/** The log of each JSON-RPC message of a connection, in `config.wireLog`. */
export const wireOf = (config) => (direction, message) => {
  if (!config.wireLog) return;
  // No token goes into the log. The `config` of the thread stays, with
  // no bearer token.
  const safe =
    isRecord(message) && message.method === "account/chatgptAuthTokens/refresh"
      ? { method: message.method, id: message.id }
      : message;
  appendFileSync(
    config.wireLog,
    `${JSON.stringify({ at: Date.now(), direction, message: safe }).replace(
      /Bearer [0-9a-zA-Z._-]+/g,
      "Bearer (not logged)",
    )}\n`,
  );
};

/**
 * One `codex app-server` process of the sandbox, and JSON-RPC on its stdio.
 * The read of the process does not depend on a consumer.
 */
export async function openConnection(sandbox, { command, cwd, env, wire }) {
  const handle = await sandbox.process.spawn(command, {
    ...(cwd ? { cwd } : {}),
    ...(env ? { env } : {}),
  });
  let nextId = 1;
  const pending = new Map();
  let stdinEnded = false;
  let ended = false;
  let killTimer;
  const closed = deferred();
  const send = (message) => {
    if (stdinEnded || ended) {
      return Promise.reject(new Error("The app-server stdin is closed."));
    }
    wire("out", message);
    return handle.stdin.write(`${JSON.stringify(message)}\n`);
  };
  const connection = {
    pid: handle.pid,
    /** The Codex threads that this process has in memory. */
    loaded: new Set(),
    onNotification: undefined,
    onServerRequest: undefined,
    onClose: undefined,
    /** Gets each message of the server, for the life of the process. */
    observe: undefined,
    /** Called one time when the process ended, before `onClose`. */
    observeClose: undefined,
    /** A server request that comes while no turn runs. */
    onIdleRequest: undefined,
    /** Stop the process with a signal. */
    kill: (signal) => handle.kill(signal).catch(() => undefined),
    closed: closed.promise,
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
    end() {
      if (stdinEnded || ended) return;
      stdinEnded = true;
      // Not awaited: after a kill the `end()` of a provider can stay open.
      void handle.stdin.end().catch(() => undefined);
      killTimer ??= setTimeout(() => void handle.kill("SIGKILL").catch(() => undefined), EXIT_GRACE_MS);
    },
  };
  const onMessage = (message) => {
    if (!isRecord(message)) return;
    wire("in", message);
    try {
      connection.observe?.(message);
    } catch (error) {
      wire("observe-error", String(error?.stack ?? error));
    }
    const hasId = message.id !== undefined && message.id !== null;
    if (hasId && typeof message.method === "string") {
      const answer = connection.onServerRequest;
      if (!answer) {
        // No turn runs. The owner of the process decides.
        const idle = connection.onIdleRequest?.(message);
        if (idle === undefined) {
          void connection.refuse(message.id, "No turn is in progress.");
        } else {
          void Promise.resolve(idle).then(
            (result) => connection.respond(message.id, result),
            () => connection.refuse(message.id, "The probe failed to answer."),
          );
        }
        return;
      }
      void Promise.resolve(answer(message)).catch(() =>
        connection.refuse(message.id, "The probe failed to answer."),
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
      for (const waiter of pending.values()) {
        waiter.reject(new Error("The app-server ended."));
      }
      pending.clear();
      wire("end", { pid: handle.pid });
      try {
        connection.observeClose?.();
      } catch (error) {
        wire("observe-error", String(error?.stack ?? error));
      }
      connection.onClose?.();
      closed.resolve();
    }
  })();
  void (async () => {
    for await (const chunk of handle.stderr) {
      wire("stderr", String(chunk).slice(0, 500));
    }
  })().catch(() => undefined);
  return connection;
}
