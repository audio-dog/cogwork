// PROTOTYPE, not for a pull request. The commands that a case gives the
// agent, and the checks of their OS processes and of the terminal files
// that the SDK writes.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { work, events } from "./cursor-probe-setup.mjs";
import { backgroundEvents } from "./cursor-probe-thread.mjs";

/** The terminal files that the SDK writes for the work folder: `~/.cursor/projects/<slug>/terminals/<shell id>.txt`. */
const terminalsDir = join(
  homedir(),
  ".cursor",
  "projects",
  work.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, ""),
  "terminals",
);
function terminalFiles() {
  if (!existsSync(terminalsDir)) return [];
  return readdirSync(terminalsDir)
    .filter((name) => /^\d+\.txt$/.test(name))
    .map((name) => {
      const text = readFileSync(join(terminalsDir, name), "utf8");
      const field = (key) => new RegExp(`^${key}: *(.*?) *$`, "m").exec(text)?.[1];
      return {
        shellId: name.slice(0, -4),
        pid: field("pid"),
        status: field("status"),
        command: field("command"),
        exitCode: field("exit_code"),
        endedAt: field("ended_at"),
      };
    });
}

// --- The prompts ---
// Each command of the probe has the tag of this run, so a check of the OS
// processes does not see the commands of another probe on this machine.
const tag = Math.random().toString(36).slice(2, 8);
/** The file that the command `name` writes when it completes. */
const fileOf = (name) => join(work, `${name}-${tag}.txt`);
/** The rows of `ps`. */
function psRows() {
  return execFileSync("ps", ["-axo", "pid=,ppid=,pgid=,command="], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\n")
    .flatMap((line) => {
      const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(line);
      return match
        ? [
            {
              pid: Number(match[1]),
              parentPid: Number(match[2]),
              group: Number(match[3]),
              command: match[4].slice(0, 70),
            },
          ]
        : [];
    });
}
/** The OS processes of one shell of the agent: the process `pid`, its process group, and each process below it. */
function processTree(pid) {
  const rows = psRows();
  const found = new Map();
  for (const row of rows) if (row.pid === pid || row.group === pid) found.set(row.pid, row);
  for (let parents = [pid]; parents.length > 0;) {
    const next = rows.filter((row) => parents.includes(row.parentPid));
    for (const row of next) found.set(row.pid, row);
    parents = next.map((row) => row.pid);
  }
  return [...found.values()].map((row) => `${row.pid} ${row.command}`);
}
/** The pid of each shell that the SDK started for a command of this run whose text has `marker`. */
function shellPids(marker) {
  const pids = new Set();
  for (const event of backgroundEvents)
    if (event.command?.includes(marker) && typeof event.pid === "number") pids.add(event.pid);
  for (const file of terminalFiles())
    if (file.command?.includes(marker) && file.pid) pids.add(Number(file.pid));
  return [...pids];
}
/**
 * The OS processes of the command `name` of this run. The command line of the
 * OS process does not have the text of the command, so the check uses the pid
 * that the SDK gives for the shell (the hook event, or the terminal file).
 */
const processesOf = (name) => shellPids(`${name}-${tag}`).flatMap(processTree);
/** The processes below the child program whose command line has `text`. */
function belowChild(text) {
  const childPid = events("child.open").at(-1)?.facts.pid;
  if (!childPid) return [];
  const rows = psRows();
  const found = [];
  for (let parents = [childPid]; parents.length > 0;) {
    const next = rows.filter((row) => parents.includes(row.parentPid));
    found.push(...next);
    parents = next.map((row) => row.pid);
  }
  return found.filter((row) => row.command.includes(text)).map((row) => `${row.pid} ${row.command}`);
}
const commandOf = (seconds, name) => `sleep ${seconds}; echo done > ${name}-${tag}.txt`;
const BACKGROUND = (seconds, name) =>
  `Start the shell command \`${commandOf(seconds, name)}\` as a BACKGROUND command (send it to the background immediately; do not wait for it to finish).`;
const END = "Then end your turn. Do NOT wait for the command, and do not check on it.";

export {
  terminalFiles,
  tag,
  fileOf,
  psRows,
  processTree,
  shellPids,
  processesOf,
  belowChild,
  commandOf,
  BACKGROUND,
  END,
};
