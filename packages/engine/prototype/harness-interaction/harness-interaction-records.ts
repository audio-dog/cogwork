// PROTOTYPE (#1735), not for a pull request. The record of each Harness
// process in the Data folder (PO-35), and the OS processes below a process
// (PO-41).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import * as Effect from "effect/Effect";
import * as ChildProcess from "effect/process/ChildProcess";
import type * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

export interface ProcessRecord {
  readonly pid: number;
  readonly startedAt: number;
  readonly harness: string;
}

export const processRecords = (dataDir: string) => {
  const path = join(dataDir, "harness-processes.json");
  const read = (): Record<string, ProcessRecord> => {
    try {
      return JSON.parse(readFileSync(path, "utf8"));
    } catch {
      return {};
    }
  };
  return {
    read,
    write: (threadId: string, value: ProcessRecord | undefined) => {
      const records = read();
      if (value) records[threadId] = value;
      else delete records[threadId];
      writeFileSync(path, JSON.stringify(records, null, 2));
    },
    clear: () => writeFileSync(path, "{}"),
  };
};

export const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

export const signalPid = (pid: number, signal: NodeJS.Signals) => {
  try {
    process.kill(pid, signal);
  } catch {}
};

export const descendantsOf = (spawner: ChildProcessSpawner.ChildProcessSpawner["Service"], root: number) =>
  spawner.string(ChildProcess.make("ps", ["-A", "-o", "pid=,ppid="])).pipe(
    Effect.map((text) => {
      const rows = text
        .split("\n")
        .map((line) => line.trim().split(/\s+/).map(Number))
        .filter(([pid, ppid]) => Number.isFinite(pid) && Number.isFinite(ppid));
      const found = new Set<number>();
      let frontier = [root];
      while (frontier.length > 0) {
        const next = rows.filter(([, ppid]) => frontier.includes(ppid!)).map(([pid]) => pid!);
        for (const pid of next) found.add(pid);
        frontier = next;
      }
      return found;
    }),
    Effect.orElseSucceed(() => new Set<number>()),
  );
