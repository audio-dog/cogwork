// PROTOTYPE, not for a pull request. The program that the adapter starts for the Cursor Harness
// (the "child"). It loads `@cursor/sdk`, so the agent loop runs in THIS process. It lives for more
// than one turn: each turn is a run on the same SDK agent.
//
// It speaks JSON-RPC 2.0 with the adapter, one JSON object on each line: stdin from the adapter,
// stdout to the adapter. `stderr` is for logs.
//
//   adapter -> child, requests:   open, send, cancel, close
//   child -> adapter, notices:    delta, runDone, approval, connection
//   child -> adapter, request:    tool/call   (a custom tool of the SDK waits for the adapter)
//
// The secrets come in the params of `open`, on stdin: the API key of Cursor, and on route M the
// token of the thread (in the `mcpServers` entry). They are not in the environment and not on the
// command line. This program never prints them. On route T this program gets no token.
//
// This program does not change the SDK: it loads the published package, with no hook.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

// stdout carries the lines of the protocol only. The SDK can print: each other write goes to stderr.
const writeLine = process.stdout.write.bind(process.stdout);
process.stdout.write = process.stderr.write.bind(process.stderr);
console.log = console.info = console.debug = console.warn = console.error;
process.stdout.on("error", () => {});
process.stderr.on("error", () => {});
process.on("unhandledRejection", (reason) => {
  console.error(`child: unhandled rejection: ${reason?.name}: ${reason?.message}`);
});

/** An SDK update can hold a bigint or bytes. */
function replacer(_key, value) {
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Uint8Array) return Buffer.from(value).toString("base64");
  return value;
}
const write = (message) => writeLine(`${JSON.stringify({ jsonrpc: "2.0", ...message }, replacer)}\n`);
const errorOf = (error) => ({
  name: error?.name ?? "Error",
  message: error?.message ?? String(error),
  ...(error?.code === undefined ? {} : { code: String(error.code) }),
});

/** The requests of this program that wait for the adapter. */
const pending = new Map();
let nextId = 1;
function callAdapter(method, params) {
  return new Promise((resolve, reject) => {
    const id = `child-${nextId++}`;
    pending.set(id, { resolve, reject });
    write({ id, method, params });
  });
}

let sdk;
let agent;
let run;

/** The version of the SDK package that `entry` loads. */
function sdkVersionOf(entry) {
  try {
    let dir = dirname(fileURLToPath(import.meta.resolve(entry)));
    for (let depth = 0; depth < 6; depth++) {
      const manifest = join(dir, "package.json");
      if (existsSync(manifest)) {
        const { name, version } = JSON.parse(readFileSync(manifest, "utf8"));
        if (name === "@cursor/sdk") return version;
      }
      dir = dirname(dir);
    }
  } catch {
    // The entry is not a package.
  }
  return undefined;
}

/**
 * Route T. A custom tool of the SDK is a callback in this process. It sends the call to the
 * adapter and returns the answer of the adapter as it is. When the adapter answers with a
 * JSON-RPC error, the callback throws.
 */
const customToolsOf = (tools) =>
  Object.fromEntries(
    tools.map(({ name, description, inputSchema, annotations }) => [
      name,
      {
        description,
        inputSchema,
        ...(annotations ? { annotations } : {}),
        execute: (args, context) =>
          callAdapter("tool/call", {
            name,
            args,
            toolCallId: context?.toolCallId,
            sessionId: context?.sessionId,
          }),
      },
    ]),
  );

/**
 * Case C7. `local.onToolApproval` of the SDK: approve a call to an MCP server of the list, and
 * reject each other operation. The adapter gets one `approval` notice for each request.
 */
const approvalHandlerOf = (servers) => async (request) => {
  const approved = request.kind === "mcp" && servers.includes(request.serverName);
  write({
    method: "approval",
    params: {
      kind: request.kind,
      toolCallId: request.toolCallId,
      serverName: request.serverName,
      toolName: request.toolName,
      args: request.args,
      command: request.command,
      path: request.path,
      reason: request.reason,
      approved,
    },
  });
  return approved
    ? { kind: "approved" }
    : { kind: "rejected", reason: "The Permission mode of this thread does not permit this operation." };
};

