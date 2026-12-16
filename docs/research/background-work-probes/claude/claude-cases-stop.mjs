// PROTOTYPE, not for a pull request. Cases of `real-claude.mjs`:
// the Stop: with a steer in delivery, after a steer, and with background work.
import {
  work,
  log,
  sleep,
  short,
  isAlive,
  processesWith,
  check,
  until,
} from "./claude-probe-setup.mjs";
import {
  openThread,
  approveAll,
  transcriptOf,
  report,
} from "./claude-probe-thread.mjs";

export const stopCases = {
  // 12. Stop with a steer in delivery. The steer must not run after the
  // stop, and the session must record it as not delivered.
  async "stop-with-steer"() {
    const thread = await openThread({
      permissionMode: "default",
      allowedTools: ["Bash(python3:*)"],
    });
    const toolStarted = new Promise((done) => thread.session.onEvent("TOOL_CALL_START", done));
    const queued = new Promise((done) => {
      thread.onLifecycle = ({ state }) => {
        if (state === "queued") done();
      };
    });
    const { turn, outcome } = thread.send(
      "Run this exact shell command with the Bash tool: `python3 -c 'import time; time.sleep(53); print(1)'`. After it finishes, reply with exactly one word: ALPHA.",
    );
    approveAll(thread, turn);
    await toolStarted;
    await sleep(3000);
    const steer = thread.send("New instruction: reply with exactly one word, BRAVO, not ALPHA.", {
      mode: "steer",
      inputId: "in-steer",
    });
    const steerReceipt = await steer.turn.receipt;
    log("steer receipt", short(steerReceipt));
    await queued;
    await sleep(1000);
    // The steer is in delivery: the CLI has it in its queue.
    const takeBack = await thread.session.cancelInput({ inputId: "in-steer" });
    check(
      "cancelInput during delivery answers rejected: not_waiting",
      takeBack.status === "rejected" && takeBack.reason === "not_waiting",
      takeBack,
    );
    const stop = await thread.stop();
    const ended = await outcome;
    const settled = await Promise.race([
      thread.session.settled({ inputId: "in-steer" }),
      sleep(20_000).then(() => "not settled after 20 seconds"),
    ]);
    log("steer settled", short(settled));
    // Wait: a steer that runs as a new turn starts in this time.
    await sleep(8000);
    const transcript = await transcriptOf(thread.session);
    check(
      "the CLI removed the steer from its queue",
      stop.given.length === 1 && stop.given[0].removed === true,
      stop.given,
    );
    check(
      "cancelInput after the adapter gave up the steer is accepted",
      stop.cancelled.length === 1 && stop.cancelled[0].status === "accepted",
      stop.cancelled,
    );
    check("the turn ended as cancelled", /Cancel/i.test(ended.rejected ?? ""), ended);
    check("the steer settled as aborted: not delivered", settled?.outcome === "aborted", settled);
    check(
      "the steer did not run: the transcript has no BRAVO reply and no steer message",
      !transcript.some(
        (message) =>
          (message.role === "assistant" && /BRAVO/.test(message.content)) ||
          (message.role === "user" && /BRAVO/.test(message.content)),
      ),
      transcript,
    );
    check(
      "one model call: no new turn ran for the steer",
      thread.session.usage().total.calls <= 1,
      thread.session.usage().total.calls,
    );
    check("the command of the turn is gone", processesWith("time.sleep(53)").length === 0);
    check("the process of the CLI stays", isAlive(thread.spawns[0].pid));
    // The thread takes the next message in the same process.
    const next = thread.send("Reply with exactly one word: PONG.");
    const second = await next.outcome;
    check(
      "the next message runs in the same process, and the steer is not in it",
      /PONG/.test(second.text ?? "") && thread.spawns.length === 1,
      second,
    );
    report(thread, {
      stop,
      takeBack,
      turn: ended,
      steerSettled: settled,
      interrupt: thread.interrupts,
      turn2: second,
      transcript: await transcriptOf(thread.session),
    });
    await thread.connection()?.close();
  },

  // 12b. The window of the Stop: the CLI took the steer before the Stop.
  // The steer is delivered, so it stays in the turn that stops.
  async "stop-after-steer"() {
    const thread = await openThread({
      permissionMode: "default",
      allowedTools: ["Bash(python3:*)"],
    });
    const toolStarted = new Promise((done) => thread.session.onEvent("TOOL_CALL_START", done));
    const taken = new Promise((done) => {
      let steer;
      thread.onLifecycle = ({ uuid, state }) => {
        if (state === "queued" && steer === undefined && toolIsRunning) steer = uuid;
        if (state === "started" && uuid === steer) done();
      };
    });
    let toolIsRunning = false;
    const { turn, outcome } = thread.send(
      "Run this exact shell command with the Bash tool: `python3 -c 'import time; time.sleep(8); print(1)'`. After it finishes, run this exact shell command with the Bash tool: `python3 -c 'import time; time.sleep(54); print(2)'`. Then reply with exactly one word: ALPHA.",
    );
    approveAll(thread, turn);
    await toolStarted;
    toolIsRunning = true;
    await sleep(2000);
    const steer = thread.send("New instruction: your last reply must be exactly one word, BRAVO.", {
      mode: "steer",
      inputId: "in-steer",
    });
    await steer.turn.receipt;
    await taken;
    log("the CLI took the steer");
    await sleep(1500);
    const stop = await thread.stop();
    const ended = await outcome;
    const settled = await Promise.race([
      thread.session.settled({ inputId: "in-steer" }),
      sleep(20_000).then(() => "not settled after 20 seconds"),
    ]);
    log("steer settled", short(settled));
    await sleep(6000);
    const transcript = await transcriptOf(thread.session);
    check("the adapter had no steer to give up", stop.given.length === 0, stop.given);
    check("no input waited in the session", stop.cancelled.length === 0, stop.cancelled);
    check("the turn ended as cancelled", /Cancel/i.test(ended.rejected ?? ""), ended);
    check(
      "the steer is in the transcript: it was delivered",
      transcript.some((message) => message.role === "user" && /BRAVO/.test(message.content)),
      transcript,
    );
    check(
      "the steer did not run as a new turn after the Stop",
      thread.session.snapshot().status === "idle" &&
        !transcript.some((message) => message.role === "assistant" && /BRAVO/.test(message.content)),
      transcript.at(-1),
    );
    report(thread, { stop, turn: ended, steerSettled: settled, transcript });
    await thread.connection()?.close();
  },

  // 15. Stop ends the turn and each item of background work. No wake turn
  // starts after a Stop.
  async "stop-all"() {
    const thread = await openThread();
    const first = await thread.send(
      'Do two things. First: run the shell command `sleep 66; echo BGDONE` with the Bash tool, with run_in_background set to true. Second: start one subagent with the Agent tool (subagent_type "general-purpose", run_in_background true) with the prompt "Run this exact shell command with the Bash tool, and do NOT set run_in_background: `python3 -c \'import time; time.sleep(67); print(1)\'`. Then reply with the output." Then reply with exactly one word: STARTED. Do not wait.',
    ).outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    await until("the command of the Subagent", () => processesWith("time.sleep(67)").length > 0, 30_000);
    // A turn with a foreground command runs when the person stops.
    const toolStarted = new Promise((done) => thread.session.onEvent("TOOL_CALL_START", done));
    const { outcome } = thread.send(
      "Run this exact shell command with the Bash tool: `python3 -c 'import time; time.sleep(68); print(1)'`. Do NOT set run_in_background. After it finishes, reply with exactly one word: DONE.",
    );
    await toolStarted;
    await until("the foreground command", () => processesWith("time.sleep(68)").length > 0, 20_000);
    const before = thread.state();
    check(
      "before the Stop: a turn, a command and a Subagent",
      before.turn !== undefined && before.background.length === 2,
      before.background,
    );
    const stop = await thread.stop();
    const ended = await outcome;
    await until("the end of each item", () => thread.state().background.length === 0, 15_000);
    await sleep(6000);
    const after = thread.state();
    const left = {
      command: processesWith("sleep 66"),
      subagent: processesWith("time.sleep(67)"),
      foreground: processesWith("time.sleep(68)"),
    };
    check("the turn ended as cancelled", /Cancel/i.test(ended.rejected ?? ""), ended);
    if (process.env.STOP_ITEMS === "0") {
      // Only the interrupt: what it stops by itself.
      check(
        "the interrupt stopped the Subagent and its command",
        !after.background.some((item) => item.kind === "subagent") && left.subagent.length === 0,
        { background: after.background, left },
      );
      check(
        "the interrupt did not stop the background command",
        after.background.some((item) => item.kind === "command") && left.command.length > 0,
        { background: after.background, left },
      );
      check("the foreground command of the turn is gone", left.foreground.length === 0, left);
    } else {
      check("the list is empty after the Stop", after.background.length === 0, after.background);
      check(
        "no OS process of the turn or of the background work runs",
        left.command.length + left.subagent.length + left.foreground.length === 0,
        left,
      );
    }
    check("the activity is idle after the Stop", after.activity === "idle");
    check(
      "no wake turn started after the Stop",
      thread.wakeTexts.length === 0 && thread.session.snapshot().status === "idle",
      { selfStarted: thread.selfStarted, wakeTexts: thread.wakeTexts },
    );
    check("the process of the CLI stays", isAlive(thread.spawns[0].pid));
    report(thread, {
      stop,
      turn: ended,
      left,
      interrupt: thread.interrupts,
      selfStartedAfterStop: thread.selfStarted,
    });
    await thread.connection()?.close();
  },
};
