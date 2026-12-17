import { rewindCases } from "./claude-case-rewind.mjs";
import { threadMoveCases } from "./claude-case-thread-move.mjs";
import { turnDiffCases } from "./claude-case-turn-diff.mjs";
// PROTOTYPE, not for a pull request. It runs the cases of the ticket
// "Prototype the checkpoint and the rewind" (#1741) against the REAL `claude`
// CLI, through ONE `@tanstack/ai-harness` session and the adapter
// `claude-probe-adapter.mjs`.
//
// It uses the Claude Code sign-in of this machine and a small amount of usage.
//
//   npm install --ignore-scripts
//   ../../../../node_modules/.bin/node real-claude.mjs <case> > out/<log name>.log
//
// Cases:
//   turn-diff      case 6: the turn diff of two checkpoints
//   rewind         case 12: the rewind of the conversation, in one session
//   rewind-points  case 12: the other rewind points (ran, with no session)
//   resume-folder  case 17: `resume` in a different folder (ran, with no session)
//   thread-move    case 17: `thread_move` in the middle of a turn, in one session
//                  (END=term|interrupt, CONTINUE=message|env|none, TOOL_SEARCH=on)
// Environment:
//   PACKAGES_FROM  folders with `node_modules/@tanstack/*`, with `:` between
//                  them. Default: the packages that Cogwork installs.
//   CLAUDE         the CLI to start (default: `claude` on PATH)
//   MODEL          default `haiku`
import {
  checks,
  cliVersion,
  host,
  log,
  model,
  runFolder,
  sdkVersion,
  sleep,
  versions,
  which,
} from "./claude-probe-setup.mjs";

const cases = { ...turnDiffCases, ...rewindCases, ...threadMoveCases };

if (!cases[which]) {
  console.error(`Usage: real-claude.mjs ${Object.keys(cases).join("|")}`);
  process.exit(1);
}
log(
  `case ${which}, CLI ${cliVersion}, SDK ${sdkVersion}, model ${model}, packages ${JSON.stringify(versions)}`,
);
log(`run folder ${runFolder}`);
try {
  await cases[which]();
} catch (error) {
  log("THE CASE FAILED WITH AN ERROR", error?.stack ?? String(error));
  checks.push({ name: "the case ran to its end", pass: false });
}
const failed = checks.filter((item) => !item.pass);
log(
  `RESULT ${failed.length === 0 ? "PASSED" : "FAILED"}: ${checks.length - failed.length} of ${checks.length} checks${failed.length === 0 ? "" : `; failed: ${failed.map((item) => item.name).join(" | ")}`}`,
);
await Promise.race([host.close(), sleep(5000)]);
process.exit(failed.length === 0 ? 0 : 1);
