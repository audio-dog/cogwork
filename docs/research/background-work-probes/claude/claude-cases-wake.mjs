// PROTOTYPE, not for a pull request. Cases of `real-claude.mjs`:
// the wake turn in the session, and a message while only background work runs.
import {
  which,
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
} from "./claude-probe-thread.mjs";

export const wakeCases = {
  // 13a (HI-63). A wake turn goes after a turn that runs: when a command
  // ends during a turn, the CLI gives the notice to that turn, and it
  // starts no turn by itself.
  async "notice-in-turn"() {
    const thread = await openThread();
    const first = await thread.send(BASH_BACKGROUND(9)).outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    const second = await thread.send(
      "Run this exact shell command with the Bash tool: `python3 -c 'import time; time.sleep(19); print(1)'`. Do NOT set run_in_background. After it finishes, tell me in one short sentence if the first background command ended.",
    ).outcome;
    await sleep(8000);
    check("the command ended during turn 2", thread.state().background.length === 0);
    check("the CLI started no turn by itself", thread.selfStarted === 0, thread.selfStarted);
    check(
      "the session ran two turns, and no wake turn",
      thread.session.usage().total.calls === 2 && thread.session.snapshot().status === "idle",
      thread.session.usage().total.calls,
    );
    report(thread, { turn1: first, turn2: second });
    await thread.connection()?.close();
  },

  // 13b (TO-A5). A wake turn that Cogwork starts on Claude Code: the report
  // of a thread, which is not background work of Claude Code. Cogwork sends
  // the report as a message.
  async "wake-message"() {
    const thread = await openThread();
    const first = await thread.send("Remember the word PELICAN. Reply with exactly one word: OK.").outcome;
    check("turn 1 replies OK", /OK/.test(first.text ?? ""), first);
    const callsBefore = thread.session.usage().total.calls;
    thread.wake(
      '[Thread child-1 is idle] Its result: "The tests pass." Reply with exactly: WOKE, then the word that you remember.',
    );
    await until(
      "the end of the wake turn",
      () => thread.session.usage().total.calls > callsBefore && thread.session.snapshot().status === "idle",
      40_000,
    );
    await sleep(500);
    const transcript = await transcriptOf(thread.session);
    const wakeTurn = [...thread.turns.values()].at(-1);
    check(
      "the adapter got the wake mark, and no turn of the CLI was there to take",
      wakeTurn?.isWake === true && wakeTurn.tookSelfStartedTurn === false,
      wakeTurn,
    );
    check(
      "the agent got the report as a message",
      /WOKE/.test(transcript.at(-1)?.content ?? "") && /PELICAN/.test(transcript.at(-1)?.content ?? ""),
      transcript.at(-1),
    );
    check("the CLI started no turn by itself", thread.selfStarted === 0);
    report(thread, { transcript, turns: [...thread.turns.values()] });
    await thread.connection()?.close();
  },

  // 13c. A wake turn and the queue. A message that waits in the session
  // (a follow-up) runs after a wake turn: the session has no hold. So the
  // queue of Cogwork must keep a held message out of the session.
  async "wake-queue"() {
    const thread = await openThread();
    const first = await thread.send(BASH_BACKGROUND(12)).outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    await until("the wake turn", () => thread.selfStarted > 0, 40_000);
    // While the wake turn runs, a message goes to the queue of the session.
    const queuedReceipt = await thread.session.send("Reply with exactly one word: QUEUED.", {
      mode: "followUp",
      inputId: "in-queued",
    }).receipt;
    log("follow-up receipt", short(queuedReceipt));
    await until(
      "the end of each turn",
      () => thread.session.snapshot().status === "idle" && thread.session.snapshot().queuedTurns === 0,
      60_000,
    );
    await sleep(1000);
    const transcript = await transcriptOf(thread.session);
    check(
      "the session ran the queued message after the wake turn, with no hold",
      transcript.some((message) => message.role === "assistant" && /QUEUED/.test(message.content)),
      transcript.at(-1),
    );
    report(thread, { queuedReceipt, transcript, turns: [...thread.turns.values()] });
    await thread.connection()?.close();
  },

  // 14. A message of the person while only background work runs starts a
  // turn immediately, and the background work continues.
  async message() {
    const thread = await openThread();
    const first = await thread.send(BASH_BACKGROUND(31)).outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    await sleep(3000);
    const sentAt = Date.now();
    const textStarted = new Promise((done) =>
      thread.session.onEvent("TEXT_MESSAGE_CONTENT", () => done(Date.now())),
    );
    const next = thread.send("Reply with exactly one word: PONG.");
    const receipt = await next.turn.receipt;
    const firstTextMs = (await textStarted) - sentAt;
    const second = await next.outcome;
    check("the message is accepted, not queued", receipt.status === "accepted", receipt);
    check("the turn replied PONG", /PONG/.test(second.text ?? ""), second);
    check(
      "the background command runs after that turn",
      thread.state().background.length === 1 && processesWith("sleep 31").length > 0,
      thread.state().background,
    );
    check("the same process ran the turn", thread.spawns.length === 1);
    await until("the wake turn", () => thread.selfStarted > 0, 50_000);
    await until(
      "the end of the wake turn",
      () => thread.session.usage().total.calls >= 3 && thread.session.snapshot().status === "idle",
      40_000,
    );
    await sleep(500);
    const transcript = await transcriptOf(thread.session);
    check(
      "the end of the command started a wake turn later",
      /ENDED/.test(transcript.at(-1)?.content ?? ""),
      transcript.at(-1),
    );
    report(thread, { firstTextMs, turn1: first, turn2: second, transcript });
    await thread.connection()?.close();
  },
};
