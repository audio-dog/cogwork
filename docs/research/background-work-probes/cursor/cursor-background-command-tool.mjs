// PROTOTYPE, not for a pull request. Choice 3 for background work on Cursor: a
// Cogwork Tool that starts the background command. The layer of Cogwork above
// the session starts the command itself (not the shell tool of the SDK), so
// it has the id, the pid, the exit code, the output and the stop with NO
// change to `@cursor/sdk`.
//
// The agent gets two custom tools of the SDK:
//   `background-command`  start a command that continues after the turn
//   `mark`                mark a command of `background-command`
import { spawn } from "node:child_process";

import { facts, log, short, toolDefinition, work } from "./cursor-probe-setup.mjs";

/** The commands that Cogwork started and that did not end: id -> entry. */
const commands = new Map();
/** Each event of a command (`started`, `ended`), as it came. */
const commandEvents = [];
const commandListeners = new Set();
let commandCount = 0;

function emit(event) {
  commandEvents.push({ at: Date.now(), ...event });
  log(`COMMAND ${event.event}`, short(event));
  for (const listener of commandListeners) listener(event);
}

function outcomeOf(entry, code) {
  if (entry.stopRequested) return "stopped";
  return code === 0 ? "completed" : "failed";
}

/** The Cogwork Tool that starts a background command. It returns the id at once. */
const backgroundCommand = toolDefinition({
  name: "background-command",
  description:
    "Start a shell command that must continue after your turn ends (a build, a test run, a server, a long wait). " +
    "Use this tool for EACH command that must continue after your turn ends. " +
    "Do NOT use your shell tool for such a command, and do not use the background mode of your shell tool: " +
    "a command of your shell tool is stopped when your turn ends. " +
    "The tool returns immediately with the `id` of the command. The command runs in the work folder. " +
    "The system sends you a report with the exit code and the output when the command ends.",
  inputSchema: {
    type: "object",
    properties: { command: { type: "string" }, description: { type: "string" } },
    required: ["command"],
    additionalProperties: false,
  },
}).server((input) => {
  commandCount += 1;
  const id = `command-${commandCount}`;
  // `detached`: the command is the leader of its own process group, so one
  // signal to the group stops the shell and each process below it.
  const child = spawn("/bin/sh", ["-c", input.command], {
    cwd: work,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const entry = {
    id,
    pid: child.pid,
    command: input.command,
    description: input.description,
    output: "",
    stopRequested: false,
    startedAt: Date.now(),
  };
  commands.set(id, entry);
  child.stdout.on("data", (chunk) => (entry.output += chunk));
  child.stderr.on("data", (chunk) => (entry.output += chunk));
  facts.record({ type: "background.started", id, kind: "command", label: input.command });
  emit({ event: "started", id, pid: entry.pid, command: entry.command });
  child.on("close", (code, signal) => {
    commands.delete(id);
    facts.record({ type: "background.ended", id, outcome: outcomeOf(entry, code) });
    emit({
      event: "ended",
      id,
      pid: entry.pid,
      command: entry.command,
      // Stopped by `stopCommand` of Cogwork, not by itself.
      stopped: entry.stopRequested,
      exitCode: code ?? undefined,
      signal: signal ?? undefined,
      output: entry.output,
      ms: Date.now() - entry.startedAt,
    });
  });
  return { id };
});

/** The mark Tool for a command of `background-command`. It does not block. */
const commandMarkCalls = [];
const commandMark = toolDefinition({
  name: "mark",
  description:
    "Mark a command that you started with `background-command`. `id` is the id that `background-command` returned. " +
    "`mark` is `wait` when you wait for the command and want to get its result, or `needs-person` when the command waits for an action of the person. " +
    "The tool returns immediately.",
  inputSchema: {
    type: "object",
    properties: { id: { type: "string" }, mark: { type: "string", enum: ["wait", "needs-person"] } },
    required: ["id", "mark"],
    additionalProperties: false,
  },
}).server((input) => {
  const entry = commands.get(String(input.id).trim());
  const result = entry ? { matched: true, id: entry.id } : { matched: false };
  if (entry) {
    entry.mark = input.mark;
    facts.record({ type: "background.marked", id: entry.id, mark: input.mark });
  }
  commandMarkCalls.push({ input, result });
  log("TOOL mark", short({ input, result }));
  return result;
});

/** Stop ONE command: a signal to its process group. Its `ended` event has `stopped: true`. */
function stopCommand(id) {
  const entry = commands.get(id);
  if (!entry) return { found: false };
  entry.stopRequested = true;
  process.kill(-entry.pid, "SIGTERM");
  return { found: true, id, pid: entry.pid };
}

/** The report of a command that ended: the real exit code and the output. */
const commandReportOf = (event) =>
  `Background command completed (exit ${event.exitCode}): ${event.command}\n\nOutput:\n${event.output.slice(0, 2000)}\n\n` +
  `(This message is a report from the system, not from the person. The command id was ${event.id}.) ` +
  "Reply with one line that starts with REPORT-RECEIVED and gives the command id, the exit code, and the output of the command.";

/** The next event of a command that `test` accepts. */
function nextCommandEvent(test, timeoutMs = 60_000) {
  const seen = commandEvents.find(test);
  if (seen) return Promise.resolve(seen);
  return new Promise((done, fail) => {
    const timer = setTimeout(() => {
      commandListeners.delete(listener);
      fail(new Error(`Timeout (${timeoutMs} ms): no event of a command`));
    }, timeoutMs);
    const listener = (event) => {
      if (!test(event)) return;
      clearTimeout(timer);
      commandListeners.delete(listener);
      done(event);
    };
    commandListeners.add(listener);
  });
}

export {
  commands,
  commandEvents,
  commandListeners,
  backgroundCommand,
  commandMarkCalls,
  commandMark,
  stopCommand,
  commandReportOf,
  nextCommandEvent,
};
