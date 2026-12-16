// PROTOTYPE, not for a pull request. Cases of `real-codex.mjs`: the wake turn
// in the session (case 13), and a turn that ends while a command runs (case
// 7).

import {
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
  at,
  log,
  sleep,
  short,
  osProcesses,
  facts,
  later,
  settled,
  expect,
  expectActivity,
  waitFor,
  wakeVia,
} from "./codex-probe-setup.mjs";
import { marker, BACKGROUND_RULES, REPORT_RULE } from "./codex-probe-tools.mjs";

export const wakeCases = {
  // Case 13. The wake turn in the session: what the session records for a
  // turn that no person started, and what a queue above the session needs.
  async wake() {
    const session = await open();
    const first = await send(session, "Do not run any command. Reply with exactly one word: OK.");
    await expectActivity("after the turn of the person", "idle");
    log("FIRST", first.text);

    // 1. A wake while no turn runs.
    const finished = [];
    session.onEvent("RUN_FINISHED", ({ event }) => finished.push({ runId: event.runId, event }));
    const started = [];
    session.onEvent("RUN_STARTED", ({ event }) => started.push({ runId: event.runId, event }));
    await cogwork.wake(
      "[Cogwork background work report] The background command with session ID 4242 ended. Exit code: 0. Do not run any command. Reply with exactly: GOT 0",
      "a report with no background work, to show the records",
    );
    await waitFor("the wake turn started", () => started.length >= 1, 20_000);
    await expectActivity("while the wake turn runs", "working");
    await waitFor("the wake turn ended", () => finished.length >= 1, 60_000);
    await expectActivity("after the wake turn", "idle");
    const wakeRun = started[0]?.runId;
    expect("the fact turn.started of the wake turn has wake", cogwork.runs.get(wakeRun)?.wake, true);
    // How the layer above knows that no person started the turn.
    log("HOW the driver knows the wake turn:", JSON.stringify(cogwork.runs.get(wakeRun)));
    // The event `harness.input.accepted` has no `wake` field. So with the
    // way `note` the events do not say it, and the log does. With the way
    // `send` the input has the id that Cogwork made.
    expect(
      "the events harness.input.* of the session say that the turn is a wake turn",
      cogwork.runs.get(wakeRun)?.wakeByEvents,
      wakeVia === "send",
    );
    if (wakeVia === "send") {
      // The receipt has the input id that Cogwork made, and the operation id.
      expect("the receipt of the wake input", cogwork.wakes[0]?.receipt, {
        inputId: "wake-1",
        status: "accepted",
        operationId: wakeRun,
      });
      expect(
        "each event of the wake input has the id that Cogwork made",
        cogwork.inputEvents.filter((entry) => entry.value?.inputId === "wake-1").map((entry) => entry.name),
        ["harness.input.accepted", "harness.input.applied", "harness.input.settled"],
      );
    }
    await dumpSession(session, "after the wake turn");
    const transcript = await session.transcript();
    const wakeMessage = transcript.findLast((message) => message.role === "user");
    // The way `send` writes no wake mark on the user message.
    expect(
      "the user message of the wake turn has metadata.harness.wake",
      wakeMessage?.metadata?.harness?.wake === true,
      wakeVia !== "send",
    );
    const copies = transcript.filter((message) =>
      JSON.stringify(message.content).includes("session ID 4242"),
    );
    log(
      `the report text is in the transcript ${copies.length} time(s): ${copies.map((message) => message.role).join(", ")}`,
    );
    // The way `note` writes an assistant note and a user message. The way
    // `send` writes the user message only.
    expect(
      "the messages of the transcript that have the report text",
      copies.map((message) => message.role),
      wakeVia === "send" ? ["user"] : ["assistant", "user"],
    );
    const reply = transcript.findLast((message) => message.role === "assistant");
    expect("the agent got the report", /GOT 0/.test(JSON.stringify(reply?.content)), true);
    console.log("--- EVENTS: the wake turn and the turn of the person ---");
    console.log("  RUN_STARTED (wake turn):", short(started[0]?.event, 500));
    console.log("  RUN_FINISHED (wake turn):", short(finished[0]?.event, 500));

    // 2. A queue above the session that is held (HI-02, HI-26). The module
    // gives the session one message at a time. A hold ends only when the
    // person sends a message or presses Resume.
    const queue = {
      held: true,
      items: ["Do not run any command. Reply with exactly one word: QUEUED."],
      sent: [],
    };
    const drain = () => {
      if (queue.held || queue.items.length === 0 || facts.state().turn !== undefined) return;
      const text = queue.items.shift();
      queue.sent.push(at(Date.now()));
      log("QUEUE the module sends the next message");
      void send(session, text);
    };
    // The module acts at the end of each turn. It reads the wake mark of the
    // turn from the facts: the end of a wake turn releases nothing.
    session.onEvent("RUN_FINISHED", ({ event }) =>
      later(() => {
        const run = cogwork.runs.get(event.runId);
        log(
          `QUEUE a turn ended: wake=${run?.wake === true}, held=${queue.held}, waiting=${queue.items.length}`,
        );
        drain();
      }),
    );
    log("QUEUE one message waits, and the queue is held");
    await cogwork.wake(
      "[Cogwork background work report] The background command with session ID 4343 ended. Exit code: 0. Do not run any command. Reply with exactly: GOT 0",
      "a second report, while the queue is held",
    );
    await waitFor("the second wake turn ended", () => finished.length >= 2, 60_000);
    await sleep(3000);
    await settled();
    expect("the held queue after the wake turn: messages that wait", queue.items.length, 1);
    expect("turns after the wake turn with a held queue", started.length, 2);
    await expectActivity("after the wake turn with a held queue", "idle");
    log("QUEUE the person presses Resume");
    queue.held = false;
    drain();
    await waitFor("the queued message ran", () => finished.length >= 3, 60_000);
    expect("the queue after Resume: messages that wait", queue.items.length, 0);

    // 3. A wake while a turn of the person runs: it goes after that turn.
    const slow = send(
      session,
      "Run the shell command `sleep 6; echo slept`. After it finishes, reply with exactly one word: ALPHA.",
    );
    await waitFor("the turn of the person runs", () => facts.state().turn !== undefined, 20_000);
    await sleep(2000);
    await cogwork.wake(
      "[Cogwork background work report] The background command with session ID 4444 ended. Exit code: 0. Do not run any command. Reply with exactly: GOT 0",
      "a report while a turn of the person runs",
    );
    const during = session.snapshot();
    log(
      "SNAPSHOT while the wake waits:",
      JSON.stringify({
        status: during.status,
        queuedTurns: during.queuedTurns,
        waitingInputs: during.waitingInputs,
      }),
    );
    expect(
      "the wake waits as a queued turn, not as a steer",
      during.waitingInputs?.map((input) => input.delivery),
      ["queue"],
    );
    if (wakeVia === "send") {
      log("the receipt of the wake that waits:", JSON.stringify(cogwork.wakes.at(-1)?.receipt));
      expect(
        "the wake that waits has the id that Cogwork made",
        during.waitingInputs?.map((input) => input.inputId),
        ["wake-3"],
      );
    }
    const slowResult = await slow;
    await waitFor("the wake turn after the turn of the person ended", () => finished.length >= 5, 60_000);
    await expectActivity("after the wake turn that waited", "idle");

    // 4. A Stop while a wake turn waits in the session: it must not start.
    const stopTurn = send(
      session,
      "Run the shell command `sleep 9; echo slept`. After it finishes, reply with exactly one word: ALPHA.",
    );
    const stopOutcome = outcomeOf(stopTurn);
    await waitFor("the turn to stop runs", () => facts.state().background.length > 0, 30_000);
    await cogwork.wake(
      "[Cogwork background work report] The background command with session ID 4545 ended. Exit code: 0. Do not run any command. Reply with exactly: GOT 0",
      "a report before a Stop",
    );
    const waitingWake = session.snapshot().waitingInputs?.[0];
    if (wakeVia === "send") {
      // The Stop cancels it with `session.cancelInput({ inputId })` and the
      // id that Cogwork made: no read of the log.
      expect("the wake that waits at the Stop has the id that Cogwork made", waitingWake?.inputId, "wake-4");
    }
    const turnsBeforeStop = started.length;
    const stopTiming = await stop(session, stopTurn);
    log("TURN", JSON.stringify(await stopOutcome));
    const wakeSettled = await within(
      session.settled({ inputId: waitingWake?.inputId }),
      10_000,
      "not settled after 10 seconds",
    );
    log("the wake input that waited:", JSON.stringify(wakeSettled));
    log("...8 seconds: the wake turn must not start...");
    await sleep(8000);
    await settled();
    expect("the wake input that waited at the Stop", wakeSettled?.outcome, "aborted");
    expect("turns that started after the Stop", started.length - turnsBeforeStop, 0);
    await expectActivity("at the end", "idle");
    await dumpSession(session, "at the end");
    await report(session, {
      firstText: first.text,
      slowText: slowResult.text,
      stopTiming,
      runs: [...cogwork.runs].map(([runId, run]) => ({ runId, ...run })),
      queueSent: queue.sent,
      reportTextCopiesInTranscript: copies.map((message) => message.role),
    });
  },

  // Case 7. A turn ends while a command runs. The end of the command comes
  // on the connection after `turn/completed`. Cogwork sends the report as a
  // message, and that message starts the wake turn.
  async "background-wake"() {
    const id = marker();
    const session = await open();
    const finished = [];
    session.onEvent("RUN_FINISHED", ({ event }) => finished.push(event.runId));
    const first = send(
      session,
      `Start the shell command \`sleep 20.${id}; echo done-${id}\` one time. ${BACKGROUND_RULES} Then reply with exactly one word: STARTED. ${REPORT_RULE}`,
    );
    await waitFor("the turn runs", () => facts.state().turn !== undefined, 30_000);
    await expectActivity("while the first turn runs", "working");
    const firstResult = await first;
    await waitFor("the first turn ended", () => finished.length >= 1, 5000);
    log("FIRST", firstResult.text);
    // The command has no mark: it does not hold the thread.
    await expectActivity("after the turn, while the command runs with no mark", "idle");
    expect(
      "items of background work after the turn",
      facts.state().background.map((item) => item.kind),
      ["command"],
    );
    const list = await listTerminals("after the turn");
    expect(
      "the list of Codex has the id of the item",
      list.map((terminal) => terminal.processId),
      facts.state().background.map((item) => item.id),
    );
    const running = osProcesses(`sleep 20.${id}`);
    log("OS processes of the command:", JSON.stringify(running));
    expect("the command runs after the turn (OS)", running.length > 0, true);
    const endedFact = await waitFor(
      "the command ended",
      () => facts.facts.find((fact) => fact.type === "background.ended"),
      45_000,
    );
    expect("the end of the command came after turn/completed", endedFact?.afterItsTurn, true);
    expect("the outcome of the command", endedFact?.outcome, "completed");
    await waitFor("the wake turn ended", () => finished.length >= 2, 90_000);
    await expectActivity("after the wake turn", "idle");
    const transcript = await session.transcript();
    const reply = JSON.stringify(transcript.findLast((message) => message.role === "assistant")?.content);
    log("WAKE REPLY", reply);
    expect("the agent shows that it got the report", reply.includes(`GOT 0 done-${id}`), true);
    const wakeRun = [...cogwork.runs].at(-1);
    expect("the last turn is a wake turn", wakeRun?.[1].wake, true);
    await listTerminals("after the wake turn");
    await dumpSession(session, "at the end");
    await report(session, { firstText: firstResult.text, wakeReply: reply, betweenTurns });
  },
};
