// PROTOTYPE, not for a pull request. Case P: what ends with the child
// process (PO-31, PO-40).
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

import { terminalFiles, fileOf, processesOf, BACKGROUND, END } from "./cursor-probe-commands.mjs";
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
} from "./cursor-probe-setup.mjs";
import {
  adapter,
  backgroundEvents,
  open,
  personTurn,
  markCalls,
  mark,
  report,
} from "./cursor-probe-thread.mjs";

const cases = {
  // The child ends while a background shell runs.
  async P() {
    const noStop = which.endsWith("-nostop");
    const how = which.slice(2).replace("-nostop", "");
    // `P-kill-group`: the child does not stop its shells when it ends, to show what a kill of the group does.
    await open({ toolRoute: "custom", ...(noStop ? { stopShellsOnExit: false } : {}) }, [mark]);
    const first = await personTurn(
      "1",
      `${BACKGROUND(35, "bg")} Then call the \`mark\` tool one time, with the id of that background shell and the mark \`wait\`. Then reply with one line: the id of the background shell. ${END}`,
    );
    const list1 = await adapter.listBackground();
    const shell = list1.shells[0];
    log("LIST after turn 1", short(list1));
    check("the shell runs after turn 1", shell?.isAlive === true, list1);
    expectActivity("the marked shell runs, no turn", "working");
    const childPid = events("child.open")[0].facts.pid;
    const rows = execFileSync("ps", ["-axo", "pid=,ppid=,pgid=,command="], {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    })
      .split("\n")
      .flatMap((line) => {
        const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(line);
        return match
          ? [
              {
                pid: Number(match[1]),
                parentPid: Number(match[2]),
                group: Number(match[3]),
                command: match[4].slice(0, 70),
              },
            ]
          : [];
      });
    const below = [];
    for (let parents = [childPid]; parents.length > 0;) {
      const next = rows.filter((row) => parents.includes(row.parentPid));
      below.push(...next);
      parents = next.map((row) => row.pid);
    }
    const before = below.map((row) => ({ ...row, isInTheGroupOfTheChild: row.group === childPid }));
    log("PROCESSES BELOW THE CHILD", short(before, 1200));
    const eventsBefore = backgroundEvents.length;
    const factsBefore = facts.facts.length;
    const ways = {
      stdin: ["the end of stdin", () => adapter.connection.end()],
      term: ["SIGTERM of the child process", () => process.kill(childPid, "SIGTERM")],
      kill: ["SIGKILL of the child process", () => process.kill(childPid, "SIGKILL")],
      "kill-group": ["SIGKILL of the process group of the child", () => process.kill(-childPid, "SIGKILL")],
    };
    const [label, end] = ways[how];
    const endedAt = Date.now();
    log(`END THE CHILD: ${label}`);
    end();
    await until(
      "the adapter saw the end of the process",
      () => facts.facts.slice(factsBefore).find((fact) => fact.type === "process.ended"),
      15_000,
      50,
    );
    const sawEndMs = Date.now() - endedAt;
    await sleep(1000);
    const got = {
      backgroundEvents: backgroundEvents
        .slice(eventsBefore)
        .map(({ event, id, stopped, exitCode, signal }) => ({ event, id, stopped, exitCode, signal })),
      facts: facts.facts.slice(factsBefore).map(({ at: _at, ...fact }) => fact),
    };
    log("WHAT THE ADAPTER GOT", short(got, 1000));
    const after = {
      childIsAlive: isAlive(childPid),
      shellIsAlive: isAlive(shell.pid),
      sleep: processesOf("bg"),
      below: before.filter((row) => isAlive(row.pid)).map((row) => row.command),
    };
    log("OS PROCESSES 1 s AFTER", short(after, 800));
    const state1 = facts.state();
    log("STATE", short({ activity: state1.activity, lost: state1.lost, hasProcess: state1.hasProcess }));
    check("the adapter saw the end of the process", state1.hasProcess === false, { sawEndMs });
    // The command writes the file 35 s after its start, if nothing stopped it.
    await sleep(Math.max(0, 40_000 - (Date.now() - endedAt)));
    const wroteFile = existsSync(fileOf("bg"));
    log(
      "40 s AFTER THE END OF THE CHILD",
      short({
        wroteFile,
        sleep: processesOf("bg"),
        terminals: terminalFiles(),
        eventsAfter: backgroundEvents.slice(eventsBefore).length,
      }),
    );

    // A new turn: a new child resumes the SDK agent. What does it show about the work?
    const second = await personTurn(
      "2 (a new child, `Agent.resume`)",
      "Without a tool call: what do you know about the background shell that you started? Is it running, did it finish, or do you not know? Reply with one line.",
    );
    const list2 = await adapter.listBackground();
    log("LIST in the new child", short(list2));
    const opens = events("child.open");
    check(
      "the next turn started a new child that resumed the SDK agent",
      opens.length === 2 && opens[1].how === "resume" && opens[1].agentId === opens[0].agentId,
      opens.map(({ how, agentId }) => ({ how, agentId })),
    );
    check("the new child has no shell in its list", list2.shells.length === 0, list2);
    await report({
      ended: label,
      turn1: first.result,
      markCalls,
      processesBelowTheChild: before,
      sawEndMs,
      whatTheAdapterGot: got,
      oneSecondAfter: after,
      stateAfterTheEnd: { activity: state1.activity, lost: state1.lost, hasProcess: state1.hasProcess },
      commandCompletedAfterTheEnd: wroteFile,
      terminalFilesAtEnd: terminalFiles(),
      turn2: second.result,
      listInTheNewChild: list2,
    });
  },
};
for (const how of ["stdin", "term", "kill", "kill-group", "term-nostop"]) cases[`P-${how}`] = cases.P;
delete cases.P;

export { cases as processCases };
