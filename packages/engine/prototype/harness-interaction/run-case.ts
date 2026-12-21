// PROTOTYPE (#1735): run cases against the real Harness.
//   tsx run-case.ts codex|claude 1 2 3 ...
import { type CaseBody, type Harness, runCase } from "./cases-common";
import * as Crash from "./cases-crash";
import * as Daemon from "./cases-daemon";
import * as FirstKinds from "./cases-first-kinds";
import * as Measure from "./cases-measure";
import * as Process from "./cases-process";
import * as Record from "./cases-record";
import * as Requests from "./cases-requests";

const cases: Record<string, { body: CaseBody; env?: Record<string, string> }> = {
  ht1: { body: Record.ht1 },
  "ht2-01": { body: FirstKinds.ht2_01 },
  "ht4-01": { body: FirstKinds.ht4_01 },
  "ht5-01": { body: FirstKinds.ht5_01, env: { PROTOTYPE_IDLE_MS: String(FirstKinds.HT5_IDLE_MS) } },
  "1": { body: Process.case1 },
  "2": { body: Process.case2 },
  "3": { body: Process.case3, env: { PROTOTYPE_IDLE_MS: "8000" } },
  "4": { body: Process.case4, env: { PROTOTYPE_IDLE_MS: "8000" } },
  "5": { body: Process.case5 },
  "6": { body: Process.case6 },
  "8": { body: Requests.case8 },
  "9": { body: Requests.case9 },
  "10": { body: Requests.case10 },
  "11": { body: Requests.case11 },
  "13": { body: Crash.case13 },
  "15": { body: Crash.case15 },
  "16": { body: Daemon.case16 },
  "18": { body: Daemon.case18, env: { PROTOTYPE_HOLD_INPUT_MS: "20000" } },
  "19": { body: Daemon.case19 },
  "20": { body: Daemon.case20 },
  "21": { body: Daemon.case21 },
  "22": { body: Measure.case22 },
};

const [harness, ...names] = process.argv.slice(2) as [Harness, ...Array<string>];
for (const name of names) {
  const entry = cases[name];
  if (!entry) {
    console.log(`no case ${name}`);
    continue;
  }
  const result = await runCase(harness, `case-${name.padStart(2, "0")}`, entry.body, entry.env);
  console.log(`RESULT ${harness} case ${name}: ${result.result}${result.error ? ` (${result.error})` : ""}`);
}
process.exit(0);
