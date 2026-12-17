// PROTOTYPE, not for a pull request. The program that the sandbox of a thread
// starts for the Cursor Harness. It is `cursor-sdk-child.mjs` of the probes
// of issue 1718 (`background-work-probes/cursor/`), cut down: no hook for a
// background shell, no custom tool, no steer. It loads the PUBLISHED
// `@cursor/sdk` with no patch.
//
// The agent loop and the shell of the agent run in THIS process: they get its
// working folder. The program lives for one Session: each turn is a run on
// the same SDK agent.
//
// It speaks JSON-RPC 2.0 with the adapter, one JSON object on each line:
// stdin from the adapter, stdout to the adapter. `stderr` is for logs.
//
//   adapter -> child, requests:   open, send, cancel, usage, close
//   child -> adapter, notices:    delta, runDone
//
// `open` makes the SDK agent: `Agent.create(options)` for a new Session, or
// `Agent.resume(agentId, options)` when the params have an `agentId`.
//
// The API key comes in the params of `open`, on stdin. It is not in the
// environment and not on the command line. This program never prints it.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

// stdout carries the lines of the protocol only. The SDK can print: send
// each other write to stderr.
const writeLine = process.stdout.write.bind(process.stdout);
process.stdout.write = process.stderr.write.bind(process.stderr);
console.log = console.info = console.debug = console.warn = console.error;
process.stdout.on("error", () => {});
process.stderr.on("error", () => {});
// The SDK can reject a promise that nothing awaits. Show it, and continue.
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

const methods = {
  async open(params) {
    const { apiKey, model = "default", storeDir, agentId, name } = params;
    const entry = params.sdk ?? "@cursor/sdk";
    sdk = await import(entry);
    // The working folder of the agent: the folder where the sandbox started
    // this program, given to the SDK explicitly.
    const cwd = process.cwd();
    const options = {
      ...(apiKey ? { apiKey } : {}),
      model: { id: model },
      name: name ?? "checkpoint-rewind probe",
      local: {
        cwd,
        store: new sdk.JsonlLocalAgentStore(storeDir),
        // No ambient Cursor settings, hooks, rules, or MCP servers.
        settingSources: [],
        sandboxOptions: { enabled: false },
        autoReview: false,
      },
    };
    agent = agentId ? await sdk.Agent.resume(agentId, options) : await sdk.Agent.create(options);
    return {
      agentId: agent.agentId,
      how: agentId ? "Agent.resume" : "Agent.create",
      facts: {
        pid: process.pid,
        agentCwd: cwd,
        // The key must come from the params of `open` only.
        apiKeyIsInEnv: apiKey ? Object.values(process.env).some((value) => value?.includes(apiKey)) : false,
        apiKeyIsInArgv: apiKey ? process.argv.some((value) => value.includes(apiKey)) : false,
        sdkVersion: sdkVersionOf(entry),
        node: process.version,
      },
    };
  },

  async send({ prompt }) {
    const started = await agent.send(prompt, {
      onDelta: ({ update }) => {
        write({ method: "delta", params: { update } });
      },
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

  /** The billed usage that the service reports for this agent (`agent.getUsage()`). */
  async usage() {
    return agent.getUsage();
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
  const method = methods[message.method];
  if (!method) {
    if (hasId) write({ id: message.id, error: { code: -32601, message: `No method ${message.method}` } });
    return;
  }
  // Not awaited: a cancel comes while `send` waits.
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
