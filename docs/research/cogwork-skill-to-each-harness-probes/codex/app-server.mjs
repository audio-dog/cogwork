import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

export const probeMcpServer = "cogwork";

const decline = () => ({ decision: "decline" });
const elicitationAnswers = {
  true: { action: "accept", content: {} },
  false: { action: "decline", content: null },
};
const serverRequestAnswers = {
  "item/commandExecution/requestApproval": decline,
  "item/fileChange/requestApproval": decline,
  "mcpServer/elicitation/request": ({ serverName }) => elicitationAnswers[serverName === probeMcpServer],
};

export const startAppServer = async ({
  args = [],
  env = process.env,
  cwd = process.cwd(),
  experimentalApi = false,
  timeoutMs = 180_000,
} = {}) => {
  const child = spawn(process.env.CODEX_BIN ?? "codex", ["app-server", ...args], {
    cwd,
    env,
    stdio: ["pipe", "pipe", "pipe"],
    signal: AbortSignal.timeout(timeoutMs),
  });
  const pending = new Map();
  const waiters = new Set();
  const notifications = [];
  const serverRequests = [];
  const stderr = [];
  const counter = { next: 1 };

  const send = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);

  const settle = ({ id, result, error }) => {
    const { resolve, reject, method } = pending.get(id) ?? {};
    pending.delete(id);
    return error ? reject?.(new Error(`${method}: ${JSON.stringify(error)}`)) : resolve?.(result);
  };

  const answerServerRequest = ({ id, method, params }) => {
    const result = serverRequestAnswers[method]?.(params) ?? {};
    serverRequests.push({ method, server: params.serverName ?? null, result });
    send({ id, result });
  };

  const recordNotification = (message) => {
    notifications.push(message);
    [...waiters]
      .filter((waiter) => waiter.matches(message))
      .forEach((waiter) => {
        waiters.delete(waiter);
        waiter.resolve(message);
      });
  };

  const routes = [
    { matches: (message) => message.method === undefined, handle: settle },
    { matches: (message) => message.id !== undefined, handle: answerServerRequest },
    { matches: () => true, handle: recordNotification },
  ];

  createInterface({ input: child.stdout }).on("line", (line) => {
    const message = JSON.parse(line);
    routes.find((route) => route.matches(message)).handle(message);
  });
  createInterface({ input: child.stderr }).on("line", (line) => stderr.push(line));
  child.on("error", (error) => {
    pending.forEach(({ reject }) => reject(error));
    waiters.forEach(({ reject }) => reject(error));
  });

  const request = (method, params) =>
    new Promise((resolve, reject) => {
      const id = counter.next++;
      pending.set(id, { resolve, reject, method });
      send({ id, method, params });
    });

  const waitFor = (matches) =>
    new Promise((resolve, reject) => {
      const seen = notifications.find(matches);
      return seen ? resolve(seen) : waiters.add({ matches, resolve, reject });
    });

  const stop = () =>
    new Promise((resolve) => {
      child.once("exit", resolve);
      child.stdin.end();
    });

  const initialized = await request("initialize", {
    clientInfo: { name: "cogwork-skill-probe", title: "Cogwork skill probe", version: "0.0.0" },
    capabilities: { experimentalApi },
  });
  send({ method: "initialized" });

  return { pid: child.pid, initialized, request, waitFor, stop, notifications, serverRequests, stderr };
};

export const runTurn = async (server, { threadId, input, model, effort = "low" }) => {
  const { turn } = await server.request("turn/start", { threadId, input, model, effort });
  const completed = await server.waitFor(
    (message) => message.method === "turn/completed" && message.params.turn.id === turn.id,
  );
  const items = server.notifications
    .filter((message) => message.method === "item/completed" && message.params.turnId === turn.id)
    .map((message) => message.params.item);
  return { status: completed.params.turn.status, error: completed.params.turn.error ?? null, items };
};

export const withoutMcpServersOfThePerson = async (server) => {
  const { config } = await server.request("config/read", { includeLayers: false });
  const names = Object.keys(config.mcp_servers ?? {}).filter((name) => name !== probeMcpServer);
  return {
    "features.apps": false,
    ...Object.fromEntries(names.map((name) => [`mcp_servers.${name}.enabled`, false])),
  };
};

export const text = (value) => ({ type: "text", text: value, text_elements: [] });
