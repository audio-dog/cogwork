// PROTOTYPE, not for a pull request. Cases of `real-claude.mjs`:
// the list of background work: a command, a Subagent, a Monitor, the stop of one item, and the mark Tool.
import { threadState } from "../shared/background-work.mjs";
import {
  work,
  log,
  sleep,
  short,
  processesWith,
  check,
  until,
} from "./claude-probe-setup.mjs";
import {
  openThread,
  transcriptOf,
  report,
  BASH_BACKGROUND,
  markTool,
} from "./claude-probe-thread.mjs";

export const backgroundCases = {
  // 1 and 13. A Bash call in the background. The turn ends. When the command
  // ends, Claude Code starts a turn with no input, and the adapter gives
  // that turn to the session as a wake turn.
  async bash() {
    const thread = await openThread();
    const { outcome } = thread.send(BASH_BACKGROUND(15));
    const first = await outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    const afterTurn = thread.state();
    check(
      "after turn 1 the command is in the list",
      afterTurn.background.length === 1 && afterTurn.background[0].kind === "command",
      afterTurn.background,
    );
    check(
      "after turn 1 the activity is idle: a command with no mark does not hold",
      afterTurn.activity === "idle",
      afterTurn.activity,
    );
    check(
      "the session is idle and has no queued turn",
      thread.session.snapshot().status === "idle" && thread.session.snapshot().queuedTurns === 0,
    );
    await until("the wake turn", () => thread.selfStarted > 0, 40_000);
    await until(
      "the end of the wake turn",
      () => thread.session.usage().total.calls >= 2 && thread.session.snapshot().status === "idle",
      40_000,
    );
    await sleep(500);
    const transcript = await transcriptOf(thread.session);
    const wakeMessages = transcript.filter((message) => message.metadata?.harness?.wake === true);
    check("the CLI started one turn by itself", thread.selfStarted === 1);
    const reportTexts = transcript.filter((message) => /^\[Background work/.test(message.content));
    if (process.env.WAKE_VIA === "send") {
      // A follow-up of `session.send`: no mark of the package, an input id
      // of Cogwork, and the text is in the transcript one time.
      check(
        "the wake turn has the input id that the module made",
        thread.wakeInputs.has("wake-1") && thread.wakeOperations.size === 1,
        [...thread.wakeOperations],
      );
      check("the report is in the transcript one time", reportTexts.length === 1, reportTexts);
    } else {
      check(
        "the session has one user message with metadata.harness.wake",
        wakeMessages.length === 1,
        wakeMessages,
      );
      check(
        "`note` wrote the report two times: an assistant note and the wake message",
        reportTexts.length === 2,
        reportTexts.map((message) => message.role),
      );
    }
    check(
      "the wake turn replied ENDED",
      transcript.at(-1)?.role === "assistant" && /ENDED/.test(transcript.at(-1).content),
      transcript.at(-1),
    );
    check("the list is empty", thread.state().background.length === 0);
    check("the activity is idle", thread.activity() === "idle");
    check("one CLI process ran the two turns", thread.spawns.length === 1);
    report(thread, {
      turn1: first,
      transcript,
      turns: [...thread.turns.values()],
    });
    await thread.connection()?.close();
  },

  // 2. A Subagent in the background. It holds the session with no mark.
  async subagent() {
    const thread = await openThread();
    const { outcome } = thread.send(
      'Start one subagent with the Agent tool (subagent_type "general-purpose", run_in_background true). Its prompt: "Run the shell command `sleep 15; echo SUBDONE` and then reply with the output." Then reply with exactly one word: STARTED. Do not wait for the subagent. When you later get its result, reply with exactly: ENDED.',
    );
    const first = await outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    const afterTurn = thread.state();
    check(
      "after turn 1 the Subagent is in the list",
      afterTurn.background.some((item) => item.kind === "subagent"),
      afterTurn.background,
    );
    check(
      "after turn 1 the activity is working: a Subagent holds with no mark",
      afterTurn.activity === "working",
      afterTurn.activity,
    );
    check(
      "the status of the session is idle: it is not the activity (HI-11)",
      thread.session.snapshot().status === "idle",
    );
    await until("the wake turn", () => thread.selfStarted > 0, 60_000);
    await until(
      "the end of the wake turn",
      () => thread.session.usage().total.calls >= 2 && thread.session.snapshot().status === "idle",
      40_000,
    );
    await sleep(500);
    const transcript = await transcriptOf(thread.session);
    check("the wake turn replied ENDED", /ENDED/.test(transcript.at(-1)?.content ?? ""), transcript.at(-1));
    check("the activity is idle", thread.activity() === "idle");
    check(
      "frames of the Subagent came when no turn ran",
      thread.framesWithNoTurn > 0,
      thread.framesWithNoTurn,
    );
    report(thread, { turn1: first, transcript });
    await thread.connection()?.close();
  },

  // 3. A Monitor that reports more than one time. Each report wakes the
  // agent while the Monitor continues.
  async monitor() {
    const thread = await openThread();
    const { outcome } = thread.send(
      "Use the Monitor tool to watch this shell command: `for i in 1 2 3; do sleep 7; echo TICK $i; done`. Then reply with exactly one word: STARTED. Each time the monitor reports a line, reply with exactly: SAW and the line.",
    );
    const first = await outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    const afterTurn = thread.state();
    check(
      "after turn 1 the Monitor is in the list, with the kind monitor",
      afterTurn.background.length === 1 && afterTurn.background[0].kind === "monitor",
      afterTurn.background,
    );
    const id = afterTurn.background[0]?.id;
    let reportsWhileItRuns = 0;
    await until(
      "the end of the Monitor",
      () => {
        const item = thread.state().background.find((entry) => entry.id === id);
        if (item) reportsWhileItRuns = Math.max(reportsWhileItRuns, item.reports);
        return item === undefined;
      },
      60_000,
    );
    await until("the end of the last wake turn", () => thread.session.snapshot().status === "idle", 30_000);
    await sleep(1500);
    const transcript = await transcriptOf(thread.session);
    const saw = transcript.filter((message) => message.role === "assistant" && /SAW/.test(message.content));
    check("the Monitor reported 2 times or more while it ran", reportsWhileItRuns >= 2, reportsWhileItRuns);
    check("each report started a wake turn", thread.selfStarted >= 3, thread.selfStarted);
    check("the agent replied to each report", saw.length >= 3, saw.length);
    report(thread, { turn1: first, reportsWhileItRuns, transcript });
    await thread.connection()?.close();
  },

  // 4. The list, and the stop of one item. Also: what `backgroundTasks()`
  // of the SDK does.
  async "list-stop"() {
    const thread = await openThread();
    const { outcome } = thread.send(
      "Run these two shell commands with the Bash tool, each one in its own call with run_in_background set to true: `sleep 93; echo ONE` and `sleep 94; echo TWO`. Then reply with exactly one word: STARTED. Do not wait for them.",
    );
    const first = await outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    const items = thread.state().background;
    check("the list has two commands", items.length === 2, items);
    check(
      "the last level of the SDK has the same two ids",
      JSON.stringify([...(thread.levels.at(-1) ?? [])].sort()) ===
        JSON.stringify(items.map((item) => item.id).sort()),
      thread.levels.at(-1),
    );
    const [one, two] = items;
    log(`CALL stopItem(${one.id})`);
    await thread.connection().stopItem(one.id);
    await until(
      "the end of the item",
      () => !thread.state().background.some((item) => item.id === one.id),
      10_000,
    );
    await sleep(3000);
    check(
      "the stopped item left the list, and the other one stays",
      thread.state().background.length === 1 && thread.state().background[0].id === two.id,
      thread.state().background,
    );
    check(
      "the OS process of one command is gone, and the other one runs",
      [processesWith("sleep 93"), processesWith("sleep 94")].filter((found) => found.length === 0)
        .length === 1,
      { one: processesWith("sleep 93"), two: processesWith("sleep 94") },
    );
    check("the stop of one item starts no wake turn", thread.selfStarted === 0, thread.selfStarted);
    // `backgroundTasks()` does not give the list: it moves the tool calls
    // that run to the background.
    const turn2 = thread.send(
      "Run this exact shell command with the Bash tool: `python3 -c 'import time; time.sleep(41); print(1)'`. Do NOT set run_in_background. After it finishes, reply with exactly one word: DONE.",
    );
    await until("the foreground command", () => processesWith("time.sleep(41)").length > 0, 30_000);
    // The CLI registers a foreground command as a task after about 2 s.
    // Before that, `backgroundTasks()` answers `true` and moves nothing.
    await until(
      "the task of the foreground command",
      () => thread.connection().foreground.size > 0,
      20_000,
    );
    const before = thread.state().background.length;
    log("CALL backgroundTasks()");
    const moved = await thread.connection().run.backgroundTasks();
    log("backgroundTasks ->", short(moved));
    const isMoved = await until(
      "the item of the moved command",
      () => thread.state().background.length === before + 1,
      10_000,
    );
    check(
      "`backgroundTasks()` moved the foreground command to the list",
      isMoved,
      thread.state().background,
    );
    // The agent can end its turn now, or wait for the command: the two occurred.
    const stopped = await thread.connection().stopAllItems();
    const second = await turn2.outcome;
    report(thread, { turn1: first, turn2: second, moved });
    await sleep(1500);
    check(
      "after the stop of each item, no command of the probe runs",
      processesWith("sleep 94").length === 0 && processesWith("time.sleep(41)").length === 0,
      stopped,
    );
    await thread.connection()?.close();
  },

  // 5. The mark Tool on the tool bridge. The id that the agent gives
  // matches an item of the list.
  async mark() {
    let thread;
    const { tool, calls } = markTool(() => thread);
    thread = await openThread({ tools: [tool] });
    const { outcome } = thread.send(
      'Run the shell command `sleep 20; echo BGDONE` with the Bash tool, with run_in_background set to true. Then call the mark tool for that command with mark "wait". Then reply with exactly one word: STARTED. Do not wait for the command. When you later learn that the command ended, reply with exactly: ENDED.',
    );
    const first = await outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    check("the agent called the mark Tool one time", calls.length === 1, calls);
    check("the id that the agent gave is an item of the list", calls[0]?.known === true, calls[0]);
    const afterTurn = thread.state();
    check(
      "after turn 1 the activity is working: the marked command holds",
      afterTurn.activity === "working",
      afterTurn,
    );
    await until("the wake turn", () => thread.selfStarted > 0, 50_000);
    await until(
      "the end of the wake turn",
      () => thread.session.usage().total.calls >= 2 && thread.session.snapshot().status === "idle",
      40_000,
    );
    await sleep(500);
    check("the activity is idle", thread.activity() === "idle");
    // The facts to the end of the marked command: the report waits, so the
    // thread is working there, and a Run does not end.
    const recorded = thread.facts.facts;
    const endOfCommand = recorded.findIndex(
      (fact) => fact.type === "background.ended" && fact.id === calls[0]?.id,
    );
    check(
      "no moment is idle between the end of the marked command and the wake turn",
      endOfCommand >= 0 && threadState(recorded.slice(0, endOfCommand + 1)).activity === "working",
      recorded.slice(endOfCommand - 1, endOfCommand + 3).map((fact) => fact.type),
    );
    // The bridge of the first `chat()` call must serve the later turns.
    const turn3 = thread.send(
      'Run the shell command `sleep 60; echo AGAIN` with the Bash tool, with run_in_background set to true. Then call the mark tool for that command with mark "needs-person". Then reply with exactly one word: STARTED.',
    );
    const third = await turn3.outcome;
    check(
      "the mark Tool works in a later turn of the same process",
      calls.length === 2 && calls[1]?.known === true,
      calls,
    );
    check(
      "the mark needs-person gives the activity waiting-for-person",
      thread.activity() === "waiting-for-person",
      thread.activity(),
    );
    report(thread, {
      turn1: first,
      turn3: third,
      markCalls: calls,
      transcript: await transcriptOf(thread.session),
    });
    await thread.connection()?.stopAllItems();
    await thread.connection()?.close();
  },
};
