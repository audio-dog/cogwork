// PROTOTYPE, not for a pull request. The cases of Stop: case 12 (Stop with a
// steer in delivery) and case 15 (Stop ends the turn and each item of
// background work).
import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  terminalFiles,
  tag,
  fileOf,
  processesOf,
  belowChild,
  commandOf,
  BACKGROUND,
  END,
} from "./cursor-probe-commands.mjs";
import {
  which,
  work,
  log,
  sleep,
  short,
  events,
  until,
  facts,
  check,
  expectActivity,
} from "./cursor-probe-setup.mjs";
import {
  adapter,
  backgroundEvents,
  session,
  sessionStatus,
  open,
  wakesStarted,
  autoWake,
  endOf,
  personTurn,
  toolCallOf,
  logRecords,
  transcript,
  stop,
  report,
} from "./cursor-probe-thread.mjs";

const cases = {
  // `session.cancel` only, with a steer in delivery: the steer runs as a new turn.
  async "12-baseline"() {
    return cases["12"]();
  },

  // Stop in three steps, with a steer in delivery.
  async 12() {
    const baseline = which === "12-baseline";
    let delivered = which === "12-delivered";
    const real = which === "12-real";
    const taken = which.startsWith("12-taken") || delivered || real;
    let held;
    const steerHeld = new Promise((done) => {
      held = done;
    });
    let subagentTool;
    const subagentRuns = new Promise((done) => {
      subagentTool = done;
    });
    // A DELAY OF THE PROBE holds the steer in delivery (not in `12-taken`, `12-real`, `12-delivered`).
    await open(
      taken
        ? {
            onSteerSent: () => held(),
            onSubagentTool: (update) => update.type === "tool-call-started" && subagentTool(update),
          }
        : { steerDelayMs: 12_000, onSteerHeld: () => held() },
    );
    // `12-real`: a Subagent runs. The SDK takes a steer only when the Subagent completed (case 11b),
    // so the steer stays in the real delivery of the SDK.
    const turn = session.send(
      real
        ? `Start ONE subagent with the Task tool. Its prompt: "Run the shell command \`${commandOf(25, "sub")}\`, wait for it to finish, then reply with the one word SUBDONE." When the subagent has finished, reply with exactly one word: ALPHA.`
        : "Run the shell command `sleep 40; echo slept > slept.txt`. After it finishes, reply with exactly one word: ALPHA.",
    );
    const ended = endOf(turn);
    if (real) {
      await Promise.race([
        subagentRuns,
        ended.then((value) => {
          throw new Error(`The turn ended before the Subagent ran a tool: ${JSON.stringify(value)}`);
        }),
      ]);
    } else await toolCallOf(turn, (event) => event.toolCallName === "shell");
    const workStartedAt = Date.now();
    await sleep(2500);
    log("SEND steer");
    const steer = session.send("New instruction: reply with exactly one word, BRAVO, not ALPHA.", {
      mode: "steer",
      inputId: "in-steer",
    });
    steer.then(undefined, () => {});
    const steerReceipt = await steer.receipt;
    log("STEER RECEIPT", short(steerReceipt));
    await steerHeld;
    // `12-taken-late`: the Stop comes while `run.steer()` is in progress in the SDK.
    if (which === "12-taken-late") await sleep(Number(process.env.STOP_AFTER_MS ?? 120));
    // `12-real`: no delay of the probe. The steer is in the REAL delivery of the SDK: `run.steer()` waits.
    if (real) {
      await sleep(Number(process.env.STOP_AFTER_MS ?? 1500));
      if (events("steer.outcome").length > 0) {
        // The SDK was faster than the Stop: this run shows the record of a delivered steer.
        delivered = true;
        log("THE SDK ANSWERED THE STEER BEFORE THE STOP", short(events("steer.outcome")[0]));
      }
    }
    // `12-delivered`: the Stop comes after the SDK answered the steer.
    if (delivered) {
      const outcome = await until("the SDK answered the steer", () => events("steer.outcome")[0], 10_000, 10);
      log("THE SDK ANSWERED THE STEER", short({ outcome: outcome.outcome, ms: outcome.ms }));
      await sleep(50);
    }
    log(
      taken
        ? "THE ADAPTER GAVE THE STEER TO THE SDK (`run.steer()` is in progress)"
        : "THE STEER IS IN DELIVERY (the delay of the probe)",
    );
    const during = session.snapshot();
    log(
      "SNAPSHOT during delivery",
      short({ status: during.status, queuedTurns: during.queuedTurns, waitingInputs: during.waitingInputs }),
    );
    let early;
    if (!taken || (real && !delivered)) {
      // The known fact: during delivery, `cancelInput` is refused.
      early = await session.cancelInput({ inputId: "in-steer" });
      log(
        "cancelInput DURING delivery, with no step (a)",
        short({ status: early.status, reason: early.reason }),
      );
      check(
        "during delivery, `cancelInput` answers rejected: not_waiting",
        early.status === "rejected" && early.reason === "not_waiting",
        early,
      );
    }
    const operationsBefore = facts.facts.filter((fact) => fact.type === "turn.started").length;
    const stoppedAt = Date.now();
    let stopResult;
    if (baseline) {
      const receipt = await session.cancel({ operationId: turn.id });
      log("session.cancel ONLY", short({ status: receipt.status, reason: receipt.reason }));
    } else {
      stopResult = await stop(turn, { background: false });
    }
    const result = await ended;
    log("TURN ENDED", short(result), `+${Date.now() - stoppedAt}ms after the stop`);
    let subagentAfterStop;
    if (real) {
      // What does the Stop do to the Subagent and to its command?
      await sleep(2000);
      subagentAfterStop = { commandProcesses: belowChild("sleep 25"), items: facts.state().background };
      log("THE SUBAGENT 2 s AFTER THE STOP", short(subagentAfterStop));
    }
    // Does the steer run after the stop? A new turn starts immediately if it does.
    const settled = await Promise.race([
      session.settled({ inputId: "in-steer" }).then(
        (value) => value,
        (error) => ({ error: String(error) }),
      ),
      sleep(25_000).then(() => ({ outcome: "NOT SETTLED after 25 s" })),
    ]);
    log("session.settled({ inputId: 'in-steer' })", short(settled));
    await sleep(baseline ? 1000 : 6000);
    const turnsAfter = facts.facts.filter((fact) => fact.type === "turn.started").length - operationsBefore;
    const messages = await transcript();
    const steerInTranscript = messages.some(
      (message) => message.content.includes("BRAVO") && message.role === "user",
    );
    const sdkGotSteer = events("steer.sent").length > 0;
    const sdkAppended = events("user-message-appended").some((entry) => entry.text?.includes("BRAVO"));
    if (baseline) {
      check("BASELINE: after `cancel` only, the steer ran as a new turn", turnsAfter === 1, { turnsAfter });
      check("BASELINE: the steer did not settle `aborted`", settled.outcome !== "aborted", settled);
    } else if (delivered) {
      // The SDK took the steer before the Stop: the steer joined the turn, and it ends with the turn.
      check("the steer did not run after the Stop (no new turn)", turnsAfter === 0, { turnsAfter });
      check(
        "the steer joined the turn: no steer waited at the Stop",
        stopResult.receipts.length === 0,
        stopResult.receipts,
      );
      check("the transcript of the session has the steer", steerInTranscript === true);
      log("THE RECORD OF A STEER THAT THE SDK TOOK BEFORE THE STOP", short(settled));
      expectActivity("after the Stop", "idle");
    } else {
      check("the steer did not run after the Stop (no new turn)", turnsAfter === 0, { turnsAfter });
      check("`session.settled` of the steer gives `aborted`", settled.outcome === "aborted", settled);
      check("the transcript of the session does not have the steer", steerInTranscript === false);
      check(
        "step (b): `cancelInput` was accepted",
        stopResult.receipts.length === 1 && stopResult.receipts[0].status === "accepted",
        stopResult.receipts,
      );
      check("step (c): `cancel` was accepted", stopResult.cancel?.status === "accepted", stopResult.cancel);
      if (!taken)
        check("the SDK did not get the steer", sdkGotSteer === false && sdkAppended === false, {
          sdkGotSteer,
          sdkAppended,
        });
      expectActivity("after the Stop", "idle");
    }
    if (real) {
      // The command of the Subagent writes its file 25 s after its start, if nothing stopped it.
      await sleep(Math.max(0, workStartedAt + 30_000 - Date.now()));
      subagentAfterStop.commandCompleted = existsSync(fileOf("sub"));
      log(
        "THE COMMAND OF THE SUBAGENT 30 s AFTER ITS START",
        short({ completed: subagentAfterStop.commandCompleted }),
      );
    }
    await report({
      turn: result,
      subagentAfterStop,
      steerReceipt,
      cancelInputDuringDelivery: early && { status: early.status, reason: early.reason },
      stop: stopResult,
      settled,
      turnsStartedAfterTheStop: turnsAfter,
      steerInTranscript,
      sdkGotSteer,
      sdkAppendedTheSteer: sdkAppended,
      steerOutcomeOfTheSdk: events("steer.outcome").map(({ outcome, ms, afterAbandon }) => ({
        outcome,
        ms,
        afterAbandon,
      })),
      shellWroteFile: existsSync(join(work, "slept.txt")),
      inputRecords: (await logRecords())
        .filter((record) => String(record.type).startsWith("harness.input"))
        .map((record) => short(record, 260)),
      transcript: messages,
    });
  },

  async "12-taken"() {
    return cases["12"]();
  },
  async "12-taken-late"() {
    return cases["12"]();
  },
  async "12-delivered"() {
    return cases["12"]();
  },
  async "12-real"() {
    return cases["12"]();
  },

  // Stop ends the turn and each item of background work.
  async 15() {
    const published = which === "15-published";
    await open(published ? { backgroundHook: false } : {});
    autoWake();
    let shellA;
    if (!published) {
      await personTurn(
        "1",
        `${BACKGROUND(90, "a")} Then reply with one line: the id of the background shell. ${END}`,
      );
      shellA = (await adapter.listBackground()).shells[0];
      check("shell A (of turn 1) runs after turn 1", shellA?.isAlive === true, shellA);
    }
    const turn2 = session.send(
      `${BACKGROUND(91, "b")} ` +
        `After that, in a second shell call, run the shell command \`sleep 33; echo fg-${tag}\` in the FOREGROUND and wait for it. Then reply with exactly one word: ALPHA.`,
    );
    const ended2 = endOf(turn2);
    await toolCallOf(turn2, (event) => event.toolCallName === "shell");
    await until("the foreground command runs", () => belowChild("sleep 33").length > 0, 60_000, 250);
    await until("the background command of turn 2 runs", () => processesOf("b").length > 0, 30_000, 250);
    await sleep(1500);
    const before = {
      a: processesOf("a"),
      b: processesOf("b"),
      foreground: belowChild("sleep 33"),
      list: published ? undefined : await adapter.listBackground(),
    };
    log("BEFORE THE STOP", short(before, 1200));
    if (!published) expectActivity("turn 2 runs, two unmarked shells run", "working");

    // First `session.cancel` only: what does `run.cancel()` stop?
    const eventsBefore = backgroundEvents.length;
    const stoppedAt = Date.now();
    const receipt = await session.cancel({ operationId: turn2.id });
    const result2 = await ended2;
    log("session.cancel", receipt.status, "TURN ENDED 2", short(result2), `+${Date.now() - stoppedAt}ms`);
    await sleep(2000);
    const afterCancel = {
      a: processesOf("a"),
      b: processesOf("b"),
      foreground: belowChild("sleep 33"),
      list: published ? undefined : await adapter.listBackground(),
    };
    log("AFTER `run.cancel()` ONLY (2 s)", short(afterCancel, 1200));
    check(
      "`run.cancel()` stopped the foreground command",
      afterCancel.foreground.length === 0,
      afterCancel.foreground,
    );
    if (published) {
      check(
        "PUBLISHED SDK: `run.cancel()` also ended the background shell of the run",
        afterCancel.b.length === 0,
        afterCancel.b,
      );
      await report({ turn2: result2, before, afterCancel, terminalFilesAtEnd: terminalFiles() });
      return;
    }
    check(
      "WITH THE HOOK: `run.cancel()` did NOT end the kept background shells",
      afterCancel.a.length > 0 && afterCancel.b.length > 0,
      { a: afterCancel.a.length, b: afterCancel.b.length },
    );

    // The rest of Stop: the stop of each item.
    const stopResult = await stop(undefined);
    await until(
      "the two shells reported their end",
      () => backgroundEvents.slice(eventsBefore).filter((event) => event.event === "ended").length >= 2,
      10_000,
    );
    await sleep(500);
    const afterStop = {
      a: processesOf("a"),
      b: processesOf("b"),
      list: await adapter.listBackground(),
    };
    log("AFTER THE STOP OF EACH ITEM", short(afterStop, 800));
    const endedEvents = backgroundEvents.slice(eventsBefore).filter((event) => event.event === "ended");
    check(
      "after the Stop, no background shell of the thread runs (OS processes)",
      afterStop.a.length === 0 && afterStop.b.length === 0 && afterStop.list.shells.length === 0,
      afterStop,
    );
    check(
      "each stopped shell reports `stopped: true`",
      endedEvents.length === 2 && endedEvents.every((event) => event.stopped === true),
      endedEvents.map(({ id, stopped, exitCode, signal }) => ({ id, stopped, exitCode, signal })),
    );
    expectActivity("after the Stop", "idle");
    // The layer above (`autoWake`) wakes only for a shell that ended by itself.
    check("the layer above started no wake for a stopped shell", wakesStarted.length === 0, wakesStarted);
    const turnsBefore = facts.facts.filter((fact) => fact.type === "turn.started").length;
    await sleep(8000);
    check(
      "no turn started in the 8 s after the Stop",
      facts.facts.filter((fact) => fact.type === "turn.started").length === turnsBefore &&
        sessionStatus().activeOperations === 0,
      sessionStatus(),
    );
    check("no file of a stopped command exists", !existsSync(fileOf("a")) && !existsSync(fileOf("b")));
    await report({
      turn2: result2,
      before,
      afterCancel,
      stop: stopResult,
      afterStop,
      endedEvents: endedEvents.map((event) => ({ ...event, shellKeys: undefined })),
      terminalFilesAtEnd: terminalFiles(),
    });
  },

  async "15-published"() {
    return cases["15"]();
  },
};

export { cases as stopCases };
