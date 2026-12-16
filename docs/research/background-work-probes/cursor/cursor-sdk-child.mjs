// PROTOTYPE, not for a pull request. The program that the sandbox of a Run
// starts for the Cursor Harness. It loads `@cursor/sdk`, so the agent loop
// and the shell of the agent run in THIS process: they get its working
// folder and its environment, not those of the adapter. It lives for the
// thread: each turn is a run on the same SDK agent.
//
// It speaks JSON-RPC 2.0 with the adapter, one JSON object on each line:
// stdin from the adapter, stdout to the adapter. `stderr` is for logs.
//
//   adapter -> child, requests:   open, send, steer, cancel, close,
//                                 shells, stopShell, stopAllShells
//   child -> adapter, notices:    delta, runDone, background, hook
//   child -> adapter, request:    tool/call   (a custom tool of the SDK
//                                 waits for the answer of the adapter)
//
// BACKGROUND SHELLS. The published `@cursor/sdk` (1.5.5 and 1.6.0) gives no
// event for a background shell, and it stops each background shell when its
// run ends (`dispose()` of the shell manager). t3code changes the SDK with a
// patch (`patches/@cursor__sdk@1.5.5.patch`): the manager offers each new
// shell to `globalThis[Symbol.for("@cursor/sdk.backgroundShell")]`, and a
// shell that the hook keeps is not stopped by `dispose()`.
//
// `open({ backgroundHook: true })` makes the SAME change IN MEMORY, when Node.js
// loads the chunk of the SDK (`module.registerHooks`). No file of
// `node_modules` changes. For Cogwork this is the same decision as a patch of
// `@cursor/sdk`: the code depends on the minified text of one SDK version.
// With `backgroundHook: false` the SDK is the published one.
//
// The API key comes in the params of `open`, on stdin. It is not in the
// environment and not on the command line. This program never prints it.
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

// stdout carries the lines of the protocol only. The SDK can print: send
// each other write to stderr (t3code does the same in its worker).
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
/** The id of the run that is in progress, or `undefined` between runs. */
let activeRunId;

// --- Background shells (only with `backgroundHook: true`) ---

/** The symbol of the t3code patch, so the hook contract is the same. */
const BACKGROUND_SHELL_HOOK = Symbol.for("@cursor/sdk.backgroundShell");
/** The shells that the hook got and that did not end: shell id -> entry. */
const shells = new Map();
let stopShellsOnExit = true;

