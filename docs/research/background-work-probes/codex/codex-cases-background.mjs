// PROTOTYPE, not for a pull request. Cases of `real-codex.mjs`: the mark Tool
// (case 8), a Subagent (case 9), and a message while only background work
// runs (case 14).

import {
  turns,
  betweenTurns,
  serverRequests,
  cogwork,
  open,
  send,
  approveWaits,
  listTerminals,
} from "./codex-probe-cogwork.mjs";
import { report } from "./codex-probe-report.mjs";
import {
  log,
  sleep,
  short,
  osProcesses,
  THREAD,
  mode,
  facts,
  later,
  settled,
  expect,
  expectActivity,
  waitFor,
} from "./codex-probe-setup.mjs";
import { markCalls, mark, marker, BACKGROUND_RULES, REPORT_RULE } from "./codex-probe-tools.mjs";

export const backgroundCases = {
  // One prompt of `$PROMPT`, then `$AFTER_MS` of time: a look at the agent
  // and at the wire. Not a case of the ticket.
  async ask() {
    const session = await open();
    const result = await send(session, process.env.PROMPT ?? "Reply with exactly one word: ALPHA.");
    log("REPLY", result.text);
    await sleep(Number(process.env.AFTER_MS ?? 0));
    await settled();
    await report(session, { text: result.text, betweenTurns });
  },

  // Case 8. The mark Tool. The id that the agent gives must match the
  // command that runs. `thread/backgroundTerminals/list` is a second source,
  // and `terminate` stops ONE item.
  async mark() {
    const [a, b] = [marker(), marker()];
    const session = await open({}, [mark]);
    const finished = [];
    session.onEvent("RUN_FINISHED", ({ event }) => finished.push(event.runId));
    const first = send(
      session,
      `Start two shell commands, each one with its own exec_command call: first \`sleep 90.${a}; echo done-${a}\`, then \`sleep 25.${b}; echo done-${b}\`. ${BACKGROUND_RULES} Then call the mark tool one time: mark the FIRST command (sleep 90.${a}) with the mark "wait". Give the tool the id of that command. Then reply with exactly one word: STARTED. ${REPORT_RULE}`,
    );
    // Below Full access, Codex asks for each command and for the Tool.
    const approved = mode === "full-access" ? [] : approveWaits(session, first);
    const firstResult = await first;
    await waitFor("the first turn ended", () => finished.length >= 1, 5000);
    log("FIRST", firstResult.text, JSON.stringify(approved));
    expect("calls of the mark Tool", markCalls.length, 1);
    expect("the id of the agent matches an item of the list", markCalls[0]?.matched, true);
    const list = await listTerminals("after the turn");
    const marked = facts.state().background.find((item) => item.mark === "wait");
    // The id that the agent gave is the `processId` of Codex.
    const terminal = list.find((entry) => entry.processId === markCalls[0]?.agentId);
    log("the mark call:", JSON.stringify(markCalls[0]));
    log(
      "the marked item:",
      JSON.stringify(marked),
      "the entry of Codex:",
      JSON.stringify(terminal, (_key, value) => (typeof value === "bigint" ? Number(value) : value)),
    );
    expect("the marked item is the first command", marked?.label?.includes(`sleep 90.${a}`), true);
    expect(
      "the list of Codex has the marked id, with the same command",
      terminal?.command?.includes(`sleep 90.${a}`),
      true,
    );
    expect("the list of Codex has two entries", list.length, 2);
    // The marked command holds the thread.
    await expectActivity("after the turn, with a marked command", "working");
    log("OS:", JSON.stringify(osProcesses(`sleep 90.${a}`)));
    // The stop of ONE item.
    const terminated = await cogwork.adapter.terminateBackground(THREAD, marked.id);
    log("thread/backgroundTerminals/terminate ->", JSON.stringify(terminated));
    expect("terminate answers terminated", terminated?.terminated, true);
    await waitFor(
      "the marked command ended",
      () => !facts.state().background.some((item) => item.id === marked.id),
      10_000,
    );
    const endOfMarked = facts.facts.find((fact) => fact.type === "background.ended" && fact.id === marked.id);
    expect("the outcome of the stopped command", endOfMarked?.outcome, "stopped");
    await sleep(500);
    expect("the stopped command is gone (OS)", osProcesses(`sleep 90.${a}`).length, 0);
    expect("the other command runs (OS)", osProcesses(`sleep 25.${b}`).length > 0, true);
    const after = await listTerminals("after the stop of one item");
    expect("the list of Codex has one entry", after.length, 1);
    // The other command has no mark.
    await expectActivity("after the stop of the marked command", "idle");
    expect("no wake turn for a stopped item", cogwork.wakes.length, 0);
    // The other command ends: its report starts a wake turn.
    await waitFor("the wake turn ended", () => finished.length >= 2, 90_000);
    const reply = JSON.stringify(
      (await session.transcript()).findLast((message) => message.role === "assistant")?.content,
    );
    log("WAKE REPLY", reply);
    expect("the agent got the report of the second command", reply.includes(`done-${b}`), true);
    await expectActivity("at the end", "idle");
    const clean = await cogwork.adapter.rpc(THREAD, "thread/backgroundTerminals/clean", {
      threadId: cogwork.adapter.stateOf(THREAD).codexThreadId,
    });
    log("thread/backgroundTerminals/clean with no command ->", JSON.stringify(clean));
    await report(session, { firstText: firstResult.text, markCalls, wakeReply: reply, betweenTurns });
  },

  // Case 9. A Subagent of Codex that completes AFTER the turn of its parent
  // ended. It holds the thread, and its report starts a wake turn.
  // `MODE=supervised`: the Subagent asks for an approval while no turn runs
  // in the parent (PO-05).
  async subagent() {
    const id = marker();
    const session = await open(
      process.env.WAKE_FLAG === "1" ? { threadConfig: { "features.wake_on_agent_messages": true } } : {},
    );
    const finished = [];
    session.onEvent("RUN_FINISHED", ({ event }) => finished.push(event.runId));
    // The answer of the person to a request that comes with no turn.
    let idleRequestId = 0;
    cogwork.idleAnswer = async (message) => {
      const requestId = `idle-${(idleRequestId += 1)}`;
      await later(() => facts.record({ type: "request.opened", requestId, kind: "approval" }));
      await expectActivity("while a Subagent asks and no turn runs", "waiting-for-person");
      log("...the person waits 4 seconds, then approves...");
      await sleep(4000);
      await later(() => facts.record({ type: "request.closed", requestId }));
      if (message.method === "item/commandExecution/requestApproval") return { decision: "accept" };
      if (message.method === "item/fileChange/requestApproval") return { decision: "accept" };
      if (message.method === "mcpServer/elicitation/request") return { action: "accept", content: {} };
      return undefined;
    };
    const first = send(
      session,
      `Use your spawn_agent tool one time to start a sub-agent with this task: "Run the shell command \`sleep 20.${id}; echo sub-${id}\` and wait until it finishes. Then reply with exactly: SUBDONE ${id}". Do not wait for the sub-agent: do not call wait_agent, and do not close the sub-agent. Then reply with exactly one word: STARTED. Later, a message will report that the sub-agent ended. When you get that message, do not run any command and do not call any tool: reply with exactly \`GOT <the last message of the sub-agent>\`.`,
    );
    const firstResult = await first;
    await waitFor("the first turn ended", () => finished.length >= 1, 5000);
    log("FIRST", firstResult.text);
    const started = await waitFor(
      "a Subagent started",
      () => facts.facts.find((fact) => fact.type === "background.started" && fact.kind === "subagent"),
      15_000,
    );
    expect("a Subagent is in the list", started !== undefined, true);
    const endedEarly = facts.facts.some(
      (fact) => fact.type === "background.ended" && fact.id === started?.id,
    );
    expect("the Subagent runs after the turn of its parent", endedEarly, false);
    // A Subagent always holds the thread, with no mark.
    await expectActivity("after the turn of the parent, while the Subagent runs", "working");
    log("Subagent threads:", short([...(cogwork.adapter.stateOf(THREAD)?.subagents.values() ?? [])], 900));
    const ended = await waitFor(
      "the Subagent ended",
      () => facts.facts.find((fact) => fact.type === "background.ended" && fact.id === started?.id),
      120_000,
    );
    expect("the Subagent ended after the turn of its parent", ended?.afterItsTurn, true);
    expect("the outcome of the Subagent", ended?.outcome, "completed");
    // Did Codex start a turn in the parent thread itself?
    const codexWoke = betweenTurns.some(
      (entry) => entry.method === "turn/started" && entry.ofThread === "session",
    );
    await waitFor("the wake turn ended", () => finished.length >= 2, 120_000);
    const transcript = await session.transcript();
    const reply = JSON.stringify(transcript.findLast((message) => message.role === "assistant")?.content);
    log("WAKE REPLY", reply);
    expect("the agent got the report of the Subagent", reply.includes(`SUBDONE ${id}`), true);
    expect("wake messages of Cogwork", cogwork.wakes.length, 1);
    await sleep(3000);
    await expectActivity("at the end", "idle");
    await report(session, {
      firstText: firstResult.text,
      wakeReply: reply,
      codexStartedATurnInTheParentItself: codexWoke,
      serverRequests,
      subagents: [...(cogwork.adapter.stateOf(THREAD)?.subagents.values() ?? [])],
      betweenTurns: betweenTurns.filter(
        (entry) =>
          ![
            "item/agentMessage/delta",
            "item/reasoning/summaryTextDelta",
            "item/commandExecution/outputDelta",
          ].includes(entry.method),
      ),
    });
  },

  // Case 14. A message of the person while ONLY background work runs: it
  // starts a turn immediately, and the command continues.
  async "message-during-background"() {
    const id = marker();
    const session = await open();
    const finished = [];
    session.onEvent("RUN_FINISHED", ({ event }) => finished.push(event.runId));
    const first = await send(
      session,
      `Start the shell command \`sleep 30.${id}; echo done-${id}\` one time. ${BACKGROUND_RULES} Then reply with exactly one word: STARTED. ${REPORT_RULE}`,
    );
    await waitFor("the first turn ended", () => finished.length >= 1, 5000);
    log("FIRST", first.text);
    await expectActivity("after the turn, while only the command runs", "idle");
    expect("the command runs before the message (OS)", osProcesses(`sleep 30.${id}`).length > 0, true);
    const sentAt = Date.now();
    const second = send(session, "Do not run any command. Reply with exactly one word: OK2.");
    const receipt = await second.receipt;
    expect("the receipt of the message of the person", receipt.status, "accepted");
    await waitFor("the second turn started", () => turns.length >= 2, 20_000);
    log(`the turn of the person started ${Date.now() - sentAt} ms after the send`);
    await expectActivity("while the turn of the person runs", "working");
    const during = await listTerminals("while the turn of the person runs");
    expect("the command is in the list of Codex during the turn", during.length, 1);
    const secondResult = await second;
    log("SECOND", secondResult.text);
    expect("the reply of the turn of the person", secondResult.text.includes("OK2"), true);
    await waitFor("the second turn ended", () => finished.length >= 2, 5000);
    const stillRuns = !facts.facts.some((fact) => fact.type === "background.ended");
    expect("the command continues after the turn of the person (facts)", stillRuns, true);
    expect(
      "the command continues after the turn of the person (OS)",
      osProcesses(`sleep 30.${id}`).length > 0,
      true,
    );
    await listTerminals("after the turn of the person");
    const ended = await waitFor(
      "the command ended",
      () => facts.facts.find((fact) => fact.type === "background.ended"),
      60_000,
    );
    expect("the later end of the command", ended?.outcome, "completed");
    await waitFor("the wake turn ended", () => finished.length >= 3, 90_000);
    const reply = JSON.stringify(
      (await session.transcript()).findLast((message) => message.role === "assistant")?.content,
    );
    log("WAKE REPLY", reply);
    expect("the agent got the report", reply.includes(`done-${id}`), true);
    await report(session, {
      firstText: first.text,
      secondText: secondResult.text,
      wakeReply: reply,
      betweenTurns,
    });
  },
};
