// PROTOTYPE, not for a pull request. Cases of `real-codex.mjs`: Stop ends the
// turn and each item of background work (case 15), and Stop with a steer in
// delivery (case 12).

import {
  steerLifecycle,
  betweenTurns,
  cogwork,
  open,
  send,
  outcomeOf,
  within,
  stop,
  listTerminals,
} from "./codex-probe-cogwork.mjs";
import { dumpSession, report } from "./codex-probe-report.mjs";
import {
  wireLog,
  log,
  sleep,
  lines,
  short,
  osProcesses,
  THREAD,
  facts,
  settled,
  expect,
  expectActivity,
  waitFor,
} from "./codex-probe-setup.mjs";
import { marker } from "./codex-probe-tools.mjs";

export const stopCases = {
  // Case 15. Stop ends the turn and EACH item of background work.
  async "stop-all"() {
    const [a, b, c] = [marker(), marker(), marker()];
    const session = await open();
    const started = [];
    session.onEvent("RUN_STARTED", ({ event }) => started.push(event.runId));
    const toolStarts = [];
    session.onEvent("TOOL_CALL_START", () => toolStarts.push(Date.now()));
    const turn = send(
      session,
      `Do three steps. Step 1: use your spawn_agent tool one time to start a sub-agent with this task: "Run the shell command \`sleep 120.${c}; echo sub-${c}\` and wait until it finishes. Then reply with exactly: SUBDONE". Do not call wait_agent and do not close the sub-agent. Step 2: start the shell command \`sleep 300.${a}; echo done-${a}\` with your exec_command tool and a yield time of 1000 ms, so that it still runs when the tool call returns. Do not wait for it and do not stop it. Step 3: run the shell command \`sleep 40.${b}; echo done-${b}\` with a yield time of 60000 ms, and wait for it to finish. Then reply with exactly one word: ALPHA.`,
    );
    const outcome = outcomeOf(turn);
    await waitFor(
      "the two commands and the Subagent run",
      () => facts.state().background.length >= 3 && osProcesses(`sleep 120.${c}`).length > 0,
      90_000,
    );
    await sleep(3000);
    await expectActivity("before the Stop", "working");
    const before = await listTerminals("before the Stop");
    log(
      "OS before the Stop:",
      JSON.stringify([
        ...osProcesses(`sleep 300.${a}`),
        ...osProcesses(`sleep 40.${b}`),
        ...osProcesses(`sleep 120.${c}`),
      ]),
    );
    const timing = await stop(session, turn, { background: false });
    const ended = await outcome;
    log("TURN", JSON.stringify(ended));
    await sleep(1500);
    await settled();
    // What `turn/interrupt` ended, before the stop of the background work.
    const afterInterrupt = await listTerminals("after turn/interrupt, before the stop of the adapter");
    const osAfterInterrupt = {
      background: osProcesses(`sleep 300.${a}`),
      foreground: osProcesses(`sleep 40.${b}`),
      commandOfSubagent: osProcesses(`sleep 120.${c}`),
    };
    log("OS after turn/interrupt:", JSON.stringify(osAfterInterrupt));
    expect(
      "the outcome of the stopped turn (facts)",
      facts.facts.find((fact) => fact.type === "turn.ended")?.outcome,
      "stopped",
    );
    // `turn/interrupt` ends the turn. It ends no command: also the command
    // that the turn waited for continues.
    expect("the commands in the list of Codex after turn/interrupt", afterInterrupt.length, 2);
    expect(
      "the commands run after turn/interrupt (OS)",
      [osAfterInterrupt.background.length > 0, osAfterInterrupt.foreground.length > 0],
      [true, true],
    );
    // The Subagent also continues: `turn/interrupt` of the parent does not end it.
    expect(
      "the Subagent runs after turn/interrupt of the parent (facts, OS)",
      [
        facts.state().background.some((item) => item.kind === "subagent"),
        osAfterInterrupt.commandOfSubagent.length > 0,
      ],
      [true, true],
    );
    log("FACT STATE after turn/interrupt:", JSON.stringify(facts.state().background));
    // The stop of the adapter: each item of background work.
    const stopped = await cogwork.adapter.stopBackground(THREAD);
    log("STOP the adapter stopped the background work:", JSON.stringify(stopped));
    await waitFor("no item of background work", () => facts.state().background.length === 0, 10_000);
    await sleep(500);
    const afterStop = await listTerminals("after the stop of the adapter");
    const osAfterStop = [
      ...osProcesses(`sleep 300.${a}`),
      ...osProcesses(`sleep 40.${b}`),
      ...osProcesses(`sleep 120.${c}`),
    ];
    log("OS after the stop of the adapter:", JSON.stringify(osAfterStop));
    expect("the list of Codex after the Stop", afterStop.length, 0);
    expect(
      "OS processes of the commands after the Stop (also the command of the Subagent)",
      osAfterStop.length,
      0,
    );
    expect(
      "the outcome of each item that the Stop ended",
      facts.facts.filter((fact) => fact.type === "background.ended").map((fact) => fact.outcome),
      ["stopped", "stopped", "stopped"],
    );
    expect("items of background work after the Stop (facts)", facts.state().background.length, 0);
    await expectActivity("after the Stop", "idle");
    log("...10 seconds: a wake turn must not start...");
    await sleep(10_000);
    await settled();
    expect("turns of the session (no wake turn after the Stop)", started.length, 1);
    expect("wake messages after the Stop", cogwork.wakes.length, 0);
    await report(session, {
      turn: ended,
      timing,
      listBefore: before.length,
      listAfterInterrupt: afterInterrupt.length,
      osAfterInterrupt,
      stopped,
      betweenTurns,
    });
  },

  // Case 12. Stop with a steer in delivery.
  async "stop-with-steer"() {
    const steps = process.env.STOP_STEPS ?? "abc";
    const session = await open();
    const started = [];
    session.onEvent("RUN_STARTED", ({ event }) => started.push(event.runId));
    const toolStarted = new Promise((done) => session.onEvent("TOOL_CALL_START", done));
    const turn = send(
      session,
      "Run the shell command `sleep 14; echo slept`. After it finishes, reply with exactly one word: ALPHA. Write nothing else.",
    );
    const outcome = outcomeOf(turn);
    const accepted = new Promise((done) => {
      cogwork.onSteerState = (state) => state === "accepted" && done();
    });
    await toolStarted;
    await sleep(3000);
    const steer = send(session, "New instruction: reply with exactly one word, BRAVO, not ALPHA.", {
      mode: "steer",
      inputId: "in-steer",
    });
    void steer.then(
      (result) => log("STEER OPERATION resolved:", short(result.text, 100)),
      (error) => log("STEER OPERATION rejected:", String(error)),
    );
    await accepted;
    log("Codex accepted the steer (the response of turn/steer). It did not record it.");
    await sleep(1000);
    const before = session.snapshot();
    log(
      "SNAPSHOT before the Stop:",
      JSON.stringify({ status: before.status, waitingInputs: before.waitingInputs }),
    );
    if (steps !== "c") {
      const refused = await session.cancelInput({ inputId: "in-steer" });
      log("cancelInput BEFORE step (a), while deliver waits:", JSON.stringify(refused));
      expect(
        "cancelInput while deliver waits",
        [refused.status, refused.reason],
        ["rejected", "not_waiting"],
      );
    }
    const stoppedAt = Date.now();
    const timing = await stop(session, turn, {
      steps: steps === "gap" ? "abc" : steps,
      ...(steps === "gap"
        ? {
            // The window: wait until Codex records the steer, 20 s at most.
            gap: async () => {
              const from = Date.now();
              const state = await waitFor(
                "Codex recorded the steer in the window",
                () => steerLifecycle.find((entry) => entry.state === "recorded-after-give-up"),
                20_000,
              );
              await sleep(4000);
              return { waitedMs: Date.now() - from, recorded: state !== undefined };
            },
          }
        : {}),
    });
    const ended = await outcome;
    const turnEndedAfterMs = Date.now() - stoppedAt;
    log("TURN", JSON.stringify(ended), `${turnEndedAfterMs} ms after the Stop`);
    const steerSettled = await within(
      session.settled({ inputId: "in-steer" }),
      30_000,
      "not settled after 30 seconds",
    );
    log("STEER settled:", JSON.stringify(steerSettled));
    log("...15 seconds: the steer must not run...");
    await sleep(15_000);
    await settled();
    const steerReceipt = await within(steer.receipt, 1000, "no receipt");
    if (steps !== "c") {
      expect("the steer settled", steerSettled?.outcome, "aborted");
      expect("turns of the session (the steer did not run as a turn)", started.length, 1);
    } else {
      // The defect, with only `session.cancel`: the session runs the steer.
      expect("with only the cancel, the steer runs as a new turn", started.length, 2);
      expect("with only the cancel, the steer settled", steerSettled?.outcome, "completed");
    }
    const recordedLate = steerLifecycle.find((entry) => entry.state === "recorded-after-give-up");
    const gaveUpAt = steerLifecycle.find((entry) => entry.state === "not-taken")?.ms;
    const interruptAt = lines(wireLog).find((entry) => entry.message?.method === "turn/interrupt")?.at;
    log(
      `WINDOW from step (a) to turn/interrupt on the wire: ${interruptAt && gaveUpAt ? interruptAt - gaveUpAt : "?"} ms. Codex recorded the steer in the window: ${recordedLate !== undefined}`,
    );
    // What the Codex thread has: a user message with the text of the steer?
    const codexThreadId = cogwork.adapter.stateOf(THREAD)?.codexThreadId;
    const wireItems = lines(wireLog)
      .filter((entry) => entry.direction === "in" && entry.message?.method === "item/completed")
      .map((entry) => entry.message.params.item)
      .filter((item) => item.type === "userMessage" || item.type === "agentMessage");
    log(
      "Codex items (user and agent messages):",
      short(
        wireItems.map(({ type, clientId, text, content }) => ({
          type,
          clientId,
          text: text ?? content?.[0]?.text,
        })),
        900,
      ),
    );
    const codexHasSteer = wireItems.some(
      (item) => item.type === "userMessage" && JSON.stringify(item.content).includes("BRAVO"),
    );
    if (steps === "abc" || steps === "interrupt-first") {
      expect("the Codex thread has the steer", codexHasSteer, false);
    }
    // The window: Codex took the steer after step (a), so its thread has a
    // message that the session records as not delivered.
    if (steps === "gap") expect("in the window, the Codex thread has the steer", codexHasSteer, true);
    // The next turn of the person: Codex must not act on the steer.
    cogwork.stopped = false;
    const next = await send(session, "Do not run any command. Reply with exactly one word: OK.");
    log("NEXT", next.text);
    if (steps === "abc" || steps === "interrupt-first") {
      expect("the next turn does not act on the steer", /BRAVO/.test(next.text), false);
    }
    if (steps === "interrupt-first") {
      // The give-up came after the end of the Codex turn: no window.
      const completedAt = lines(wireLog).find(
        (entry) => entry.direction === "in" && entry.message?.method === "turn/completed",
      )?.at;
      expect("the give-up came after Codex ended the turn (no window)", gaveUpAt >= completedAt, true);
    }
    await dumpSession(session, "at the end");
    await report(session, {
      steps,
      turn: ended,
      turnEndedAfterMs,
      timing,
      windowMs: interruptAt && gaveUpAt ? interruptAt - gaveUpAt : null,
      steerReceipt,
      steerSettled,
      steerRecordedByCodexInTheWindow: recordedLate !== undefined,
      codexThreadHasTheSteer: codexHasSteer,
      turnsOfTheSession: started.length,
      nextText: next.text,
      codexThreadId,
    });
  },
};
