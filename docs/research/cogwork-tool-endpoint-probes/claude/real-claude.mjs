// PROTOTYPE, not for a pull request. It runs the cases of the ticket "Prototype the Cogwork Tool
// endpoint on each Harness" against the REAL `claude` CLI, through the Claude Agent SDK. No
// `@tanstack/ai-harness` session is here: each result has the label "ran, with no session".
//
// It reaches the model as the `env` block of `~/.claude/settings.json` says (a gateway, or with no
// such keys the Claude Code sign-in of this machine), and it uses a small amount of usage. See
// `modelAccessEnv` in `probe-setup.mjs`. If no model turn can run, each case uses host calls
// (`mcp_call`) and reports the agent part as BLOCKED (see `case-parts.mjs`).
//
//   npm install --ignore-scripts --omit=optional
//   node real-claude.mjs <case>        the full output goes to out/<case>.log also
//
// Environment:
//   ORIGIN   the origin of a daemon that runs. With no ORIGIN, the driver starts
//            `../endpoint/daemon.ts` on the port 47731.
//   CLAUDE   the CLI to start (default: `claude` on PATH)
//   MODEL    default `haiku`
//   AGENT    `off`: do not try a model turn, use host calls only

import { agent, preflight } from "./case-parts.mjs";
import { callCases } from "./cases-call.mjs";
import { daemonCases } from "./cases-daemon.mjs";
import { permissionCases } from "./cases-permission.mjs";
import { reachCases } from "./cases-reach.mjs";
import { timeCases } from "./cases-time.mjs";
import {
  checks,
  cliVersion,
  closeLog,
  log,
  model,
  modelAccess,
  modelAccessEnv,
  openDaemon,
  sdkVersion,
  sleep,
  which,
  work,
} from "./probe-setup.mjs";

const cases = { ...reachCases, ...callCases, ...permissionCases, ...timeCases, ...daemonCases };

if (!cases[which]) {
  console.error(`Usage: real-claude.mjs ${Object.keys(cases).join("|")}`);
  process.exit(2);
}
log(
  `case ${which}, Claude Code ${cliVersion}, Claude Agent SDK ${sdkVersion}, model ${model}, ran with no session, work folder ${work}`,
);
log(
  `MODEL ACCESS ${modelAccess}. The driver gives each Claude Code process these keys of the \`env\` block of ~/.claude/settings.json, and no other setting: ${JSON.stringify(Object.keys(modelAccessEnv))}`,
);
try {
  preflight();
  await cases[which](await openDaemon());
} catch (error) {
  log("THE CASE FAILED WITH AN ERROR", error?.stack ?? String(error));
  checks.push({ name: "the case ran to its end", pass: false });
}
const failed = checks.filter((item) => !item.pass);
const way = agent.ready ? "the agent way" : "THE HOST WAY ONLY, THE AGENT PART IS BLOCKED";
log(
  `RESULT ${failed.length === 0 ? "PASSED" : "FAILED"} (${way}): ${checks.length - failed.length} of ${checks.length} checks${failed.length === 0 ? "" : `; failed: ${failed.map((item) => item.name).join("; ")}`}`,
);
await sleep(300);
await closeLog();
process.exit(failed.length === 0 ? 0 : 1);
