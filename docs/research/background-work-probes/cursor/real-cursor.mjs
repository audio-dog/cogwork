// PROTOTYPE, not for a pull request. The Cursor probe of "Prototype background
// work, the wake turn and the mark Tool on each Harness"
// (https://github.com/audio-dog/cogwork/issues/1718).
//
// The driver stands for the Cogwork engine: it holds the credential, it owns
// the adapter object AND one `@tanstack/ai-harness` session, and it has the
// functions of the layer above the session (the report of background work,
// the wake turn, Stop). The adapter (`cursor-child-adapter.mjs`) starts
// `cursor-sdk-child.mjs` with `sandbox.process.spawn`. The SDK is loaded in
// that child only, and the child lives for the thread.
//
//   node real-cursor.mjs <case>        one case for each process
//
// Cases (the numbers are those of the ticket):
//   11-published   a background shell on the PUBLISHED SDK (no hook)
//   11             a background shell: start, exit between turns, the wake
//                  turn through a message, the mark Tool (custom tool)
//   11-mcp         the mark Tool on the HTTP tool bridge (an MCP server)
//   11-stop-one    the stop of ONE shell of two
//   11b            a Subagent, and a steer while it runs
//   12-baseline    `session.cancel` only, with a steer in delivery
//   12             Stop in three steps, with a steer in delivery
//   12-taken       Stop in three steps, at the moment the adapter gives the
//                  steer to the SDK
//   12-taken-late  Stop in three steps, STOP_AFTER_MS (default 120) after
//                  the adapter gave the steer to the SDK
//   12-delivered   Stop in three steps, after the SDK answered the steer
//   12-real        Stop in three steps, with a steer in the REAL delivery of
//                  the SDK (no delay of the probe): a Subagent runs, so
//                  `run.steer()` waits; the Stop comes 1500 ms after
//   13             the wake turn in the session, and what the queue needs
//   14             a message of the person while only background work runs
//   15             Stop ends the turn and each item of background work
//   15-published   `run.cancel()` and a background shell on the published SDK
//   P-stdin, P-term, P-kill, P-kill-group
//                  the child ends while a background shell runs
//   P-term-nostop  the same as P-term, but the child program does not stop
//                  its shells when it ends: what the SDK does itself
//   Q              the question Tool `ask-person` waits 330 s
//   background-tool  choice 3: a Cogwork Tool starts the background command
//                  (the published SDK, no hook)
//
// Environment:
//   PACKAGES_FROM   folders with `node_modules/@tanstack/*`, with `:` between
//                   them. Default: `packages/claude-code:packages/cursor-acp`
//                   of this repository (the patched packages of Cogwork).
//                   With packages that have no patch (no live turn), a turn
//                   has no steer and no question.
//   SDK_FROM        a folder with `node_modules/@cursor/sdk` for the child.
//                   Default: this folder.
//   SDK_SANDBOX     `1`: the sandbox of the SDK is on.
//   CURSOR_MODEL    default `default`.
//   PERSON_WAIT_MS  how long the person waits in `Q` (default 330000).
//   WAKE_VIA        how the layer above starts a wake turn: `note` (default,
//                   `ctx.session.note(text, { wake: true })`) or `send`
//                   (`session.send(text, { mode: "followUp", inputId })`).
//   TOOL_HINT       `prompt`: the prompt of `background-tool` names the Tool.
import { commands, stopCommand } from "./cursor-background-command-tool.mjs";
import { backgroundToolCases } from "./cursor-cases-background-tool.mjs";
import { backgroundCases } from "./cursor-cases-background.mjs";
import { processCases } from "./cursor-cases-process.mjs";
import { questionCases } from "./cursor-cases-question.mjs";
import { stopCases } from "./cursor-cases-stop.mjs";
import { subagentCases } from "./cursor-cases-subagent.mjs";
import { wakeCases } from "./cursor-cases-wake.mjs";
import { tag, processTree, shellPids } from "./cursor-probe-commands.mjs";
import {
  which,
  roots,
  versions,
  hasLiveTurn,
  sdkVersion,
  work,
  state,
  log,
  sleep,
  short,
  probe,
  events,
  isAlive,
  credential,
  failures,
} from "./cursor-probe-setup.mjs";
import { adapter, host, wakeVia } from "./cursor-probe-thread.mjs";

const cases = {
  ...backgroundCases,
  ...subagentCases,
  ...stopCases,
  ...wakeCases,
  ...processCases,
  ...questionCases,
  ...backgroundToolCases,
};

if (!cases[which]) {
  console.error(`Usage: real-cursor.mjs ${Object.keys(cases).join("|")}`);
  process.exit(1);
}

log(
  `case ${which}, @cursor/sdk ${sdkVersion}, credential method ${credential.method}, packages ${JSON.stringify(versions)} from ${roots.join(":")}, live turn ${hasLiveTurn ? "present" : "ABSENT (the packages have no patch)"}, wake via ${wakeVia}, work folder ${work}, state folder ${state}`,
);
let exitCode = 0;
try {
  await cases[which]();
} catch (error) {
  exitCode = 1;
  failures.push(`the case threw: ${error?.message}`);
  log("CASE THREW", error?.stack ?? String(error));
  log(
    "PROBE LOG (last 25)",
    "\n" +
      probe()
        .slice(-25)
        .map((entry) => short(entry, 400))
        .join("\n"),
  );
} finally {
  // A command that Cogwork started must not stay after the case.
  for (const id of [...commands.keys()]) stopCommand(id);
  await adapter?.closeAll().catch((error) => log("closeAll failed", String(error)));
  await host.close().catch((error) => log("host.close failed", String(error)));
  const pids = events("child.open").map((entry) => entry.facts.pid);
  await sleep(500);
  log("CHILDREN AFTER CLOSE", JSON.stringify(pids.map((pid) => ({ pid, isAlive: isAlive(pid) }))));
  // An error here must not print the process list of the machine.
  let leftover;
  try {
    leftover = JSON.stringify(shellPids(tag).flatMap(processTree));
  } catch (error) {
    leftover = `NOT CHECKED: ${error?.code ?? error?.name}`;
  }
  log("OS PROCESSES OF THE PROBE COMMANDS AFTER CLOSE", leftover);
  log(
    `RESULT ${which}: ${failures.length === 0 ? "passed" : "FAILED"}${failures.length ? ` (${failures.length} checks: ${failures.join(" | ")})` : ""}`,
  );
}
process.exit(exitCode || (failures.length ? 3 : 0));
