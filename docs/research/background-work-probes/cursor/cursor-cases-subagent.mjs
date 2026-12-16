// PROTOTYPE, not for a pull request. Case 11b: a Subagent.
import { existsSync } from "node:fs";

import { fileOf, belowChild, commandOf } from "./cursor-probe-commands.mjs";
import { t0, log, sleep, short, probe, events, facts, check, expectActivity } from "./cursor-probe-setup.mjs";
import { session, open, endOf, transcript, report } from "./cursor-probe-thread.mjs";

const cases = {
  // A Subagent, and a steer while it runs.
  async "11b"() {
    let subagentTool;
    const subagentRuns = new Promise((done) => {
      subagentTool = done;
    });
    await open({ onSubagentTool: (update) => update.type === "tool-call-started" && subagentTool(update) });
    const turn = session.send(
      `Start ONE subagent with the Task tool, in the BACKGROUND if you can (do not wait for it). Its prompt: "Run the shell command \`${commandOf(25, "sub")}\`, wait for it to finish, then reply with the one word SUBDONE." ` +
        "After you start it, reply with one line: the id of the subagent as you know it. Then end your turn. Do NOT wait for the subagent.",
    );
    const ended = endOf(turn);
    await Promise.race([
      subagentRuns,
      ended.then((value) => {
        throw new Error(`The turn ended before the Subagent ran a tool: ${JSON.stringify(value)}`);
      }),
    ]);
    expectActivity("the turn runs, the Subagent runs", "working");
    const item = facts.state().background.find((entry) => entry.kind === "subagent");
    check(
      "the Subagent is an item that holds the thread with no mark",
      item?.holds === true && item.mark === "none",
      item,
    );
    await sleep(3000);
    log("SEND steer");
    const steer = session.send(
      "New instruction: do NOT wait for the subagent. Leave it in the background. Reply now with exactly one word, PARENTDONE, and end your turn.",
      {
        mode: "steer",
        inputId: "in-steer",
      },
    );
    log("STEER RECEIPT", short(await steer.receipt));
    const result = await ended;
    log("TURN ENDED", short(result));
    const atTurnEnd = {
      subagentShell: belowChild("sleep 25"),
      wroteFile: existsSync(fileOf("sub")),
      state: facts.state().background,
    };
    log("AT THE END OF THE TURN", short(atTurnEnd));
    const completed = events("subagent.tool-call-completed");
    // The command of the Subagent writes the file 25 s after its start, if nothing stopped it.
    await sleep(30_000);
    const after = {
      subagentShell: belowChild("sleep 25"),
      wroteFile: existsSync(fileOf("sub")),
      state: facts.state(),
    };
    log("30 s AFTER THE TURN", short(after));
    await report({
      turn: result,
      taskToolCallCompleted: completed.map(({ at, ...rest }) => ({
        atSeconds: ((at - t0) / 1000).toFixed(1),
        ...rest,
      })),
      atTurnEnd,
      after,
      subagentEvents: probe()
        .filter((entry) => entry.event.startsWith("subagent.") || entry.event === "user-message-appended")
        .map(({ at, event, name, args, text }) => ({
          atSeconds: ((at - t0) / 1000).toFixed(1),
          event,
          name,
          args,
          text,
        })),
      transcript: await transcript(),
    });
  },
};

export { cases as subagentCases };
