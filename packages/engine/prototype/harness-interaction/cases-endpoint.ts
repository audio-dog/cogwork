// PROTOTYPE (#1780), not for a pull request. HT-8-01 with the Cogwork Tool
// endpoint: the agent calls a Tool that only reads; one host call runs; the
// result names the thread of the caller. The recorder taps the stdio of the
// Harness process. The calls that the Harness made to the endpoint come from
// the Tool host and go into the recording in the order of their times. In a
// replay, the Fake Harness CLI makes the same calls to the real endpoint.
//   HARNESS_RECORD=1 tsx cases-endpoint.ts claude|codex   (a live run)
//   HARNESS_REPLAY=1 tsx cases-endpoint.ts claude|codex   (a strict replay)
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

import { query } from "@anthropic-ai/claude-agent-sdk";

import { newWorkFolder } from "./client";
import { toFixed } from "./fake/format.mjs";
import { control } from "./endpoint/mcp-client.mjs";
import { recorderFor } from "./record";
import { claudeGatewayEnv, scratchCodexHome } from "./recordings";

type Harness = "claude" | "codex";

const here = import.meta.dirname;
const tsx = join(here, "..", "..", "..", "..", "node_modules", ".bin", "tsx");
const harness = (process.argv[2] ?? "claude") as Harness;
const live = process.env.HARNESS_RECORD === "1";
const name = `${harness}-endpoint-ht8-01`;
const final = join(here, "recordings", `${name}.ndjson`);
const raw = join(here, "recordings", "raw", `${name}.ndjson`);
const report = join(here, "recordings", "replay", `${name}.jsonl`);

const THREAD = "t-ht8";
const TOOL = "thread-read";
const PROMPT = {
  claude:
    "Use the thread-read Tool of the MCP server cogwork one time, with the thread id thread-ht8. Do not use any other tool, except a tool search to find it. Then reply with only the title that the Tool returned.",
  codex:
    "Use the thread-read tool of the MCP server cogwork one time, with the thread id thread-ht8. Do not run any command and do not use any other tool. Then reply with only the title that the tool returned.",
}[harness];
const VOLATILE_KEYS = { claude: "request_id,uuid,session_id", codex: "" }[harness];
const CODEX_MODEL = "gpt-6-luna";

interface Endpoint {
  readonly child: ChildProcess;
  readonly origin: string;
  readonly token: string;
}

interface CallRecord {
  readonly at: number;
  readonly tool: string;
  readonly input: unknown;
  readonly meta: unknown;
  readonly thread: string;
  readonly ok: boolean;
}