const methods = {
  async open(params) {
    const { apiKey, model = "default", storeDir, tools = [], mcpServers, agentId } = params;
    const entry = params.sdk ?? "@cursor/sdk";
    sdk = await import(entry);
    const cwd = params.cwd ?? process.cwd();
    const options = {
      ...(apiKey ? { apiKey } : {}),
      model: { id: model },
      name: "cogwork tool endpoint probe",
      local: {
        cwd,
        store: new sdk.JsonlLocalAgentStore(storeDir),
        // No ambient Cursor settings, hooks, rules, or MCP servers.
        settingSources: [],
        sandboxOptions: { enabled: params.sandbox === true },
        autoReview: params.autoReview === true,
        ...(tools.length > 0 ? { customTools: customToolsOf(tools) } : {}),
        ...(params.approveMcpServers ? { onToolApproval: approvalHandlerOf(params.approveMcpServers) } : {}),
        onConnectionStateChange: (state) => write({ method: "connection", params: state }),
      },
      ...(mcpServers ? { mcpServers } : {}),
    };
    agent = agentId ? await sdk.Agent.resume(agentId, options) : await sdk.Agent.create(options);
    const secrets = [
      apiKey,
      ...Object.values(mcpServers ?? {}).flatMap((server) => Object.values(server.headers ?? {})),
    ]
      .filter((value) => typeof value === "string" && value.length > 0)
      .map((value) => value.replace(/^Bearer /, ""));
    return {
      agentId: agent.agentId,
      how: agentId ? "resume" : "create",
      facts: {
        pid: process.pid,
        cwd: process.cwd(),
        agentCwd: cwd,
        // A secret must come from the params of `open` only.
        secretIsInEnv: secrets.some((secret) =>
          Object.values(process.env).some((value) => value?.includes(secret)),
        ),
        secretIsInArgv: secrets.some((secret) => process.argv.some((value) => value.includes(secret))),
        sdkVersion: sdkVersionOf(entry),
        node: process.version,
        sandboxOfTheSdk: params.sandbox === true,
        autoReview: params.autoReview === true,
        onToolApproval: params.approveMcpServers !== undefined,
        mcpServerNames: Object.keys(mcpServers ?? {}),
        customToolNames: tools.map((tool) => tool.name),
      },
    };
  },

  /** `mcpServers`: the entry for this run only (`SendOptions.mcpServers` of the SDK). */
  async send({ prompt, mcpServers }) {
    const started = await agent.send(prompt, {
      onDelta: ({ update }) => {
        write({ method: "delta", params: { update } });
      },
      ...(mcpServers ? { mcpServers } : {}),
    });
    run = started;
    started.wait().then(
      (result) => {
        write({
          method: "runDone",
          params: {
            runId: started.id,
            result: { ...result, ...(result.error ? { error: errorOf(result.error) } : {}) },
          },
        });
      },
      (error) => {
        write({ method: "runDone", params: { runId: started.id, error: errorOf(error) } });
      },
    );
    return { runId: started.id };
  },

  async cancel() {
    await run?.cancel();
    return { status: run?.status };
  },

  async close() {
    try {
      await agent?.close();
    } catch {
      // The program ends anyway.
    }
    // The SDK can keep handles open. End after the response is on the line.
    setImmediate(() => process.exit(0));
    return null;
  },
};

function onMessage(message) {
  const hasId = message.id !== undefined && message.id !== null;
  if (hasId && typeof message.method !== "string") {
    const waiter = pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    if (message.error) waiter.reject(Object.assign(new Error(message.error.message), { rpc: message.error }));
    else waiter.resolve(message.result);
    return;
  }
  const method = methods[message.method];
  if (!method) {
    if (hasId) write({ id: message.id, error: { code: -32601, message: `No method ${message.method}` } });
    return;
  }
  // Not awaited: a cancel comes while `send` and a tool wait.
  method(message.params ?? {}).then(
    (result) => hasId && write({ id: message.id, result }),
    (error) =>
      hasId &&
      write({
        id: message.id,
        error: { code: -32000, message: errorOf(error).message, data: errorOf(error) },
      }),
  );
}

const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
lines.on("line", (line) => {
  if (line.trim() === "") return;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    console.error("child: a line of stdin is not JSON");
    return;
  }
  onMessage(message);
});

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  for (const waiter of pending.values()) waiter.reject(new Error("The adapter closed the connection."));
  pending.clear();
  try {
    await run?.cancel();
    await agent?.close();
  } catch {
    // The program ends anyway.
  }
  setTimeout(() => process.exit(0), 150);
}
// The end of stdin stops the program: the adapter ended, or it asked for it.
lines.on("close", stop);
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
