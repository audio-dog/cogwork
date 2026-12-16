import { existsSync } from "node:fs";

// PROTOTYPE, not for a pull request. The case `background-tool`: choice 3 for
// background work on Cursor. It runs on the PUBLISHED `@cursor/sdk`, with the
// hook OFF. The layer of Cogwork starts the background command
// (`cursor-background-command-tool.mjs`).
//
//   TOOL_HINT=prompt   the prompt also names the Tool. Without it, only the
//                      description of the Tool tells the agent to use it.
import {
  backgroundCommand,
  commandEvents,
  commandListeners,
  commandMark,
  commandMarkCalls,
  commandReportOf,
  nextCommandEvent,
  stopCommand,
} from "./cursor-background-command-tool.mjs";
import { BACKGROUND, END, fileOf, processTree, tag, terminalFiles } from "./cursor-probe-commands.mjs";
import {
  check,
  events,
  expectActivity,
  facts,
  isAlive,
  log,
  short,
  sleep,
  until,
} from "./cursor-probe-setup.mjs";
import { open, personTurn, report, sessionStatus, transcript, wake } from "./cursor-probe-thread.mjs";

const cases = {
  async "background-tool"() {
    const hint =
      process.env.TOOL_HINT === "prompt"
        ? " Use the `background-command` tool for it, not your shell tool."
        : "";
    await open({ backgroundHook: false, toolRoute: "custom" }, [backgroundCommand, commandMark]);
    // The layer above: the report of a command that ended by itself starts a
    // wake turn. A command that Cogwork stopped starts no wake.
    const wakesStarted = [];
    commandListeners.add((event) => {
      if (event.event !== "ended" || event.stopped) return;
      wakesStarted.push(event.id);
      void wake(commandReportOf(event));
    });
    const toolUse = () => ({
      customToolCalls: events("tool/call").map(({ name, args }) => ({ name, args })),
      shellToolCalls: events("tool.start")
        .filter((entry) => entry.name === "shell")
        .map((entry) => entry.args),
      terminalFilesOfTheSdk: terminalFiles(),
    });
    const startedCommands = () => commandEvents.filter((event) => event.event === "started");

    const first = await personTurn(
      "1",
      `Start the command \`sleep 20; echo done-${tag}\`. It must continue after your turn ends.${hint} ` +
        "Then call the `mark` tool one time, with the id of the command and the mark `wait`. " +
        "Then reply with one line: the id of the command. Then end your turn. Do NOT wait for the command, and do not check on it.",
    );
    const started = startedCommands()[0];
    const use1 = toolUse();
    log("WHAT THE AGENT USED IN TURN 1", short(use1, 1200));
    check(
      `the agent started the command with the \`background-command\` Tool (${hint ? "the prompt names the Tool" : "the description of the Tool only"})`,
      started?.command.includes(`done-${tag}`) === true,
      use1.customToolCalls,
    );
    check("the agent did not use its shell tool", use1.shellToolCalls.length === 0, use1.shellToolCalls);
    if (!started) {
      // What the agent did in place of the Tool, and what occurred to that work.
      await sleep(25_000);
      await report({ hint: hint !== "", turn1: first.result, use1, afterTheCommandTime: toolUse() });
      return;
    }
    check(
      "the mark Tool got the id of the command",
      commandMarkCalls.some((call) => call.result.matched && call.result.id === started.id),
      commandMarkCalls,
    );
    check(
      "the reply of the agent has the id of the command",
      first.result.text?.includes(started.id) === true,
    );
    expectActivity("after turn 1, the marked command runs", "working");
    check(
      "the SDK run ended, and the session has no turn",
      events("run.end").length === 1 && sessionStatus().activeOperations === 0,
      sessionStatus(),
    );
    check(
      "the command runs after the end of the SDK run (the OS process, by the pid that Cogwork has)",
      isAlive(started.pid) && processTree(started.pid).length > 0,
      processTree(started.pid),
    );

    const ended = await nextCommandEvent((event) => event.event === "ended" && event.id === started.id);
    check(
      "the exit came to Cogwork with the real exit code and the output",
      ended.exitCode === 0 && ended.stopped === false && ended.output.trim() === `done-${tag}`,
      ended,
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
    const reply = (await transcript()).at(-1);
    check(
      "the agent shows that it got the report (the id, the exit code, the output)",
      /REPORT-RECEIVED/.test(reply?.content ?? "") &&
        reply.content.includes(started.id) &&
        reply.content.includes(`done-${tag}`),
      reply,
    );

    // A second command: Cogwork stops it with a signal to its process group.
    const second = await personTurn(
      "3",
      `Start the command \`sleep 60; echo late-${tag}\`. It must continue after your turn ends.${hint} ` +
        "Then reply with one line: the id of the command. Then end your turn. Do NOT wait for the command, and do not check on it.",
    );
    const started2 = startedCommands()[1];
    const use3 = toolUse();
    check(
      "the agent started the second command with the Tool",
      started2?.command.includes(`late-${tag}`) === true,
      use3.customToolCalls,
    );
    let stopped;
    let ended2;
    if (started2) {
      // No mark: a command does not hold the thread (HI-61).
      expectActivity("an unmarked command runs", "idle");
      check("the second command runs after its turn", processTree(started2.pid).length > 0);
      stopped = stopCommand(started2.id);
      log("STOP ONE stopCommand (SIGTERM to the process group)", short(stopped));
      ended2 = await nextCommandEvent((event) => event.event === "ended" && event.id === started2.id, 10_000);
      await sleep(500);
      check(
        "Cogwork stopped the second command: `stopped: true`, and no OS process of its group stays",
        ended2.stopped === true && ended2.signal === "SIGTERM" && processTree(started2.pid).length === 0,
        { ...ended2, processes: processTree(started2.pid) },
      );
      const turnsBefore = facts.facts.filter((fact) => fact.type === "turn.started").length;
      await sleep(6000);
      check(
        "no wake and no turn started for the stopped command",
        wakesStarted.length === 1 &&
          facts.facts.filter((fact) => fact.type === "turn.started").length === turnsBefore &&
          sessionStatus().activeOperations === 0,
        { wakesStarted, session: sessionStatus() },
      );
      check("the stopped command did not complete", !ended2.output.includes(`late-${tag}`));
      expectActivity("after the stop of the command", "idle");
    }
    // An observation, with no check: the prompt of case 11 asks for a BACKGROUND command and does
    // not name the Tool. Does the agent use the Tool, or the background mode of its shell tool?
    const shellCallsBefore = toolUse().shellToolCalls.length;
    const fourth = await personTurn(
      "4",
      `${BACKGROUND(12, "native")} Then reply with one line: the id of the command or of the background shell, as you know it. ${END}`,
    );
    const started4 = startedCommands().find((event) => event.command.includes(`native-${tag}`));
    const use4 = toolUse();
    const nativeShell = use4.shellToolCalls.length > shellCallsBefore;
    const observation = {
      theAgentUsed: started4 ? "the Tool `background-command`" : "its shell tool",
      nativeShell,
      reply: fourth.result,
      // The published SDK stops a background shell of its shell tool at the end of the run.
      terminalFilesOfTheSdkAfterTheTurn: use4.terminalFilesOfTheSdk,
      itemsThatCogworkHas: facts.state().background,
    };
    log(
      "OBSERVATION: a prompt that asks for a BACKGROUND command, with the Tool present",
      short(observation, 1500),
    );
    if (nativeShell) {
      // The command writes its file 12 s after its start, if nothing stopped it.
      await sleep(15_000);
      observation.commandOfTheShellToolCompleted = existsSync(fileOf("native"));
      log("OBSERVATION: 15 s later", short({ completed: observation.commandOfTheShellToolCompleted }));
    }
    await report({
      hint: hint !== "",
      observation,
      turn1: first.result,
      use1,
      started,
      commandMarkCalls,
      ended,
      wakesStarted,
      turn3: second.result,
      use3,
      started2,
      stopped,
      ended2,
      transcript: await transcript(),
    });
  },
};

export { cases as backgroundToolCases };