const startEndpoint = async (): Promise<Endpoint> => {
  const child = spawn(tsx, ["endpoint/daemon.ts"], {
    cwd: here,
    env: { ...process.env, COGWORK_PROBE_PORT: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  for await (const line of createInterface({ input: child.stdout! })) {
    if (!line.startsWith("LISTENING ")) continue;
    const origin = line.slice("LISTENING ".length);
    const token = await control(origin).issue({ thread: THREAD, harness, process: "p-ht8", tools: [TOOL] });
    return { child, origin, token };
  }
  throw new Error("the endpoint did not start");
};

const baseEnv = () =>
  Object.fromEntries(
    ["PATH", "HOME", "USER", "TMPDIR", "LANG"].flatMap((key) => (process.env[key] ? [[key, process.env[key]!]] : [])),
  );

const harnessEnv = (endpoint: Endpoint): Record<string, string> =>
  live
    ? { ...baseEnv(), ...(harness === "claude" ? claudeGatewayEnv() : { CODEX_HOME: scratchCodexHome(name) }) }
    : {
        ...baseEnv(),
        FAKE_HARNESS_RECORDING: final,
        FAKE_HARNESS_REPORT: report,
        FAKE_HARNESS_VOLATILE_KEYS: VOLATILE_KEYS,
      };

const spawned = { at: 0 };

const spawnTapped = (command: string, args: ReadonlyArray<string>, cwd: string, env: Record<string, string | undefined>) => {
  const program = live ? command : join(here, "fake", "bin", harness);
  const child = spawn(program, [...args], { cwd, env: env as NodeJS.ProcessEnv, stdio: ["pipe", "pipe", "pipe"] });
  if (!live) return child;
  spawned.at = Date.now();
  const recorder = recorderFor({ command, args, cwd, env: {} }, raw)!;
  child.stdout!.on("data", (chunk: Buffer) => recorder.inBytes(chunk));
  const write = child.stdin!.write.bind(child.stdin!);
  child.stdin!.write = ((chunk: string | Uint8Array, ...rest: Array<any>) => {
    recorder.outBytes(typeof chunk === "string" ? new TextEncoder().encode(chunk) : chunk);
    return write(chunk as never, ...(rest as []));
  }) as typeof child.stdin.write;
  child.on("exit", (code, signal) =>
    recorder.exit(code === null ? { _tag: "Signaled", signal: signal! } : { _tag: "Exited", code }),
  );
  return child;
};

const runClaude = async (endpoint: Endpoint, work: string) => {
  const messages: Array<Record<string, any>> = [];
  for await (const message of query({
    prompt: PROMPT,
    options: {
      cwd: work,
      model: "haiku",
      settingSources: [],
      strictMcpConfig: true,
      mcpServers: {
        cogwork: { type: "http", url: `${endpoint.origin}/mcp`, headers: { Authorization: `Bearer ${endpoint.token}` } },
      },
      allowedTools: [`mcp__cogwork__${TOOL}`, "ToolSearch"],
      permissionMode: "default",
      pathToClaudeCodeExecutable: "claude",
      env: harnessEnv(endpoint),
      spawnClaudeCodeProcess: (options) => spawnTapped(options.command, options.args, options.cwd ?? work, options.env),
    },
  })) {
    messages.push(message as Record<string, any>);
  }
  const result = messages.find((message) => message.type === "result");
  return { text: String(result?.result ?? ""), usage: { cost: result?.total_cost_usd, usage: result?.usage } };
};

const runCodex = async (endpoint: Endpoint, work: string) => {
  const child = spawnTapped("codex", ["app-server"], work, harnessEnv(endpoint));
  const pending = new Map<number, (message: any) => void>();
  const notes: Array<any> = [];
  const completed = Promise.withResolvers<void>();
  createInterface({ input: child.stdout! }).on("line", (line) => {
    const message = JSON.parse(line);
    if (typeof message.id === "number" && pending.has(message.id)) return pending.get(message.id)!(message);
    notes.push(message);
    if (message.method === "turn/completed") completed.resolve();
  });
  const ids = { next: 0 };
  const call = (method: string, params: unknown) =>
    new Promise<any>((resolve) => {
      ids.next += 1;
      pending.set(ids.next, resolve);
      child.stdin!.write(`${JSON.stringify({ id: ids.next, method, params })}\n`);
    });
  const exited = new Promise((resolve) => child.once("exit", resolve));
  await call("initialize", {
    clientInfo: { name: "cogwork_harness_interaction_prototype", title: "Cogwork prototype", version: "0.0.0" },
    capabilities: { experimentalApi: true },
  });
  child.stdin!.write(`${JSON.stringify({ method: "initialized" })}\n`);
  const policy = { approvalPolicy: "never", sandboxPolicy: { type: "readOnly" } };
  const started = await call("thread/start", {
    cwd: work,
    ...policy,
    model: CODEX_MODEL,
    config: {
      "mcp_servers.cogwork": {
        url: `${endpoint.origin}/mcp`,
        http_headers: { Authorization: `Bearer ${endpoint.token}` },
        omit_tools_from: ["deferred"],
        default_tools_approval_mode: "approve",
      },
    },
  });
  await call("turn/start", {
    threadId: started.result.thread.id,
    input: [{ type: "text", text: PROMPT, text_elements: [] }],
    ...policy,
    model: CODEX_MODEL,
  });
  await completed.promise;
  child.stdin!.end();
  await exited;
  const text = notes
    .filter((note) => note.method === "item/completed" && note.params?.item?.type === "agentMessage")
    .map((note) => note.params.item.text)
    .join("\n");
  const usage = notes.findLast((note) => note.method === "thread/tokenUsage/updated")?.params?.tokenUsage?.total;
  return { text, usage };
};

const withCalls = (entries: Array<{ at: number }>, calls: ReadonlyArray<CallRecord>) =>
  calls
    .map((call) => ({ type: "call", at: call.at - spawned.at, tool: call.tool, input: call.input, meta: call.meta }))
    .map((call) => JSON.parse(toFixed(JSON.stringify(call), work)))
    .reduce((result, call) => {
      const after = result.findLastIndex((entry) => entry.at <= call.at);
      return [...result.slice(0, after + 1), call, ...result.slice(after + 1)];
    }, entries);

const writeRecording = (endpoint: Endpoint, calls: ReadonlyArray<CallRecord>) => {
  const redact = (text: string) => text.replaceAll(endpoint.token, "<token>").replaceAll(endpoint.origin, "<endpoint>");
  const entries = readFileSync(raw, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(redact(line)));
  const header = {
    type: "recording",
    harness,
    case: "HT-8-01",
    date: new Date().toISOString().slice(0, 10),
    version: execFileSync(harness, ["--version"], { encoding: "utf8" }).trim(),
    origin: "recorded",
  };
  writeFileSync(final, [header, ...withCalls(entries, calls)].map((line) => JSON.stringify(line)).join("\n").concat("\n"));
};

const endpoint = await startEndpoint();
rmSync(live ? raw : report, { force: true });
const work = newWorkFolder("ht8");
const startedAt = Date.now();
const outcome = await (harness === "claude" ? runClaude : runCodex)(endpoint, work);
const ms = Date.now() - startedAt;
const calls = (await control(endpoint.origin).records()) as ReadonlyArray<CallRecord>;
endpoint.child.kill();
const checks = {
  "the reply has the title": /The title of thread-ht8/.test(outcome.text),
  "one host call of thread-read": calls.length === 1 && calls[0]?.tool === TOOL && calls[0]?.ok === true,
  "the call names the thread of the caller": calls[0]?.thread === THREAD,
};
const passed = Object.values(checks).every(Boolean);
console.log(JSON.stringify({ harness, mode: live ? "live" : "replay", passed, ms, checks, calls, ...outcome }, null, 1));
if (live && passed) writeRecording(endpoint, calls);
if (!live) console.log(readFileSync(report, "utf8"));
process.exit(passed ? 0 : 1);
