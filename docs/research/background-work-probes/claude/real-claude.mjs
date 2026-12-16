// PROTOTYPE, not for a pull request. It runs the cases of the ticket
// "Prototype background work, the wake turn and the mark Tool on each
// Harness" against the REAL `claude` CLI, through ONE `@tanstack/ai-harness`
// session and the adapter `claude-background-probe-adapter.mjs`.
//
// It uses the Claude Code sign-in of this machine and a small amount of usage.
//
//   npm install --ignore-scripts
//   node real-claude.mjs <case>
//
// Environment:
//   PACKAGES_FROM  folders with `node_modules/@tanstack/*`, with `:` between
//                  them. Default: the packages that Cogwork installs.
//   CLAUDE         the CLI to start (default: `claude` on PATH)
//   MODEL          default `haiku`
import { checks, cliVersion, host, log, sdkVersion, sleep, which, wireLog, work } from "./claude-probe-setup.mjs";
import { backgroundCases } from "./claude-cases-background.mjs";
import { processCases } from "./claude-cases-process.mjs";
import { stopCases } from "./claude-cases-stop.mjs";
import { wakeCases } from "./claude-cases-wake.mjs";

const cases = { ...backgroundCases, ...wakeCases, ...stopCases, ...processCases };

if (!cases[which]) {
  console.error(`Usage: real-claude.mjs ${Object.keys(cases).join("|")}`);
  process.exit(1);
}
log(`case ${which}, CLI ${cliVersion}, SDK ${sdkVersion}, work folder ${work}, wire log ${wireLog}`);
try {
  await cases[which]();
} catch (error) {
  log("THE CASE FAILED WITH AN ERROR", error?.stack ?? String(error));
  checks.push({ name: "the case ran to its end", pass: false });
}
const failed = checks.filter((item) => !item.pass);
log(
  `RESULT ${failed.length === 0 ? "PASSED" : "FAILED"}: ${checks.length - failed.length} of ${checks.length} checks`,
);
await Promise.race([host.close(), sleep(5000)]);
process.exit(failed.length === 0 ? 0 : 1);
