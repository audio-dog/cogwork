// PROTOTYPE, not for a pull request. What each case of `run.mjs` uses: the
// TanStack AI packages that Cogwork installs, a host on the SQLite stores,
// the scripted adapters, the client that follows the log by cursor, the log
// of the run, and the checks.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { openSqliteStores } from "./sqlite-stores.mjs";

export const here = dirname(fileURLToPath(import.meta.url));
export const repository = resolve(here, "../../../..");

// --- The TanStack AI packages ---
const packagesFrom = (
  process.env.PACKAGES_FROM ??
  ["engine", "claude-code"].map((name) => join(repository, "packages", name)).join(":")
).split(":");
function packageDir(name) {
  for (const folder of packagesFrom) {
    const dir = join(folder, "node_modules/@tanstack", name);
    if (existsSync(dir)) return realpathSync(dir);
  }
  throw new Error(`@tanstack/${name} is not in PACKAGES_FROM`);
}
export const versions = {};
export async function load(name, subpath = ".") {
  const dir = packageDir(name);
  const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  versions[name] = manifest.version;
  const entry = manifest.exports[subpath];
  const file = typeof entry === "string" ? entry : entry.import;
  return import(pathToFileURL(join(dir, file)).href);
}
export const ai = await load("ai");
export const { EventType, StreamProcessor, toolDefinition, modelMessagesToUIMessages } = ai;
export const { getLiveTurn } = await load("ai", "./adapter-internals");
export const harnessPackage = await load("ai-harness");
export const { createHarnessHost, defineHarness, definePlugin, createPluginEvent, logIdOf } = harnessPackage;
export const persistencePackage = await load("ai-persistence");
export const { defineAIPersistence } = persistencePackage;

// --- The log of the run, and the checks ---
const t0 = Date.now();
const lines = [];
export function log(...parts) {
  const line = `[${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s] ${parts
    .map((part) => (typeof part === "string" ? part : JSON.stringify(part)))
    .join(" ")}`;
  lines.push(line);
  console.log(line);
}
export const section = (title) => log(`\n===== ${title} =====`);
export const short = (value, max = 240) => {
  const text = typeof value === "string" ? value : (JSON.stringify(value) ?? "undefined");
  return text.length > max ? `${text.slice(0, max)}…(${text.length} chars)` : text;
};
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
export const checks = [];
export function check(name, isTrue, detail) {
  checks.push({ name, pass: Boolean(isTrue) });
  log(`CHECK ${isTrue ? "pass" : "FAIL"}: ${name}${detail === undefined ? "" : ` (${short(detail)})`}`);
}
/** A fact that the probe reports. It has no expected value. */
export const fact = (name, value) => log(`FACT ${name}: ${short(value, 1200)}`);
/** Write the log of the run to `out/<name>.log`, with the result line. */
export function writeLog(name) {
  const failed = checks.filter((item) => !item.pass);
  log(
    `RESULT ${failed.length === 0 ? "PASSED" : "FAILED"}: ${checks.length - failed.length} of ${checks.length} checks`,
  );
  mkdirSync(join(here, "out"), { recursive: true });
  writeFileSync(join(here, "out", `${name}.log`), `${lines.join("\n")}\n`);
  return failed.length === 0;
}
/** A new temporary folder below `/tmp/wf1741/session/`. */
export function temporaryFolder(prefix) {
  const base = "/tmp/wf1741/session";
  mkdirSync(base, { recursive: true });
  return realpathSync(mkdtempSync(join(base, `${prefix}-`)));
}

// --- A host on the durable stores ---
/**
 * A host of `@tanstack/ai-harness` on the SQLite file `path`. Each call
 * opens the file again, as a daemon that starts does. `keepLogRecords` is
 * `'all'` unless the case gives a different value (SS-20).
 */
