// PROTOTYPE, not for a pull request. The Cursor probe of "Prototype the
// checkpoint and the rewind" (https://github.com/audio-dog/cogwork/issues/1741).
//
// The driver stands for the Cogwork engine: it holds the credential, it takes
// each checkpoint with the Git module (`../git/checkpoint-promise.ts`), and it
// opens each Session. A **Session** is the conversation of one Harness inside
// a thread. Here one Session is one SDK agent of the PUBLISHED `@cursor/sdk`
// (no patch), in a child process, behind one `@tanstack/ai-harness` session.
//
//   <repository>/node_modules/.bin/node real-cursor.mjs <case>
//
// Cases (the numbers are those of the ticket):
//   6    the turn diff (GC-43): one file through the edit tool, a different
//        file through a shell command, then a turn that changes nothing
//   14   the rewind of the conversation on a Harness with no native call
//        (GC-52, PH-82): a new Session with a portable handoff
//
// Each run works in a new Git repository below `/tmp/wf1741/cursor/`. The
// output goes to the console and to `out/<case>.log`.
//
// Environment:
//   CURSOR_MODEL    default `composer-2.5`.
//   LOG_NAME        the name of the log file. Default: the case.
//   PACKAGES_FROM   folders with `node_modules/@tanstack/*`, with `:` between
//                   them. Default: `packages/claude-code:packages/cursor-acp`
//                   of this repository.
//   PROBE_REAL_HOME `1`: the child keeps the home folder of the person. The
//                   default is a test home in the state folder of the run.
import { relative } from "node:path";

import {
  failures,
  finish,
  log,
  model,
  repositoryOfCogwork,
  roots,
  scrub,
  sdkVersion,
  versions,
  which,
  credential,
} from "./cursor-probe-setup.mjs";

const cases = {
  6: async () => (await import("./cursor-case-turn-diff.mjs")).caseTurnDiff(),
  14: async () => (await import("./cursor-case-rewind.mjs")).caseRewind(),
};

if (!cases[which]) {
  console.error(`Usage: real-cursor.mjs ${Object.keys(cases).join("|")}`);
  process.exit(1);
}

log(
  `case ${which}, @cursor/sdk ${sdkVersion} (published, no patch), model ${model}, credential method ${credential.method}, packages ${JSON.stringify(versions)} from ${roots.map((root) => relative(repositoryOfCogwork, root)).join(":")} of the repository, node ${process.version}`,
);
let exitCode = 0;
let extra;
try {
  extra = await cases[which]();
} catch (error) {
  exitCode = 1;
  failures.push(`the case threw: ${error?.message}`);
  log("CASE THREW", scrub(error?.stack ?? String(error)));
} finally {
  await finish(extra);
}
process.exit(exitCode || (failures.length ? 3 : 0));
