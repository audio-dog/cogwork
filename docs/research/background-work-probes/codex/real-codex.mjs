// PROTOTYPE, not for a pull request. The Codex part of "Prototype background
// work, the wake turn and the mark Tool on each Harness"
// (https://github.com/audio-dog/cogwork/issues/1718).
//
// Each case drives the REAL `codex app-server` through ONE
// `@tanstack/ai-harness` session, with the adapter `codex-probe-adapter.mjs`
// in the mode `process: 'session'`: the adapter object keeps the app-server
// of the thread across turns. It uses the Codex sign-in of this machine and
// a small amount of usage.
//
//   node real-codex.mjs <case>        (the list: `node real-codex.mjs`)
//
// Environment:
//   PACKAGES_FROM   folders with `node_modules/@tanstack/*`, with `:` between
//                   them. Default: `packages/claude-code:packages/codex-cli`
//                   of this repository (the patched packages of Cogwork).
//   CODEX           the CLI to start (default: `codex` on PATH)
//   MODEL, EFFORT   the model and the reasoning effort
//   MODE            the Permission mode: `supervised`, `auto-accept-edits`,
//                   `auto`, `full-access` (default). ADR 0052 gives the Codex
//                   values of each mode.
//   PERSON_WAIT_MS  `ask-person`: how long the person waits (default 330000)
//   TOOL_TIMEOUT    `ask-person`: `tool_timeout_sec` of the bridge (default
//                   600; `default`: do not send it)
//   STOP_STEPS      `stop-with-steer`: `abc` (default), `c` (only the cancel),
//                   `gap` (wait between (b) and (c) until Codex takes the
//                   steer), `interrupt-first` (`turn/interrupt` before the
//                   give-up: no window)
//   KILL            `process-end`: `stdin`, `sigterm`, `sigkill` (default),
//                   `sigkill-pid` (only the app-server process)
//   WAKE_VIA        how Cogwork starts a wake turn: `note` (default, the
//                   `note(text, { wake: true })` of a session plugin) or
//                   `send` (`session.send` with `mode: 'followUp'` and an
//                   input id that Cogwork makes)
//
// With `PACKAGES_FROM` of the published packages with no patch,
// `@tanstack/ai/adapter-internals` has no `getLiveTurn`. Then the adapter
// takes no steer, and it gives no request of a turn to the session. The
// cases that need no live turn run on those packages.

import { backgroundCases } from "./codex-cases-background.mjs";
import { processCases } from "./codex-cases-process.mjs";
import { stopCases } from "./codex-cases-stop.mjs";
import { toolCases } from "./codex-cases-tools.mjs";
import { wakeCases } from "./codex-cases-wake.mjs";
import { host } from "./codex-probe-cogwork.mjs";
import { report } from "./codex-probe-report.mjs";
import {
  which,
  versions,
  roots,
  hasLiveTurn,
  cliVersion,
  work,
  logs,
  log,
  sleep,
  MODEL,
  EFFORT,
  mode,
  wakeVia,
} from "./codex-probe-setup.mjs";

const cases = { ...backgroundCases, ...wakeCases, ...stopCases, ...toolCases, ...processCases };

if (!cases[which]) {
  console.error(`Usage: real-codex.mjs ${Object.keys(cases).join("|")}`);
  process.exit(1);
}
log(
  `case ${which}, ${cliVersion}, model ${MODEL} (${EFFORT}), mode ${mode}, work folder ${work}, logs ${logs}`,
);
log(`PACKAGES from ${roots.join(":")}: ${JSON.stringify(versions)}`);
log(
  hasLiveTurn
    ? "LIVE TURN present: `@tanstack/ai/adapter-internals` has `getLiveTurn` (the patched packages)."
    : "LIVE TURN ABSENT: `@tanstack/ai/adapter-internals` has no `getLiveTurn` (the packages with NO patch). The adapter takes no steer, and it gives no request of a turn to the session.",
);
log(
  `WAKE the way of a wake turn: ${wakeVia === "send" ? "session.send(text, { mode: 'followUp', inputId: 'wake-<n>' })" : "note(text, { wake: true }) of a session plugin"}`,
);
try {
  await cases[which]();
} catch (error) {
  log("CASE FAILED", String(error?.stack ?? error));
  await report(undefined, { failed: String(error) }).catch(() => {});
  process.exitCode = 1;
}
await Promise.race([host.close(), sleep(10_000)]);
process.exit(process.exitCode ?? 0);
