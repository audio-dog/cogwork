// PROTOTYPE (#1693), not for a pull request. The recorder: a tap at the stdio
// of each Harness process. It writes each line in each direction, in the
// order of the bytes, and the exit. The runner adds the header.
import { appendFileSync } from "node:fs";

import { toFixed } from "./fake/format.mjs";
import type { ProcessExit, ProcessSpec } from "./harness-process";

export interface Recorder {
  readonly outBytes: (chunk: Uint8Array) => void;
  readonly inBytes: (chunk: Uint8Array) => void;
  readonly exit: (status: ProcessExit) => void;
}

const linesOf = (emit: (line: string) => void) => {
  const decoder = new TextDecoder();
  let pending = "";
  return (chunk: Uint8Array) => {
    pending += decoder.decode(chunk, { stream: true });
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) emit(line);
  };
};

export const recorderFor = (spec: ProcessSpec, path = process.env.HARNESS_RECORD_TO): Recorder | undefined => {
  if (!path) return undefined;
  const startedAt = Date.now();
  const write = (entry: Record<string, unknown>) =>
    appendFileSync(path, `${JSON.stringify({ ...entry, at: Date.now() - startedAt })}\n`);
  const lineEntry = (type: "out" | "in") => (line: string) => write({ type, line: toFixed(line, spec.cwd) });
  write({ type: "start", args: spec.args.map((arg) => toFixed(arg, spec.cwd)) });
  return {
    outBytes: linesOf(lineEntry("out")),
    inBytes: linesOf(lineEntry("in")),
    exit: (status) => write({ type: "exit", ...(status._tag === "Exited" ? { code: status.code } : { signal: status.signal }) }),
  };
};
