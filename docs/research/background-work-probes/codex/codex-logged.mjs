#!/usr/bin/env node
// PROTOTYPE, not for a pull request. Starts the real `codex` CLI with the
// same arguments, and writes one line to `$SPAWN_LOG` when it starts and when
// it exits. `real-codex.mjs` counts the app-server processes of a case from
// it, and reads where the sandbox started the process. The stdio is
// inherited, so the JSON-RPC lines go to the real process.
import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";

const log = (entry) =>
  appendFileSync(process.env.SPAWN_LOG, `${JSON.stringify({ at: Date.now(), ...entry })}\n`);
const args = process.argv.slice(2);
const child = spawn(process.env.REAL_CODEX ?? "codex", args, {
  stdio: "inherit",
});
// The arguments have no prompt and no token: each one goes on stdin.
log({
  event: "start",
  pid: child.pid,
  args,
  cwd: process.cwd(),
  // The driver sets this for itself only. The sandbox must not pass it on.
  hasHostOnlyVariable: "PROBE_HOST_ONLY" in process.env,
  envNames: Object.keys(process.env).sort(),
});
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => {
  log({ event: "exit", pid: child.pid, code, signal });
  process.exit(code ?? 1);
});
