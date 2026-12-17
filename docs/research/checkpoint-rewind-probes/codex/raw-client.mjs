// PROTOTYPE, not for a pull request. A raw client of `codex app-server` with
// NO `@tanstack/ai-harness` session: one process, JSON-RPC on its stdio. The
// raw scripts use it to read a fact of the protocol. Each result from it has
// the label "ran, with no session".

import { execFileSync, spawn } from "node:child_process";

export const codex = process.env.CODEX ?? execFileSync("which", ["codex"], { encoding: "utf8" }).trim();
export const cliVersion = execFileSync(codex, ["--version"], { encoding: "utf8" }).trim();
export const MODEL = process.env.MODEL ?? "gpt-6-luna";
export const EFFORT = process.env.EFFORT ?? "low";
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const t0 = Date.now();
export const log = (...parts) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...parts);
export const short = (value, max = 400) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text === undefined
    ? "undefined"
    : text.length > max
      ? `${text.slice(0, max)}…(${text.length} chars)`
      : text;
};
export const textInput = (text) => ({ type: "text", text, text_elements: [] });

/** The values of a thread in Full access. */
export const fullAccess = { approvalPolicy: "never", sandbox: "danger-full-access", model: MODEL };

/** A result, or `{ error }` with the message of the JSON-RPC error. */
export const outcome = (promise) =>
  promise.then(
    (result) => ({ result }),
    (error) => ({ error: error.rpc ? { code: error.rpc.code, message: error.rpc.message } : String(error) }),
  );

export async function openRaw({ cwd, experimentalApi = true, label = "process" }) {
  const child = spawn(codex, ["app-server"], { cwd, stdio: ["pipe", "pipe", "ignore"] });
  const waiting = new Map();
  const notifications = [];
  const listeners = new Set();
  let buffer = "";
  let nextId = 1;
  const exited = new Promise((done) => child.on("exit", (code, signal) => done({ code, signal })));
  const write = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    for (let at = buffer.indexOf("\n"); at >= 0; at = buffer.indexOf("\n")) {
      const line = buffer.slice(0, at);
      buffer = buffer.slice(at + 1);
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        continue;
      }
      const hasId = message.id !== undefined && message.id !== null;
      if (hasId && typeof message.method === "string") {
        // A request of the server. Full access: accept an elicitation, and
        // refuse each other request.
        if (message.method === "mcpServer/elicitation/request") {
          write({ id: message.id, result: { action: "accept", content: {} } });
        } else {
          write({ id: message.id, error: { code: -32601, message: "The raw probe does not answer." } });
        }
        continue;
      }
      if (hasId) {
        const waiter = waiting.get(message.id);
        waiting.delete(message.id);
        if (!waiter) continue;
        if (message.error) {
          waiter.reject(
            Object.assign(new Error(`${waiter.method}: ${message.error.message}`), { rpc: message.error }),
          );
        } else waiter.resolve(message.result);
        continue;
      }
      notifications.push({ at: Date.now(), ...message });
      for (const listener of listeners) listener(message);
    }
  });
  const call = (method, params) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject, method });
      write({ id, method, params });
    });
  /** The first notification from now that passes `test`, or `undefined` after `ms`. */
  const next = (test, ms = 120_000) =>
    new Promise((resolve) => {
      const timer = setTimeout(() => {
        listeners.delete(listener);
        resolve(undefined);
      }, ms);
      const listener = (message) => {
        if (!test(message)) return;
        clearTimeout(timer);
        listeners.delete(listener);
        resolve(message);
      };
      listeners.add(listener);
    });
  const initialized = await call("initialize", {
    clientInfo: { name: "cogwork_checkpoint_rewind_probe", title: "Cogwork probe", version: "0.0.0" },
    capabilities: { experimentalApi },
  });
  write({ method: "initialized" });
  log(`PROCESS ${label}: pid ${child.pid}, cwd ${cwd}, capabilities.experimentalApi ${experimentalApi}`);

  /** Start a turn. Returns the id of the turn and a promise of its `turn/completed`. */
  const startTurn = async (threadId, text, extra = {}) => {
    const completedOf = (turnId) =>
      next((message) => message.method === "turn/completed" && message.params.turn.id === turnId);
    // Listen before the call: a short turn can end before the response is read.
    const anyCompleted = [];
    const listener = (message) => {
      if (message.method === "turn/completed") anyCompleted.push(message);
    };
    listeners.add(listener);
    const started = await call("turn/start", {
      threadId,
      input: [textInput(text)],
      effort: EFFORT,
      ...extra,
    });
    const turnId = started.turn.id;
    const early = anyCompleted.find((message) => message.params.turn.id === turnId);
    listeners.delete(listener);
    return { turnId, completed: early ? Promise.resolve(early) : completedOf(turnId) };
  };
  /** One whole turn. Returns its id, its status, and the text of the agent. */
  const runTurn = async (threadId, text, extra = {}) => {
    const from = notifications.length;
    const { turnId, completed } = await startTurn(threadId, text, extra);
    const done = await completed;
    const agentText = notifications
      .slice(from)
      .filter((message) => message.method === "item/completed" && message.params.item.type === "agentMessage")
      .map((message) => message.params.item.text)
      .join(" ");
    return { turnId, status: done?.params.turn.status ?? "no turn/completed", text: agentText };
  };
  /** Each turn of a thread, the oldest first, with the user messages of each one. */
  const turnsOf = async (threadId) => {
    const turns = [];
    let cursor = null;
    for (;;) {
      const page = await call("thread/turns/list", {
        threadId,
        cursor,
        limit: 100,
        sortDirection: "asc",
        itemsView: "full",
      });
      turns.push(...page.data);
      if (!page.nextCursor) break;
      cursor = page.nextCursor;
    }
    return turns.map((turn) => ({
      id: turn.id,
      status: turn.status,
      userMessages: turn.items
        .filter((item) => item.type === "userMessage")
        .map((item) =>
          (item.content ?? [])
            .map((part) => part.text ?? "")
            .join("")
            .slice(0, 50),
        ),
      items: turn.items.map((item) => item.type),
    }));
  };
  const end = async () => {
    child.stdin.end();
    const timer = setTimeout(() => child.kill("SIGKILL"), 5000);
    const exit = await exited;
    clearTimeout(timer);
    return exit;
  };
  return { pid: child.pid, initialized, call, next, notifications, startTurn, runTurn, turnsOf, end, exited };
}
