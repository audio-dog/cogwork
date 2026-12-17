// PROTOTYPE for issue 1748, not for main.
//
// One `codex app-server` process and JSON-RPC on its stdio: one JSON object on
// each line. The two Codex scripts of this folder use it.
import { execFileSync, spawn } from "node:child_process";
import { createInterface } from "node:readline";

/** The resident memory, in MB, of one process. */
export function memoryMb(pid) {
  try {
    const rss = execFileSync("ps", ["-o", "rss=", "-p", String(pid)], { encoding: "utf8" }).trim();
    return Math.round(Number(rss) / 1024);
  } catch {
    return null;
  }
}

/**
 * Start the app-server. `onNotification` gets each message that has a method
 * and no id. A message with a method and an id is a request of the server:
 * this prototype answers it with an error, because no case needs one.
 */
export function startAppServer({ codex = "codex", env = process.env, onNotification = () => {} } = {}) {
  const child = spawn(codex, ["app-server"], { env, stdio: ["pipe", "pipe", "pipe"] });
  const stderr = [];
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => stderr.push(chunk.trim().slice(0, 400)));
  const exited = new Promise((resolve) => child.once("exit", (code, signal) => resolve({ code, signal })));
  const waiting = new Map();
  let nextId = 1;
  createInterface({ input: child.stdout }).on("line", (line) => {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      stderr.push(`not JSON on stdout: ${line.slice(0, 200)}`);
      return;
    }
    if (message.method !== undefined && message.id !== undefined) {
      child.stdin.write(
        `${JSON.stringify({ id: message.id, error: { code: -32601, message: "The prototype answers no request." } })}\n`,
      );
      onNotification({ ...message, serverRequest: true });
      return;
    }
    if (message.method !== undefined) {
      onNotification(message);
      return;
    }
    const waiter = waiting.get(message.id);
    if (waiter === undefined) return;
    waiting.delete(message.id);
    if (message.error !== undefined)
      waiter.reject(Object.assign(new Error(message.error.message), { rpc: message.error }));
    else waiter.resolve(message.result);
  });
  const call = (method, params, timeoutMs = 30_000) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        waiting.delete(id);
        reject(new Error(`No answer to ${method} in ${timeoutMs} ms.`));
      }, timeoutMs);
      waiting.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      child.stdin.write(`${JSON.stringify({ id, method, ...(params === undefined ? {} : { params }) })}\n`);
    });
  const notify = (method, params) =>
    child.stdin.write(`${JSON.stringify({ method, ...(params === undefined ? {} : { params }) })}\n`);
  const initialize = async () => {
    const result = await call("initialize", {
      clientInfo: { name: "cogwork_prototype_1748", title: "Cogwork prototype 1748", version: "0.0.0" },
    });
    notify("initialized");
    return result;
  };
  /** The end of stdin stops the app-server. A kill comes after 5 seconds. */
  const stop = async () => {
    child.stdin.end();
    const timer = setTimeout(() => child.kill("SIGKILL"), 5000);
    const exit = await exited;
    clearTimeout(timer);
    return exit;
  };
  return { pid: child.pid, call, notify, initialize, stop, stderr };
}
