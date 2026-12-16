// PROTOTYPE, not for a pull request. Case 13: the wake turn in the session.
// It runs in the two ways of `wake()` (`WAKE_VIA=note`, the default, and
// `WAKE_VIA=send`): a wake with no turn, a wake during a turn of a person,
// and a wake that waits when a Stop comes.
import { log, sleep, short, events, until, facts, check, expectActivity } from "./cursor-probe-setup.mjs";
import {
  session,
  inputOfOperation,
  sessionEvents,
  open,
  wake,
  endOf,
  personTurn,
  toolCallOf,
  logRecords,
  transcript,
  report,
  stop,
  wakeVia,
} from "./cursor-probe-thread.mjs";

const cases = {
  // The wake turn in the session, and what the queue of Cogwork needs.
  async 13() {
    await open();
    const person = await personTurn("1 (a person)", "Reply with exactly one word: OK. Do not run a command.");
    const idle = session.snapshot();
    log(
      "SNAPSHOT before the wake",
      short({
        status: idle.status,
        activeOperations: idle.activeOperations,
        queuedTurns: idle.queuedTurns,
        waitingInputs: idle.waitingInputs,
      }),
    );
    const text =
      "Background command completed (exit 0): sleep 1\n\n(This message is a report from the system, not from the person.) Reply with exactly one word: NOTED.";
    const wake1 = await wake(text);
    const during = session.snapshot();
    log(
      "SNAPSHOT after the wake call returned",
      short({
        status: during.status,
        activeOperations: during.activeOperations,
        queuedTurns: during.queuedTurns,
        waitingInputs: during.waitingInputs,
      }),
    );
    const wakeTurn = await until("the wake turn started", () =>
      facts.facts.find((fact) => fact.type === "turn.started" && fact.wake),
    );
    expectActivity("the wake turn runs", "working");
    await until(
      "the wake turn ended",
      () => facts.facts.find((fact) => fact.type === "turn.ended" && fact.turnId === wakeTurn.turnId),
      120_000,
    );
    expectActivity("the wake turn ended", "idle");

    // A wake while a turn of a person runs: it waits in the queue of the session.
    const person2 = session.send("Run the shell command `sleep 6`. Then reply with exactly one word: SLEPT.");
    await toolCallOf(person2, (event) => event.toolCallName === "shell");
    const text2 =
      "Background command completed (exit 0): sleep 2\n\n(This message is a report from the system, not from the person.) Reply with exactly one word: NOTED2.";
    const wakeDuringTurn = await wake(text2);
    const queued = session.snapshot();
    log(
      "SNAPSHOT wake during a turn",
      short({
        status: queued.status,
        activeOperations: queued.activeOperations,
        queuedTurns: queued.queuedTurns,
        waitingInputs: queued.waitingInputs,
      }),
    );
    check(
      "a wake during a turn waits in the queue of the session (delivery `queue`)",
      queued.queuedTurns === 1 && queued.waitingInputs[0]?.delivery === "queue",
      queued.waitingInputs,
    );
    const result2 = await endOf(person2);
    log("TURN ENDED 2 (a person)", short(result2));
    const wake2 = await until(
      "the second wake turn started",
      () => facts.facts.filter((fact) => fact.type === "turn.started" && fact.wake)[1],
    );
    await until(
      "the second wake turn ended",
      () => facts.facts.find((fact) => fact.type === "turn.ended" && fact.turnId === wake2.turnId),
      120_000,
    );

    // A wake that waits when a Stop comes: the layer above knows its input id, and Stop cancels it.
    const person3 = session.send(
      "Run the shell command `sleep 30`. Then reply with exactly one word: SLEPT.",
    );
    const ended3 = endOf(person3);
    await toolCallOf(person3, (event) => event.toolCallName === "shell");
    const text3 =
      "Background command completed (exit 0): sleep 3\n\n(This message is a report from the system, not from the person.) Reply with exactly one word: NOTED3.";
    await wake(text3);
    const turnsBeforeStop = facts.facts.filter((fact) => fact.type === "turn.started").length;
    const stopResult = await stop(person3, { background: false });
    log("TURN ENDED 3 (a person, stopped)", short(await ended3));
    const waitingWake = stopResult.wakes[0];
    const settled3 = waitingWake
      ? await Promise.race([
          session.settled({ inputId: waitingWake.inputId }),
          sleep(10_000).then(() => ({ outcome: "NOT SETTLED after 10 s" })),
        ])
      : undefined;
    await sleep(6000);
    check(
      "Stop cancelled the wake that waited (`cancelInput` with the input id of the wake)",
      stopResult.wakes.length === 1 && waitingWake.status === "accepted",
      stopResult.wakes,
    );
    check("the wake that waited settled `aborted`", settled3?.outcome === "aborted", settled3);
    check(
      "no turn started in the 6 s after the Stop: the wake did not run",
      facts.facts.filter((fact) => fact.type === "turn.started").length === turnsBeforeStop,
    );
    expectActivity("after the Stop", "idle");

    const records = await logRecords();
    const inputs = records.filter((record) => record.type === "harness.input");
    const messages = await session.transcript();
    const wakeMessages = messages.filter((message) => message.metadata?.harness?.wake === true);
    const wakeInputRecords = inputs.filter((record) => record.input?.wake === true);
    const times = (needle) => messages.filter((message) => JSON.stringify(message).includes(needle));
    const firstWakeCopies = times("exit 0): sleep 1");
    const noteRecords = records.filter((record) => record.type === "harness.note");
    if (wakeVia === "send") {
      const idsOf = (name) =>
        sessionEvents.filter((entry) => entry.name === name).map((entry) => entry.value?.inputId);
      check(
        "send: the receipt of each wake has the input id of the layer above and the operation id (`accepted` with no turn, `queued` during a turn)",
        wake1.receipt?.status === "accepted" &&
          wakeDuringTurn.receipt?.status === "queued" &&
          [wake1, wakeDuringTurn].every(
            (item) => item.receipt.inputId === item.inputId && item.receipt.operationId,
          ),
        [wake1.receipt, wakeDuringTurn.receipt],
      );
      check(
        "send: each event of a wake input has the id that the layer above made",
        ["harness.input.accepted", "harness.input.applied", "harness.input.settled"].every(
          (name) => idsOf(name).includes("wake-1") && idsOf(name).includes("wake-2"),
        ) && idsOf("harness.input.queued").includes("wake-2"),
      );
      check(
        "send: the waiting input of a wake has that id",
        queued.waitingInputs[0]?.inputId === "wake-2",
        queued.waitingInputs.map((input) => input.inputId),
      );
      check(
        "send: the log has no input record with `wake: true`, and no note record",
        wakeInputRecords.length === 0 && noteRecords.length === 0,
      );
      check("send: no user message has `metadata.harness.wake`", wakeMessages.length === 0);
      check(
        "send: the text of a wake is in the transcript one time, as a user message",
        firstWakeCopies.length === 1 && firstWakeCopies[0].role === "user",
        firstWakeCopies.map((message) => message.role),
      );
    } else {
      check(
        "the log has the input record of each wake with `wake: true`",
        wakeInputRecords.length === 3,
        wakeInputRecords.map((record) => short(record, 200)),
      );
      check(
        "the user message of each wake that ran has `metadata.harness.wake: true`",
        wakeMessages.length === 2,
        wakeMessages.map((message) => message.id),
      );
      check(
        "note: the text of a wake is in the transcript two times (an assistant note, a user message)",
        firstWakeCopies.length === 2,
        firstWakeCopies.map((message) => message.role),
      );
    }
    check(
      "the input of a person has no `wake`",
      inputs
        .filter((record) => record.input?.op === "prompt")
        .every((record) => record.input.wake === undefined),
    );
    check(
      "the events of the session do not have the wake mark",
      sessionEvents.every((entry) => !JSON.stringify(entry.value ?? {}).includes('"wake"')),
    );
    log(
      "THE TEXT OF THE FIRST WAKE IN THE TRANSCRIPT",
      short(
        firstWakeCopies.map((message) => ({
          id: message.id,
          role: message.role,
          metadata: message.metadata,
        })),
        600,
      ),
    );
    const endOfTurn = (turnId) =>
      sessionEvents
        .filter(
          (entry) =>
            entry.operationId === turnId ||
            entry.value?.operationId === turnId ||
            entry.value?.inputId === inputOfOperation.get(turnId),
        )
        .map((entry) => `${entry.name} ${short(entry.value, 200)}`);
    await report({
      person: person.result,
      wakeTurnId: wakeTurn.turnId,
      eventsOfTheTurnOfAPerson: endOfTurn(person.turn.id),
      eventsOfTheWakeTurn: endOfTurn(wakeTurn.turnId),
      recordTypes: Object.entries(Object.groupBy(records, (record) => record.type)).map(
        ([type, list]) => `${type} x${list.length}`,
      ),
      inputRecords: inputs.map((record) => short(record, 420)),
      wakeReceipts: [wake1.receipt, wakeDuringTurn.receipt],
      stopWithAWaitingWake: { wakes: stopResult.wakes, settled: settled3 },
      eventsOfTheWakeThatWaitedAtTheStop: waitingWake
        ? sessionEvents
            .filter((entry) => entry.value?.inputId === waitingWake.inputId)
            .map((entry) => `${entry.name} ${short(entry.value, 200)}`)
        : [],
      noteRecords: noteRecords.map((record) => short(record, 300)),
      settledRecords: records
        .filter((record) => record.type === "harness.input.settled")
        .map((record) => short(record, 300)),
      turnRecords: records
        .filter((record) => record.type === "harness.input.turn")
        .map((record) => short(record, 300)),
      theTextOfTheFirstWakeIsInTheTranscript: `${firstWakeCopies.length} times: ${firstWakeCopies.map((message) => message.role).join(", ")}`,
      transcript: await transcript(),
      modelMessagesOfTheSdkRuns: events("chatStream").map(
        ({ call, prompt }) => `${call}: ${prompt.slice(0, 80)}`,
      ),
    });
  },
};

export { cases as wakeCases };
