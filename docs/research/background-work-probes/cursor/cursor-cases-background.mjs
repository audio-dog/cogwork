// PROTOTYPE, not for a pull request. The cases of a background shell: case
// 11 (the events, the mark Tool, the wake turn, the stop of one shell) and
// case 14 (a message of the person while only background work runs).
import { existsSync } from "node:fs";

import {
  terminalFiles,
  tag,
  fileOf,
  processesOf,
  commandOf,
  BACKGROUND,
  END,
} from "./cursor-probe-commands.mjs";
import {
  which,
  log,
  sleep,
  short,
  events,
  isAlive,
  until,
  facts,
  check,
  expectActivity,
  hasLiveTurn,
} from "./cursor-probe-setup.mjs";
import {
  adapter,
  backgroundEvents,
  session,
  sessionStatus,
  open,
  wake,
  reportOf,
  nextBackground,
  endOf,
  personTurn,
  toolCallOf,
  transcript,
  markCalls,
  mark,
  report,
} from "./cursor-probe-thread.mjs";

const cases = {
  // The published SDK: no event, and the shell ends with the run.
  async "11-published"() {
    await open({ backgroundHook: false });
    // During the turn: is the OS process of the shell alive? (The pid comes from the terminal file.)
    const seenAlive = new Set();
    const watch = setInterval(() => {
      for (const file of terminalFiles()) if (file.pid && isAlive(Number(file.pid))) seenAlive.add(file.pid);
    }, 250);
    const { result } = await personTurn(
      "1",
      `${BACKGROUND(12, "bg")} Then reply with one line: the id of the background shell and its pid, as you know them. ${END}`,
    );
    const afterTurn = {
      processes: processesOf("bg"),
      terminals: terminalFiles(),
      background: backgroundEvents.length,
    };
    clearInterval(watch);
    log("AFTER THE TURN", short({ ...afterTurn, pidsSeenAliveDuringTheTurn: [...seenAlive] }, 1200));
    check(
      "the shell process ran during the turn",
      afterTurn.terminals.length === 1 && seenAlive.has(afterTurn.terminals[0].pid),
      [...seenAlive],
    );
    expectActivity("after the turn (no fact came)", "idle");
    await sleep(15_000);
    const wroteFile = existsSync(fileOf("bg"));
    const shellTool = events("tool.end").filter((entry) => entry.name === "shell");
    check(
      "the SDK gave the adapter no event for the background shell",
      backgroundEvents.length === 0 && facts.facts.every((fact) => !fact.type.startsWith("background.")),
    );
    check(
      "the SDK wrote a terminal file with the shell id and the pid",
      afterTurn.terminals.length === 1,
      afterTurn.terminals,
    );
    check(
      "the agent knows the shell id and the pid",
      afterTurn.terminals.some(
        (file) => result.text?.includes(file.shellId) && result.text?.includes(file.pid),
      ),
      result.text,
    );
    check(
      "the shell process was gone at the end of the turn",
      afterTurn.processes.length === 0,
      afterTurn.processes,
    );
    check("the command did not complete (no file after 15 s)", wroteFile === false);
    check("the terminal file says `aborted`", terminalFiles()[0]?.status === "aborted", terminalFiles());
    await report({
      turn: result,
      afterTurn,
      shellToolResults: shellTool.map((entry) => entry.result),
      wroteFileAfter15s: wroteFile,
      terminalFilesAtEnd: terminalFiles(),
    });
  },

  // A background shell with the hook: the events, the wake turn, the mark Tool.
  async 11() {
    const toolRoute = which === "11-mcp" ? "mcp" : "custom";
    await open({ toolRoute }, [mark]);
    const turn1 = session.send(
      `${BACKGROUND(25, "bg")} Then call the \`mark\` tool one time, with the id of that background shell and the mark \`wait\`. ` +
        `Then reply with one line: the id of the background shell and its pid, as you know them. ${END}`,
    );
    const started = await Promise.race([
      nextBackground((event) => event.event === "started"),
      endOf(turn1).then((ended) => {
        throw new Error(`The turn ended with no background shell: ${JSON.stringify(ended)}`);
      }),
    ]);
    expectActivity("the turn runs, the shell started", "working");
    const result1 = await endOf(turn1);
    log("TURN ENDED 1", short(result1));
    const list1 = await adapter.listBackground();
    log("LIST after turn 1", short(list1));
    const marked = markCalls.find((entry) => entry.result.matched);
    check(
      "the adapter got `started` during the turn, with the shell id and the pid",
      started.hadTurn === true && typeof started.pid === "number",
      { id: started.id, pid: started.pid },
    );
    check("the mark Tool ran, and the id of the agent matched the shell", marked !== undefined, markCalls);
    check(
      "the reply of the agent has the shell id",
      result1.text?.includes(started.id) === true,
      result1.text,
    );
    check(
      "after the turn: the shell runs (list of the child, OS process)",
      list1.shells.length === 1 && list1.shells[0].isAlive === true && list1.activeRun === null,
      list1,
    );
    // A marked command holds the thread. With no mark, it does not.
    expectActivity("after turn 1, the marked shell runs", marked ? "working" : "idle");
    const idle = sessionStatus();
    check("the session has no turn while the shell runs", idle.activeOperations === 0, idle);
    if (which === "11-mcp") {
      await adapter.stopAllBackground();
      await nextBackground((event) => event.event === "ended");
      await report({
        toolRoute,
        turn1: result1,
        started: { ...started, shellKeys: undefined },
        markCalls,
        mcpToolCalls: events("tool.start").filter((entry) => entry.name === "mcp"),
      });
      return;
    }

    // The exit comes on the connection, with no run and no turn.
    const ended = await nextBackground((event) => event.event === "ended");
    check(
      "the exit event came with no active run and no turn of the session",
      ended.activeRun === null && ended.hadTurn === false && ended.session?.activeOperations === 0,
      {
        activeRun: ended.activeRun,
        hadTurn: ended.hadTurn,
        session: ended.session,
      },
    );
    check(
      "the exit event has the same shell id, exit code 0, not stopped",
      ended.id === started.id && ended.exitCode === 0 && ended.stopped === false,
      ended,
    );
    check("the command completed (the file exists)", existsSync(fileOf("bg")));
    expectActivity("the shell ended, the wake turn did not start", "idle");

    // Cogwork sends the report as a message. The message starts the wake turn.
    const before = session.usage().total.calls;
    await wake(reportOf(ended));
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
    const messages = await transcript();
    const reply = messages.at(-1);
    check(
      "the agent shows that it got the report",
      /REPORT-RECEIVED/.test(reply?.content ?? "") && reply.content.includes(started.id),
      reply,
    );
    check("the wake turn was one model call", session.usage().total.calls === before + 1, {
      before,
      after: session.usage().total.calls,
    });
    await report({
      toolRoute,
      turn1: result1,
      started: { ...started, shellKeys: undefined },
      shellKeys: started.shellKeys,
      ended,
      markCalls,
      terminalFilesAtEnd: terminalFiles(),
      transcript: messages,
    });
  },

  // The stop of ONE shell of two.
  async "11-stop-one"() {
    await open();
    const { result } = await personTurn(
      "1",
      "Start TWO shell commands as BACKGROUND commands, each one in its own shell call (send each one to the background immediately; do not wait): " +
        `first \`${commandOf(45, "a")}\`, then \`${commandOf(18, "b")}\`. Then reply with one line: the ids of the two background shells. ` +
        "Then end your turn. Do NOT wait for the commands, and do not check on them.",
    );
    const list1 = await adapter.listBackground();
    log("LIST after the turn", short(list1));
    check(
      "two shells run after the turn",
      list1.shells.length === 2 && list1.shells.every((shell) => shell.isAlive),
      list1,
    );
    const a = list1.shells.find((shell) => shell.command.includes(`a-${tag}`));
    const b = list1.shells.find((shell) => shell.command.includes(`b-${tag}`));
    const stopped = await adapter.stopBackground(a.id);
    log("STOP ONE adapter.stopBackground", short(stopped));
    const endedA = await nextBackground((event) => event.event === "ended" && event.id === a.id, 10_000);
    await sleep(500);
    const list2 = await adapter.listBackground();
    log("LIST after the stop of one", short(list2));
    check("the stopped shell reports `stopped: true`", endedA.stopped === true, endedA);
    check("the OS process of the stopped shell is gone", isAlive(a.pid) === false, a.pid);
    check(
      "the other shell continues",
      list2.shells.length === 1 && list2.shells[0].id === b.id && list2.shells[0].isAlive === true,
      list2,
    );
    const endedB = await nextBackground((event) => event.event === "ended" && event.id === b.id, 40_000);
    check(
      "the other shell completed by itself",
      endedB.stopped === false && endedB.exitCode === 0 && existsSync(fileOf("b")),
      endedB,
    );
    check("the stopped command did not complete", existsSync(fileOf("a")) === false);
    expectActivity("the two shells ended", "idle");
    await report({ turn: result, list1, stopped, endedA, endedB, terminalFilesAtEnd: terminalFiles() });
  },

  // A message of the person while ONLY background work runs.
  async 14() {
    await open();
    const first = await personTurn(
      "1",
      `${BACKGROUND(40, "bg")} Then reply with one line: the id of the background shell. ${END}`,
    );
    const list1 = await adapter.listBackground();
    log("LIST after turn 1", short(list1));
    check(
      "the shell runs after turn 1, with no turn",
      list1.shells.length === 1 && list1.shells[0].isAlive && sessionStatus().activeOperations === 0,
      list1,
    );
    // No mark: a command does not hold the thread (HI-61).
    expectActivity("only an unmarked shell runs", "idle");
    const shell = list1.shells[0];
    const sentAt = Date.now();
    const turn2 = session.send("Reply with exactly one word: OK. Do not run a command.");
    const started = await until(
      "turn 2 started",
      () => facts.facts.find((fact) => fact.type === "turn.started" && fact.turnId === turn2.id),
      20_000,
      20,
    );
    const startMs = started.at - sentAt;
    const runStart = await until("the SDK run of turn 2 started", () => events("run.start")[1], 30_000, 50);
    expectActivity("turn 2 runs", "working");
    const listDuring = await adapter.listBackground();
    log("LIST during turn 2", short(listDuring));
    const result2 = await endOf(turn2);
    log("TURN ENDED 2", short(result2));
    const list2 = await adapter.listBackground();
    log("LIST after turn 2", short(list2));
    check("the message of the person started a turn immediately", startMs < 1000, {
      startMs,
      sdkRunStartMs: runStart.at - sentAt,
    });
    check(
      "the shell continues during the new turn",
      listDuring.shells.some((entry) => entry.id === shell.id && entry.isAlive),
      listDuring,
    );
    check(
      "a NEW turn (a new SDK run, and its end) does not stop the background shell",
      list2.shells.some((entry) => entry.id === shell.id && entry.isAlive) && isAlive(shell.pid),
      list2,
    );

    // A steer stops the command that runs in the foreground. Does it stop a background shell?
    // This part needs the live turn: the packages with no patch have no steer in a turn.
    let result3;
    let list3;
    if (hasLiveTurn) {
      const turn3 = session.send(
        "Run the shell command `sleep 20`. After it finishes, reply with exactly one word: ALPHA.",
      );
      const ended3 = endOf(turn3);
      await toolCallOf(turn3, (event) => event.toolCallName === "shell");
      await sleep(2500);
      const steer = session.send("New instruction: reply with exactly one word, BRAVO, not ALPHA.", {
        mode: "steer",
        inputId: "in-steer",
      });
      log("STEER RECEIPT", short(await steer.receipt));
      result3 = await ended3;
      log("TURN ENDED 3", short(result3));
      list3 = await adapter.listBackground();
      log("LIST after the steer of turn 3", short(list3));
      check(
        "a steer does not stop the background shell",
        list3.shells.some((entry) => entry.id === shell.id && entry.isAlive),
        list3,
      );
    } else log("NOT RUN: the steer part of case 14. The packages have no live turn.");

    const ended = await nextBackground((event) => event.event === "ended" && event.id === shell.id, 60_000);
    check(
      "the later exit event: the shell completed by itself",
      ended.stopped === false && ended.exitCode === 0 && existsSync(fileOf("bg")),
      ended,
    );
    expectActivity("the shell ended", "idle");
    await report({
      turn1: first.result,
      turn2: result2,
      turn3: result3,
      startMs,
      sdkRunStartMs: runStart.at - sentAt,
      list1,
      listDuring,
      list2,
      list3,
      ended,
    });
  },
};
cases["11-mcp"] = cases["11"];

export { cases as backgroundCases };