export function openHost(path, { keepLogRecords = "all", saveSnapshotAfter } = {}) {
  const stores = openSqliteStores({ path, persistence: persistencePackage });
  const host = createHarnessHost({
    persistence: defineAIPersistence({ stores: { log: stores.log, sessions: stores.sessions } }),
    ownership: { expiresAfterMs: 3000, renewEveryMs: 1000 },
    lifecycle: { retention: { keepLogRecords } },
    ...(saveSnapshotAfter ? { log: { saveSnapshotAfter } } : {}),
  });
  return {
    host,
    stores,
    /** Close the host, then the file. */
    async close() {
      await Promise.race([host.close(), sleep(5000)]);
      stores.close();
    },
  };
}

/** The record types of `rows`, with the count of each. */
export function countByType(rows) {
  const counts = {};
  for (const { record } of rows) counts[record.type] = (counts[record.type] ?? 0) + 1;
  return counts;
}

/** One line for a row of the log table. */
export function describeRow({ seq, record }) {
  if (record.type === "harness.event") {
    const { event } = record;
    const detail =
      event.type === "CUSTOM"
        ? `CUSTOM ${event.name} ${short(event.value, 200)}`
        : `${event.type}${event.messageId ? ` messageId=${event.messageId}` : ""}${
            event.delta ? ` delta=${short(event.delta, 60)}` : ""
          }${event.toolCallId ? ` toolCallId=${event.toolCallId}` : ""}`;
    return `seq ${String(seq).padStart(3)} harness.event op=${short(record.operationId, 16)} ${detail}`;
  }
  const { type, ...rest } = record;
  return `seq ${String(seq).padStart(3)} ${type} ${short(rest, 420)}`;
}

/** `[role, id, text]` of each message, for a comparison. */
export function shapeOfModelMessages(messages) {
  return messages.map((message) => [
    message.role,
    message.id ?? null,
    typeof message.content === "string"
      ? message.content
      : (message.content ?? [])
          .map((part) => (part.type === "text" ? (part.content ?? part.text) : `[${part.type}]`))
          .join(""),
    ...(message.toolCalls ? [`toolCalls=${message.toolCalls.map((call) => call.id).join(",")}`] : []),
    ...(message.toolCallId ? [`toolCallId=${message.toolCallId}`] : []),
  ]);
}
export const shapeOfUIMessages = (messages) =>
  messages.map((message) => [
    message.role,
    message.id,
    message.parts
      .map((part) =>
        part.type === "text" ? part.content : `[${part.type}${part.name ? ` ${part.name}` : ""}]`,
      )
      .join(""),
  ]);

// --- The client that follows the log by cursor (SS-50, SS-52) ---
/**
 * The events of a thread after the cursor `from`. It reads through
 * `host.observe(...).events({ from })`, and it stops when no event came for
 * `quietMs`.
 */
export async function readFeed(host, harness, threadId, from = "0", quietMs = 400) {
  const view = await host.observe(harness, { threadId });
  const controller = new AbortController();
  let timer = setTimeout(() => controller.abort(), quietMs);
  const entries = [];
  try {
    for await (const entry of view.events({ from, signal: controller.signal })) {
      entries.push(entry);
      clearTimeout(timer);
      timer = setTimeout(() => controller.abort(), quietMs);
    }
  } catch (error) {
    if (!controller.signal.aborted) throw error;
  }
  clearTimeout(timer);
  return entries;
}

/**
 * The fold of SS-52: `StreamProcessor` for the AG-UI events, and one
 * reducer for the `harness.*` events. A user message enters at
 * `harness.input.applied`.
 *
 * `revertRule` is the part that Cogwork must add for a rewind:
 * - `"none"`: the fold of the stream prototype, with no rule.
 * - `"hide-at-revert"`: `harness.revert { messageId }` removes each message
 *   after that message. `harness.revert { messageId: null }` changes nothing.
 * - `"cogwork-rewind"`: the event of a Cogwork plugin (`harness.plugin.event`
 *   with the name `cogwork/rewind:rewound`) removes each message after
 *   `toMessageId`, or each message when `toMessageId` is null.
 */
