// PROTOTYPE (#1693), not for a pull request. The Fake Harness CLI: it
// replays the recording in FAKE_HARNESS_RECORDING at its stdio. The next line
// that the adapter writes must equal the next expected line (strict replay).
// It keeps the order of the lines and does not wait for their times.
import { appendFileSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline";

import { mcpSession } from "../endpoint/mcp-client.mjs";
import { markReached, sameLine, toFixed, toMachine, volatilePairs } from "./format.mjs";

const folder = process.cwd();
const entries = readFileSync(process.env.FAKE_HARNESS_RECORDING, "utf8")
  .split("\n")
  .filter((line) => line.trim() !== "")
  .map((line) => JSON.parse(line))
  .filter((entry) => ["start", "in", "out", "exit", "call", "mark"].includes(entry.type));

// The cogwork entry that the adapter wrote: Claude Code gets it in the
// initialize request, Codex in the config of thread/start.
const entryPaths = [
  (frame) => frame?.request?.mcpServers?.cogwork,
  (frame) => frame?.params?.config?.["mcp_servers.cogwork"],
];
const learned = { origin: undefined, token: undefined };
const learnEntry = (line) => {
  const frame = (() => {
    try {
      return JSON.parse(line);
    } catch {
      return undefined;
    }
  })();
  const entry = entryPaths.map((path) => path(frame)).find((value) => value?.url);
  if (!entry) return;
  const authorization = (entry.headers ?? entry.http_headers)?.Authorization ?? "";
  learned.origin = entry.url.replace(/\/mcp$/, "");
  learned.token = authorization.replace(/^Bearer /, "");
};
const endpointOf = (text) =>
  text.replaceAll(learned.token || "\u0000", "<token>").replaceAll(learned.origin || "\u0000", "<endpoint>");
const session = { endpoint: undefined };
const openEndpoint = async () => {
  if (session.endpoint) return session.endpoint;
  const endpoint = mcpSession({ url: `${learned.origin}/mcp`, token: learned.token });
  await endpoint.open();
  session.endpoint = endpoint;
  return endpoint;
};

const report = (value) => {
  if (process.env.FAKE_HARNESS_REPORT)
    appendFileSync(process.env.FAKE_HARNESS_REPORT, `${JSON.stringify({ pid: process.pid, ...value })}\n`);
};

const exitAfterFlush = (code) => process.stdout.write("", () => process.exit(code));

const fail = (reason, detail) => {
  report({ result: "mismatch", reason, ...detail });
  process.stderr.write(`fake harness: ${reason}\n${JSON.stringify(detail).slice(0, 2000)}\n`);
  exitAfterFlush(3);
  return new Promise(() => {});
};

const input = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
const take = async () => {
  const next = await input.next();
  if (next.done) return undefined;
  learnEntry(next.value);
  return toFixed(endpointOf(next.value), folder);
};

const bindings = new Map();
const bound = (line) => [...bindings].reduce((text, [from, to]) => text.replaceAll(from, to), line);

const steps = {
  start: async (entry) => {
    const actual = process.argv.slice(2).map((arg) => toFixed(endpointOf(arg), folder));
    if (JSON.stringify(actual) !== JSON.stringify(entry.args)) return fail("different arguments", { expected: entry.args, actual });
  },
  call: async (entry) => {
    const endpoint = await openEndpoint();
    const { input, meta } = JSON.parse(toMachine(bound(JSON.stringify({ input: entry.input, meta: entry.meta })), folder));
    const reply = await endpoint.call(entry.tool, input, meta);
    report({ result: "called", tool: entry.tool, status: reply.status, answered: reply.message?.result !== undefined });
  },
  mark: (entry) => markReached(process.env.FAKE_HARNESS_MARKS, entry.name),
  in: async (entry) => {
    process.stdout.write(`${toMachine(bound(entry.line), folder)}\n`);
  },
  out: async (entry, index) => {
    const actual = await take();
    if (actual === undefined) return fail("the input ended", { index, expected: entry.line });
    if (!sameLine(entry.line, actual)) return fail("a different line", { index, expected: entry.line, actual });
    for (const [from, to] of volatilePairs(entry.line, actual)) bindings.set(from, to);
  },
  exit: async (entry) => {
    const extra = await take();
    if (extra !== undefined) return fail("a line after the last expected line", { actual: extra });
    report({ result: "replayed", lines: entries.length });
    if (entry.signal) return process.kill(process.pid, entry.signal);
    exitAfterFlush(entry.code ?? 0);
  },
};

for (const [index, entry] of entries.entries()) await steps[entry.type](entry, index);
