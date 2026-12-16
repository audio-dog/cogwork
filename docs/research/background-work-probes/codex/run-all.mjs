// PROTOTYPE, not for a pull request. Runs each case of `real-codex.mjs` in
// its own process, three at a time, and prints one line for each case. The
// full output of a case goes to `out/<title>.log`.
//
//   node run-all.mjs [title ...]
//
// The environment of `real-codex.mjs` applies (`PACKAGES_FROM`, `MODEL`).
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const only = process.argv.slice(2);
mkdirSync(join(here, "out"), { recursive: true });

/** The published packages with no patch: `@tanstack/ai` there has no `getLiveTurn`. */
const NO_PATCH = { PACKAGES_FROM: process.env.NO_PATCH_PACKAGES ?? "/tmp/cw1718/published" };

/** Each run: the case, the environment that it adds, and the title of its log. */
const runs = [
  // 7. A turn ends while a command runs; the report starts the wake turn.
  ["background-wake"],
  // 8. The mark Tool, the list of Codex, and the stop of one item.
  ["mark"],
  // 8. The same in Supervised: Codex asks for each command, and
  // `item/started` of the command has no `processId`.
  ["mark", { MODE: "supervised" }, "mark-supervised"],
  // 9. A Subagent that completes after the turn of its parent.
  ["subagent"],
  // 9, PO-05. A Subagent asks for an approval while no turn runs in the parent.
  ["subagent", { MODE: "supervised" }, "subagent-approval"],
  // 9, extra. The same with the Codex feature `wake_on_agent_messages` (under
  // development): a look only. Cogwork keeps that feature off.
  ["subagent", { WAKE_FLAG: "1" }, "subagent-wake-flag"],
  // 10. The Cogwork question Tool waits 330 seconds.
  ["ask-person"],
  // 10. The same with the default limit of Codex for an MCP tool call.
  ["ask-person", { TOOL_TIMEOUT: "default" }, "ask-person-default-timeout"],
  // 12. Stop with a steer in delivery: the three steps.
  ["stop-with-steer"],
  // 12. The Stop with no window: `turn/interrupt` first, then the give-up.
  ["stop-with-steer", { STOP_STEPS: "interrupt-first" }, "stop-with-steer-interrupt-first"],
  // 12. The same with only `session.cancel`: the defect.
  ["stop-with-steer", { STOP_STEPS: "c" }, "stop-with-steer-cancel-only"],
  // 12. The window: Codex takes the steer between step (b) and step (c).
  ["stop-with-steer", { STOP_STEPS: "gap" }, "stop-with-steer-window"],
  // 13. The wake turn in the session, and a held queue.
  ["wake"],
  // 14. A message of the person while only background work runs.
  ["message-during-background"],
  // 15. Stop ends the turn and each item of background work.
  ["stop-all"],
  // P. What ends with the process.
  ["process-end", { KILL: "sigkill" }, "process-end-sigkill"],
  ["process-end", { KILL: "sigterm" }, "process-end-sigterm"],
  ["process-end", { KILL: "sigkill-pid" }, "process-end-sigkill-pid"],
  ["process-end", { KILL: "stdin" }, "process-end-stdin"],
  // E. A call of a Cogwork Tool in each Permission mode.
  ["tool-approval", { MODE: "supervised", TOOL: "read" }, "e1-supervised-read-only"],
  ["tool-approval", { MODE: "supervised" }, "e2-supervised-open-world"],
  ["tool-approval", { MODE: "auto-accept-edits" }, "e2-auto-accept-edits-open-world"],
  ["tool-approval", { MODE: "full-access" }, "e3-full-access-open-world"],
  ["tool-approval", { MODE: "full-access", APPROVAL_POLICY: "never" }, "e3-full-access-never-open-world"],
  ["tool-approval", { MODE: "auto" }, "e4-auto-open-world"],
  // 13 and 7 with the second way of a wake turn: `session.send` with
  // `mode: 'followUp'` and an input id that Cogwork makes.
  ["wake", { WAKE_VIA: "send" }, "wake-via-send"],
  ["background-wake", { WAKE_VIA: "send" }, "background-wake-via-send"],
  // The cases that need no live turn, on the published packages with NO
  // patch (`NO_PATCH_PACKAGES`, default `/tmp/cw1718/published`).
  ["background-wake", NO_PATCH, "no-patch-background-wake"],
  ["mark", NO_PATCH, "no-patch-mark"],
  ["subagent", NO_PATCH, "no-patch-subagent"],
  ["subagent", { ...NO_PATCH, MODE: "supervised" }, "no-patch-subagent-approval"],
  ["ask-person", { ...NO_PATCH, PERSON_WAIT_MS: "20000" }, "no-patch-ask-person"],
  ["wake", NO_PATCH, "no-patch-wake"],
  ["wake", { ...NO_PATCH, WAKE_VIA: "send" }, "no-patch-wake-via-send"],
  ["message-during-background", NO_PATCH, "no-patch-message-during-background"],
  ["stop-all", NO_PATCH, "no-patch-stop-all"],
  ["process-end", { ...NO_PATCH, KILL: "sigkill" }, "no-patch-process-end-sigkill"],
].filter(([name, , title = name]) => only.length === 0 || only.includes(title));

function runCase([name, env, title = name]) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [join(here, "real-codex.mjs"), name], {
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("exit", (code) => {
      writeFileSync(join(here, "out", `${title}.log`), output);
      // The report ends at the first `}` that starts a line.
      const report = output.match(/REPORT (\{\n[\s\S]*?\n\})(\n|$)/);
      let line;
      try {
        const { result, assertions, failed } = JSON.parse(report[1]);
        line = `${result} (${assertions.total} assertions${assertions.failed.length > 0 ? `, FAILED: ${assertions.failed.map((entry) => entry.step).join("; ")}` : ""})${failed ? ` ${failed}` : ""}`;
      } catch {
        line = `NO REPORT (exit ${code}): ${output.slice(-300)}`;
      }
      console.log(`${title.padEnd(34)} ${line}`);
      done();
    });
  });
}

const queue = [...runs];
console.log(`TanStack AI packages: ${process.env.PACKAGES_FROM ?? "the packages of this repository"}`);
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      await runCase(next);
    }
  }),
);