export function makeFold(revertRule = "hide-at-revert") {
  const processor = new StreamProcessor();
  const accepted = new Map();
  const cursors = [];
  const reverts = [];
  return {
    cursors,
    reverts,
    apply({ cursor, event }) {
      cursors.push(Number(cursor));
      const custom = event.type === "CUSTOM" ? event : undefined;
      if (custom?.name === "harness.input.accepted" && custom.value.message !== undefined) {
        accepted.set(custom.value.inputId, custom.value.message);
      }
      if (custom?.name === "harness.input.applied" && accepted.has(custom.value.inputId)) {
        processor.addUserMessage(accepted.get(custom.value.inputId), `user-${custom.value.inputId}`);
        accepted.delete(custom.value.inputId);
      }
      if (custom?.name === "harness.revert") {
        const { messageId } = custom.value;
        const index = processor.getMessages().findLastIndex((message) => message.id === messageId);
        reverts.push({ cursor, messageId, foundAt: index });
        if (revertRule === "hide-at-revert" && messageId !== null && index >= 0) {
          processor.removeMessagesAfter(index);
        }
      }
      if (
        revertRule === "cogwork-rewind" &&
        custom?.name === "harness.plugin.event" &&
        custom.value.name === "cogwork/rewind:rewound"
      ) {
        const { toMessageId } = custom.value.value;
        const index =
          toMessageId === null
            ? -1
            : processor.getMessages().findLastIndex((message) => message.id === toMessageId);
        reverts.push({ cursor, toMessageId, foundAt: index });
        if (toMessageId === null || index >= 0) processor.removeMessagesAfter(index);
      }
      processor.processChunk(event);
    },
    applyAll(entries) {
      for (const entry of entries) this.apply(entry);
      return this;
    },
    messages: () => processor.getMessages(),
    isMonotonic: () => cursors.every((cursor, index) => index === 0 || cursor > cursors[index - 1]),
  };
}

/** One line for an event of the feed. */
export function describeEvent({ cursor, operationId, event }) {
  const detail =
    event.type === "CUSTOM"
      ? `CUSTOM ${event.name} ${short(event.value, 300)}`
      : `${event.type}${event.messageId ? ` messageId=${event.messageId}` : ""}${
          event.delta ? ` delta=${short(event.delta, 60)}` : ""
        }${event.runId ? ` runId=${short(event.runId, 20)}` : ""}`;
  return `cursor ${String(cursor).padStart(3)} op=${short(operationId, 16)} ${detail}`;
}

// --- The scripted adapters ---
const textAdapter = (name, model, chatStream) => ({
  kind: "text",
  name,
  model,
  "~types": {
    providerOptions: {},
    inputModalities: ["text"],
    messageMetadataByModality: {},
    toolCapabilities: [],
    toolCallMetadata: undefined,
    systemPromptMetadata: undefined,
  },
  chatStream,
  structuredOutput: () => Promise.reject(new Error("unexpected structured output")),
  supportsCombinedToolsAndSchema: () => true,
});

// The ids are different in each process, as the ids of a real Harness are: a
// thread must not get the same message id from two daemons.
const processTag = process.pid.toString(36);
let chunkCounter = 0;
const nextId = (prefix) => `${prefix}-${processTag}-${(chunkCounter += 1)}`;

/**
 * A scripted EXTERNAL-STYLE adapter. As an external Harness adapter does, one
 * call is one full turn of the "CLI": the tool activity comes as resolved
 * `TOOL_CALL_START/ARGS/END` + `TOOL_CALL_RESULT` events, and the run always
 * ends with `finishReason: "stop"`. So `chat()` has no tool phase.
 *
 * `turn(options, call)` gives the script of the call:
 * `{ text, tools?: [{ name, input, output, effect? }], before? }`.
 * `effect` runs when the "CLI" runs the tool (for example a file write).
 * `before` is awaited after `RUN_STARTED` (a gate that holds the turn).
 * `calls` gets the options of each call: `calls[n].messages` is the
 * conversation that the adapter got.
 */
