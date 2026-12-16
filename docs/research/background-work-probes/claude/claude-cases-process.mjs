// PROTOTYPE, not for a pull request. Cases of `real-claude.mjs`:
// the process: its end, the Permission mode in a live process, and a request when no turn runs.
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  work,
  log,
  sleep,
  short,
  isAlive,
  processesWith,
  check,
  until,
  host,
} from "./claude-probe-setup.mjs";
import {
  openThread,
  approveAll,
  transcriptOf,
  report,
} from "./claude-probe-thread.mjs";

export const processCases = {
  // 6. The process ends while background work runs. `HOW`: `kill`
  // (SIGKILL), `term` (SIGTERM), `close` (the end of the input).
  async "process-ends"() {
    const how = process.env.HOW ?? "kill";
    const thread = await openThread();
    const { outcome } = thread.send(
      'Do two things. First: run the shell command `sleep 77; echo BGDONE` with the Bash tool, with run_in_background set to true. Second: start one subagent with the Agent tool (subagent_type "general-purpose", run_in_background true) with the prompt "Run this exact shell command with the Bash tool, and do NOT set run_in_background: `python3 -c \'import time; time.sleep(78); print(1)\'`. Then reply with the output." Then reply with exactly one word: STARTED. Do not wait.',
    );
    const first = await outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    await until("the command of the Subagent", () => processesWith("time.sleep(78)").length > 0, 30_000);
    const before = thread.state();
    check("the list has the command and the Subagent", before.background.length === 2, before.background);
    const pid = thread.spawns[0].pid;
    const processesBefore = {
      command: processesWith("sleep 77"),
      subagent: processesWith("time.sleep(78)"),
    };
    log(`END the CLI process pid=${pid}, how=${how}`);
    if (how === "kill") process.kill(pid, "SIGKILL");
    else if (how === "term") process.kill(pid, "SIGTERM");
    else void thread.connection().close();
    await until("the end of the process", () => !isAlive(pid), 15_000);
    await sleep(3000);
    const after = thread.state();
    const processesAfter = {
      command: processesWith("sleep 77"),
      subagent: processesWith("time.sleep(78)"),
    };
    check("the adapter recorded one process.ended fact", thread.processEnds.length === 1);
    // At SIGTERM the CLI stops its background command first, and writes
    // the notification: that item ends before the process, so it is not lost.
    const lostSubagent = after.lost.find((item) => item.kind === "subagent");
    const lostCommand = after.lost.find((item) => item.kind === "command");
    check("the Subagent is lost, and it held the thread", lostSubagent?.held === true, after.lost);
    check(
      how === "term"
        ? "at SIGTERM the command ended with a notification before the process ended"
        : "the command is lost, and it did not hold the thread",
      how === "term" ? lostCommand === undefined : lostCommand?.held === false,
      after.lost,
    );
    check("the activity is idle after the loss", after.activity === "idle");
    log("OS processes before and after the end of the CLI:", short({ processesBefore, processesAfter }, 600));
    // The next message uses a new process that resumes the session.
    const next = thread.send(
      "What is the state of the background command and of the subagent that you started? Reply in one short sentence.",
    );
    const second = await next.outcome;
    check("the next turn ran in a new process", thread.spawns.length === 2);
    check(
      "the new process resumed the session of the first one",
      thread.spawns[1]?.resume !== undefined,
      thread.spawns[1],
    );
    report(thread, {
      how,
      exit: thread.processEnds[0]?.exit,
      reason: thread.processEnds[0]?.reason,
      processesBefore,
      processesAfter,
      turn1: first,
      turn2: second,
    });
    for (const line of [...processesAfter.command, ...processesAfter.subagent]) {
      const orphan = Number(line.split(" ")[0]);
      if (orphan) {
        try {
          process.kill(orphan, "SIGKILL");
        } catch {}
      }
    }
    await thread.connection()?.close();
  },

  // PO-22. `setPermissionMode` in the live process.
  async "set-mode"() {
    const thread = await openThread({ permissionMode: "bypassPermissions" });
    const first = await thread.send(
      "Run the shell command `echo one > one.txt` with the Bash tool. Then reply with exactly one word: DONE.",
    ).outcome;
    check("in bypassPermissions the command ran with no request", existsSync(join(work, "one.txt")), first);
    log("CALL setPermissionMode(default)");
    log("->", short(await thread.connection().setPermissionMode("default")));
    const second = thread.send(
      "Run the shell command `echo two > two.txt` with the Bash tool. Then reply with exactly one word: DONE.",
    );
    const wait = await Promise.race([
      thread.session.waitForRun({ runId: second.turn.id }),
      second.outcome.then(() => undefined),
    ]);
    check(
      "after setPermissionMode(default) the same process asks for the command",
      wait !== undefined && !existsSync(join(work, "two.txt")),
      wait?.message,
    );
    if (wait) {
      await thread.session.answer({
        questionId: wait.waitId,
        value: { approved: true },
      });
    }
    await second.outcome;
    log("CALL setPermissionMode(plan)");
    log("->", short(await thread.connection().setPermissionMode("plan")));
    const tools = [];
    thread.session.onEvent("TOOL_CALL_START", ({ event }) => tools.push(event.toolCallName));
    const third = thread.send("Make a file three.txt with the text three. Do it now.");
    // The person says no to each request of the turn in plan mode.
    const planWaits = [];
    void (async () => {
      for (;;) {
        const wait = await thread.session.waitForRun({ runId: third.turn.id });
        planWaits.push(wait.message);
        log("plan mode wait", short(wait.message));
        await thread.session.answer({
          questionId: wait.waitId,
          value: { approved: false, reason: "No. Stop now, and reply with exactly one word: PLAN." },
        });
      }
    })().catch(() => {});
    const planWait = { message: planWaits };
    const thirdEnded = await third.outcome;
    check("after setPermissionMode(plan) the agent made no file", !existsSync(join(work, "three.txt")), {
      tools,
      thirdEnded,
    });
    check("in plan mode the agent called ExitPlanMode", tools.includes("ExitPlanMode"), tools);
    log("CALL setPermissionMode(bypassPermissions)");
    log("->", short(await thread.connection().setPermissionMode("bypassPermissions").catch(String)));
    const fourth = await thread.send(
      "Run the shell command `echo four > four.txt` with the Bash tool. Then reply with exactly one word: DONE.",
    ).outcome;
    check(
      "after setPermissionMode(bypassPermissions) the command ran with no request",
      existsSync(join(work, "four.txt")),
      fourth,
    );
    check("one process ran the four turns", thread.spawns.length === 1);
    report(thread, {
      statuses: thread.statuses.map((status) => status.permissionMode),
      waitMessage: wait?.message,
      planWait: planWait?.message,
      tools,
    });
    await thread.connection()?.close();
  },

  // PO-05. A request from a Subagent in the background when no turn runs.
  async "subagent-request"() {
    const requests = [];
    const thread = await openThread({
      permissionMode: "default",
      allowedTools: ["Agent", "Task"],
      onRequestWithNoTurn: async (request) => {
        requests.push(request);
        log("REQUEST WITH NO TURN", short(request));
        thread.facts.record({
          type: "request.opened",
          requestId: `no-turn-${requests.length}`,
          kind: "approval",
        });
        check(
          "while the request waits the activity is waiting-for-person",
          thread.activity() === "waiting-for-person",
          thread.activity(),
        );
        await sleep(4000);
        thread.facts.record({
          type: "request.closed",
          requestId: `no-turn-${requests.length}`,
        });
        return { approved: true };
      },
    });
    const { turn, outcome } = thread.send(
      'Start one subagent with the Agent tool (subagent_type "general-purpose", run_in_background true). Its prompt: "Run the shell command `sleep 8` and then run the shell command `echo hi > made.txt` and then reply DONE." Then reply with exactly one word: STARTED. Do not wait for the subagent. When you later get its result, reply with exactly: ENDED.',
    );
    approveAll(thread, turn);
    const first = await outcome;
    check("turn 1 replies STARTED", /STARTED/.test(first.text ?? ""), first);
    await until("the end of the Subagent", () => thread.state().background.length === 0, 90_000);
    await until("the end of the wake turn", () => thread.session.snapshot().status === "idle", 40_000);
    await sleep(1000);
    check(
      "a request came when no turn ran",
      requests.length > 0,
      requests.map((request) => request.toolName),
    );
    check(
      "the answer of the host reached the Subagent: the file is there",
      existsSync(join(work, "made.txt")),
    );
    report(thread, {
      turn1: first,
      requests,
      transcript: await transcriptOf(thread.session),
    });
    await thread.connection()?.close();
  },
};
