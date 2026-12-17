import { caseMain } from "./cases-15-main.mjs";
// PROTOTYPE, not for a pull request. The cases of the ticket "Prototype the
// checkpoint and the rewind" that are about `@tanstack/ai-harness`: case 15
// (`session.revert`) and case 16 (the `snapshots()` plugin).
//
//   ../../../../node_modules/.bin/node run.mjs <case>
//
// The cases with the scripted adapters use no model and no network:
//   15-main      three turns, a revert, a fourth turn, a restart
//   15-edges     unrevert, a revert forward, the first message, an unknown id
//   15-busy      a revert while a turn runs, with a queued input, with a request
//   15-restart   the daemon is killed between the revert and the fourth turn
//   15-own-cut   the same flow with a cut that a Cogwork plugin makes itself
//   15-truncate  the control for SS-20: keepLogRecords 'since-snapshot' deletes records
//   16-scripted  snapshots() with the scripted external-style adapter
//   16-control   snapshots() with a model-provider style adapter and a tool phase
//
// The cases with the real `claude` CLI are in `run-claude.mjs`.
//
// Each case writes `out/<case>.log`.
import { caseOwnCut, caseRestart, restartPhaseOne } from "./cases-15-restart.mjs";
import { caseBusy, caseEdges, caseTruncate } from "./cases-15.mjs";
import { caseSnapshotsControl, caseSnapshotsScripted } from "./cases-16.mjs";
import { check, log, versions, writeLog } from "./probe-setup.mjs";

const cases = {
  "15-main": caseMain,
  "15-edges": caseEdges,
  "15-busy": caseBusy,
  "15-restart": caseRestart,
  "15-own-cut": caseOwnCut,
  "15-truncate": caseTruncate,
  "16-scripted": caseSnapshotsScripted,
  "16-control": caseSnapshotsControl,
};
const which = process.argv[2];

if (which === "15-restart:phase-1") {
  await restartPhaseOne();
} else if (!cases[which]) {
  console.error(`Usage: run.mjs ${Object.keys(cases).join("|")}`);
  process.exit(1);
} else {
  log(`case ${which}, node ${process.version}, packages ${JSON.stringify(versions)}`);
  try {
    await cases[which]();
  } catch (error) {
    log("THE CASE FAILED WITH AN ERROR", error?.stack ?? String(error));
    check("the case ran to its end", false);
  }
  process.exit(writeLog(which) ? 0 : 1);
}