export function scriptedExternalAdapter(turn, calls = []) {
  return textAdapter("scripted-external", "scripted-cli", async function* (options) {
    const call = calls.length;
    calls.push(options);
    const script = await turn(options, call);
    const runId = options.runId ?? nextId("run");
    const { threadId } = options;
    const stamp = () => ({ model: "scripted-cli", timestamp: Date.now() });
    yield { type: EventType.RUN_STARTED, runId, threadId, ...stamp() };
    if (script.before) await script.before(options);
    for (const tool of script.tools ?? []) {
      const toolCallId = nextId("toolu");
      const args = JSON.stringify(tool.input ?? {});
      yield { type: EventType.TOOL_CALL_START, toolCallId, toolCallName: tool.name, ...stamp() };
      yield { type: EventType.TOOL_CALL_ARGS, toolCallId, delta: args, args, ...stamp() };
      yield {
        type: EventType.TOOL_CALL_END,
        toolCallId,
        toolCallName: tool.name,
        input: tool.input ?? {},
        ...stamp(),
      };
      await tool.effect?.();
      yield {
        type: EventType.TOOL_CALL_RESULT,
        toolCallId,
        messageId: nextId("tool-result"),
        content: JSON.stringify(tool.output ?? { ok: true }),
        ...stamp(),
      };
    }
    const messageId = nextId("msg");
    yield { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant", ...stamp() };
    yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: script.text, ...stamp() };
    yield { type: EventType.TEXT_MESSAGE_END, messageId, ...stamp() };
    yield {
      type: EventType.RUN_FINISHED,
      runId,
      threadId,
      finishReason: "stop",
      usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
      ...stamp(),
    };
  });
}

/**
 * A scripted MODEL-PROVIDER-STYLE adapter, for the control of case 16. One
 * call is one model call. `step(options, call)` gives `{ text }` or
 * `{ toolCalls: [{ name, input }] }`. A tool call ends the run with
 * `finishReason: "tool_calls"`, so `chat()` runs the tool itself (a tool
 * phase) and calls the model again.
 */
export function scriptedModelAdapter(step, calls = []) {
  return textAdapter("scripted-model", "scripted-model", async function* (options) {
    const call = calls.length;
    calls.push(options);
    const script = await step(options, call);
    const runId = options.runId ?? nextId("run");
    const { threadId } = options;
    const stamp = () => ({ model: "scripted-model", timestamp: Date.now() });
    yield { type: EventType.RUN_STARTED, runId, threadId, ...stamp() };
    if (script.toolCalls) {
      for (const tool of script.toolCalls) {
        const toolCallId = nextId("call");
        yield { type: EventType.TOOL_CALL_START, toolCallId, toolCallName: tool.name, ...stamp() };
        yield {
          type: EventType.TOOL_CALL_ARGS,
          toolCallId,
          delta: JSON.stringify(tool.input ?? {}),
          ...stamp(),
        };
        yield {
          type: EventType.TOOL_CALL_END,
          toolCallId,
          toolCallName: tool.name,
          input: tool.input ?? {},
          ...stamp(),
        };
      }
      yield { type: EventType.RUN_FINISHED, runId, threadId, finishReason: "tool_calls", ...stamp() };
      return;
    }
    const messageId = nextId("msg");
    yield { type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant", ...stamp() };
    yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: script.text, ...stamp() };
    yield { type: EventType.TEXT_MESSAGE_END, messageId, ...stamp() };
    yield { type: EventType.RUN_FINISHED, runId, threadId, finishReason: "stop", ...stamp() };
  });
}
