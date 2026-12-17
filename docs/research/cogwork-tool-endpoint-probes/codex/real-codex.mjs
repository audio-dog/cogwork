// PROTOTYPE, not for a pull request. The Codex part of "Prototype the Cogwork Tool endpoint on
// each Harness" (https://github.com/audio-dog/cogwork/issues/1730).
//
// Each case drives the REAL `codex app-server` on its JSON-RPC wire, with the adapter
// `codex-adapter.mjs`. The adapter object keeps the app-server process of a thread for each turn.
// No session of `@tanstack/ai-harness` runs: each result is "ran, with no session". A case uses
// the Codex sign-in of this machine and a small amount of usage.
//
//   node real-codex.mjs <case>        (the list: `node real-codex.mjs`)
//
// The full output of the last run of a case is in `out/<case>.log`. No token is in a log.
//
// Environment:
//   ORIGIN          the address of a daemon that runs. With it, the driver starts no daemon.
//   PORT            the port of the daemon that the driver starts (default 47732)
//   CODEX           the CLI to start (default: `codex` on PATH)
//   MODEL, EFFORT   the model and the reasoning effort (default: gpt-6-luna, low)
//   TAP=1           put the tap `mcp-tap.mjs` between Codex and the daemon. The tap logs each
//                   MCP request of Codex. The address in the entry is then the address of the tap.
//   AUTH=env        write the token as `bearer_token_env_var` and not as `http_headers`
//   LOG_NAME        the name of the log file, if it is not the name of the case
import { makeCodexAdapter } from "./codex-adapter.mjs";
import { callCases } from "./codex-cases-call.mjs";
import { concurrentCases } from "./codex-cases-concurrent.mjs";
import { edgeCases } from "./codex-cases-edges.mjs";
import { permissionCases } from "./codex-cases-permission.mjs";
import { reachCases } from "./codex-cases-reach.mjs";
import { timeCases } from "./codex-cases-time.mjs";
import {
  EFFORT,
  MODEL,
  assertions,
  cliVersion,
  log,
  sleep,
  startDaemon,
  which,
  work,
} from "./codex-probe-setup.mjs";
import { startTap } from "./mcp-tap.mjs";

const cases = {
  ...reachCases,
  ...callCases,
  ...permissionCases,
  ...timeCases,
  ...edgeCases,
  ...concurrentCases,
};

/** The cases that run through the tap: the tap shows the MCP requests that Codex sends. */
const tapped = new Set(["c1-tap", "c2-no-token", "c9b"]);

if (!cases[which]) {
  console.error(`Usage: real-codex.mjs ${Object.keys(cases).join("|")}`);
  process.exit(1);
}
log(
  `case ${which}, ${cliVersion}, model ${MODEL} (${EFFORT}), work folder ${work}. Ran, with no session of @tanstack/ai-harness.`,
);
let daemon;
let adapter;
let tap;
try {
  daemon = await startDaemon();
  if (process.env.TAP === "1" || tapped.has(which)) {
    tap = await startTap(daemon.origin);
    log(`TAP between Codex and the daemon: ${tap.url} (the address in the entry of this run)`);
  }
  adapter = makeCodexAdapter({ daemon, entryUrl: tap?.url });
  await cases[which]({ daemon, adapter, tap });
} catch (error) {
  log("CASE FAILED", String(error?.stack ?? error));
  process.exitCode = 1;
}
await Promise.race([adapter?.closeAll().catch(() => undefined), sleep(10_000)]);
tap?.close();
const failed = assertions.filter((assertion) => !assertion.ok);
if (failed.length > 0) process.exitCode = 1;
log(
  `CASE-RESULT ${JSON.stringify({ case: which, passed: process.exitCode !== 1, assertions: assertions.length, failed: failed.map((assertion) => assertion.step) })}`,
);
if (daemon?.owned) daemon.child?.kill("SIGKILL");
process.exit(process.exitCode ?? 0);