const isAlive = (pid) => {
  if (typeof pid !== "number") return undefined;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const refOf = (entry) => ({
  id: entry.id,
  // The SDK sets the pid of the shell object when the process started.
  pid: entry.pid ?? (typeof entry.shell.pid === "number" ? entry.shell.pid : undefined),
  command: entry.command,
  description: entry.description,
  toolCallId: entry.toolCallId,
  startedInRun: entry.startedInRun,
});

/**
 * The three edits of the t3code patch, on the text of the SDK chunk that has
 * the shell manager. Each one must match exactly one time.
 */
const HOOK_CALL = (input, shell, pid) =>
  `{const __h=globalThis[Symbol.for("@cursor/sdk.backgroundShell")];if(typeof __h==="function")try{__h({conversationId:${input}.conversationId,toolCallId:${input}.toolCallId,command:${input}.command,description:${input}.description,pid:${pid},shell:${shell}})===!0&&(${shell}.__kept=!0)}catch{}}`;
const EDITS = [
  {
    name: "spawn",
    find: "async spawn(e,t){const r=await this.factory.spawn(e,t),n=Date.now(),o=performance.now();",
    add: HOOK_CALL("e", "r", "r.pid"),
  },
  {
    name: "adopt",
    find: "async adopt(e){const t=await this.factory.adopt(e);",
    add: HOOK_CALL("e", "t", "e.pid"),
  },
  {
    name: "dispose",
    find: "dispose(){for(const[e,t]of this.runningShells)t.dispose(),this.clearShellWork(e);",
    replace: "dispose(){for(const[e,t]of this.runningShells)t.__kept||t.dispose(),this.clearShellWork(e);",
  },
];

function installBackgroundHook({ keep }) {
  registerHooks({
    load(url, context, nextLoad) {
      const result = nextLoad(url, context);
      if (!url.includes("/@cursor/sdk/dist/") || !url.endsWith(".js") || result.source == null) return result;
      let source =
        typeof result.source === "string" ? result.source : Buffer.from(result.source).toString("utf8");
      if (!source.includes("this.runningShells=new Map")) return result;
      const applied = {};
      for (const edit of EDITS) {
        const count = source.split(edit.find).length - 1;
        applied[edit.name] = count;
        if (count !== 1) continue;
        source = source.replace(edit.find, edit.replace ?? edit.find + edit.add);
      }
      write({ method: "hook", params: { chunk: url.slice(url.lastIndexOf("/") + 1), applied } });
      return { ...result, source };
    },
  });
  globalThis[BACKGROUND_SHELL_HOOK] = ({ conversationId, toolCallId, command, description, pid, shell }) => {
    const entry = {
      id: String(shell.id),
      pid: typeof pid === "number" ? pid : typeof shell.pid === "number" ? shell.pid : undefined,
      command: typeof command === "string" ? command : "",
      description: typeof description === "string" ? description : undefined,
      toolCallId,
      conversationId,
      startedInRun: activeRunId ?? null,
      startedAt: Date.now(),
      shell,
    };
    shells.set(entry.id, entry);
    write({
      method: "background",
      params: { event: "started", ...refOf(entry), shellKeys: Object.keys(shell).sort(), kept: keep },
    });
    shell.onComplete?.((completion) => {
      shells.delete(entry.id);
      write({
        method: "background",
        params: {
          event: "ended",
          ...refOf(entry),
          // Stopped by `abort()` (this program, or the SDK), not by itself.
          stopped: completion?.aborted === true,
          exitCode: typeof completion?.code === "number" ? completion.code : undefined,
          signal: completion?.signal ?? undefined,
          outputPath: typeof completion?.outputPath === "string" ? completion.outputPath : undefined,
          ms: Date.now() - entry.startedAt,
          // The run that was in progress when the shell ended, or `null`.
          activeRun: activeRunId ?? null,
        },
      });
    });
    // `true` keeps the shell after the end of its run.
    return keep;
  };
}

/** Stop each shell that this program keeps. */
function stopAllShells() {
  const stopped = [];
  for (const entry of [...shells.values()]) {
    stopped.push(entry.id);
    try {
      entry.shell.abort();
    } catch (error) {
      console.error(`child: abort of shell ${entry.id} failed: ${error?.message}`);
    }
  }
  return stopped;
}

/** The version of the SDK package that `entry` loads, when it has one. */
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
    const { apiKey, model = "default", storeDir, tools = [], mcpServers, sandbox = false, agentId } = params;
    const entry = params.sdk ?? "@cursor/sdk";
    stopShellsOnExit = params.stopShellsOnExit !== false;
    // Before the SDK loads: the hook edits a chunk when Node.js loads it.
    if (params.backgroundHook) installBackgroundHook({ keep: params.keepShells !== false });
    sdk = await import(entry);
    // The working folder of the agent: the folder where the sandbox started
    // this program, given to the SDK explicitly.
    const cwd = params.cwd ?? process.cwd();
    // A custom tool of the SDK is a callback in this process. Each one
    // sends the call to the adapter and waits for its answer.
    const customTools = Object.fromEntries(
      tools.map((tool) => [
        tool.name,
        {
          description: tool.description,
          inputSchema: tool.inputSchema,
          execute: async (args, context) => {
            try {
              return await callAdapter("tool/call", {
                name: tool.name,
                args,
                toolCallId: context?.toolCallId,
              });
            } catch (error) {
              return { content: [{ type: "text", text: errorOf(error).message }], isError: true };
            }
          },
        },
      ]),
    );
    const options = {
      ...(apiKey ? { apiKey } : {}),
      model: { id: model },
      name: "background-work probe (child process)",
      local: {
        cwd,
        store: new sdk.JsonlLocalAgentStore(storeDir),
        // No ambient Cursor settings, hooks, rules, or MCP servers.
        settingSources: [],
        sandboxOptions: { enabled: sandbox },
        autoReview: false,
        ...(tools.length > 0 ? { customTools } : {}),
      },
      ...(mcpServers ? { mcpServers } : {}),
    };
    agent = agentId ? await sdk.Agent.resume(agentId, options) : await sdk.Agent.create(options);
    const envNames = Object.keys(process.env).sort();
    return {
      agentId: agent.agentId,
      how: agentId ? "resume" : "create",
      facts: {
        pid: process.pid,
        parentPid: process.ppid,
        cwd: process.cwd(),
        agentCwd: cwd,
        // The key must come from the params of `open` only.
        apiKeyIsInEnv: apiKey ? Object.values(process.env).some((value) => value?.includes(apiKey)) : false,
        apiKeyIsInArgv: apiKey ? process.argv.some((value) => value.includes(apiKey)) : false,
        cursorEnvNames: envNames.filter((name) => /cursor/i.test(name)),
        sdkVersion: sdkVersionOf(entry),
        node: process.version,
        backgroundHook: params.backgroundHook === true,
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
    activeRunId = started.id;
    const ended = () => {
      if (activeRunId === started.id) activeRunId = undefined;
    };
    started.wait().then(
      (result) => {
        ended();
        write({
          method: "runDone",
          params: {
            runId: started.id,
            result: { ...result, ...(result.error ? { error: errorOf(result.error) } : {}) },
          },
        });
      },
      (error) => {
        ended();
        write({ method: "runDone", params: { runId: started.id, error: errorOf(error) } });
      },
    );
    return { runId: started.id, hasSteer: typeof started.steer === "function" };
  },

  async steer({ text }) {
    if (typeof run?.steer !== "function") return { outcome: "revert_to_followup" };
    const outcome = await run.steer(text);
    // `{ outcome: "queued", run }`: the run object does not go on the line.
    return { outcome: typeof outcome === "object" ? { outcome: outcome?.outcome } : outcome };
  },

  async cancel() {
    await run?.cancel();
    return { status: run?.status };
  },

  /** The shells that this program keeps, with the state of the OS process. */
  async shells() {
    return {
      activeRun: activeRunId ?? null,
      shells: [...shells.values()].map((entry) => ({ ...refOf(entry), isAlive: isAlive(refOf(entry).pid) })),
    };
  },

  /** Stop ONE shell: `abort()` of the shell object that the hook got. */
  async stopShell({ id }) {
    const entry = shells.get(String(id));
    if (!entry) return { found: false };
    entry.shell.abort();
    return { found: true, id: entry.id, pid: refOf(entry).pid };
  },

  async stopAllShells() {
    return { stopped: stopAllShells() };
  },

  async close() {
    if (stopShellsOnExit) stopAllShells();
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
  // Not awaited: a steer and a cancel come while `send` and a tool wait.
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
/**
 * Stop the run and the kept shells, then end. `run.cancel()` stops the
 * command of the agent. The SDK starts each command in its own process
 * group, so the end of this process does not stop it. After the end of its
 * run, the SDK does not know a kept shell: this program must stop it.
 */
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  for (const waiter of pending.values()) waiter.reject(new Error("The adapter closed the connection."));
  pending.clear();
  if (stopShellsOnExit) stopAllShells();
  try {
    await run?.cancel();
    await agent?.close();
  } catch {
    // The program ends anyway.
  }
  // Let the `background` notices of the stopped shells go on the line.
  setTimeout(() => process.exit(0), 150);
}
// The end of stdin stops the program: the adapter ended, or it asked for it.
lines.on("close", stop);
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
