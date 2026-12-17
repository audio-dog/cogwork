// PROTOTYPE, not for a pull request. Case 6 of #1741 on Claude Code: the
// turn diff (GC-43). Cogwork takes a checkpoint before the first turn and at
// the end of each turn. The turn diff is the difference of two checkpoints.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { checkpoints } from "../git/checkpoint-promise.ts";
import { check, git, log, makeRepository, short } from "./claude-probe-setup.mjs";
import { openThread } from "./claude-probe-thread.mjs";

const countsOf = (files) =>
  Object.fromEntries(files.map((file) => [file.path, `+${file.additions} -${file.deletions}`]));

export const turnDiffCases = {
  async "turn-diff"() {
    const repository = makeRepository("project", {
      "app.txt": "alpha\nbeta\ngamma\n",
      "notes.txt": "first note\n",
      "README.md": "# Probe\n",
    });
    const headBefore = git(repository, "rev-parse", "HEAD");
    const thread = await openThread({ cwd: repository });
    const ref = (turn) => `refs/cogwork/checkpoints/${thread.threadId}/${turn}`;
    const capture = async (turn) => {
      const startedAt = Date.now();
      const checkpoint = await checkpoints.capture({ repository, ref: ref(turn) });
      log(
        `CHECKPOINT ${turn} ${ref(turn)} commit=${checkpoint.commit.slice(0, 10)} tree=${checkpoint.tree.slice(0, 10)} (${Date.now() - startedAt} ms)`,
      );
      return checkpoint;
    };

    await capture(0);
    // Turn 1: one file with the edit tool, two files with a shell command.
    const first = await thread.send(
      "Do these three steps in this sequence. Step 1: use the Edit tool to change the line `beta` in the file app.txt to `BETA-EDITED`. Step 2: use the Bash tool to run exactly this command: printf 'x\\ny\\n' >> notes.txt   Step 3: use the Bash tool to run exactly this command: printf 'made by shell\\n' > created.txt   Do not change a different file. Then reply with exactly one word: DONE.",
    );
    await capture(1);

    log("TOOL CALLS of turn 1 in the stream of the session:");
    for (const call of first.toolCalls) log(`  ${call.name} ${short(call.input, 200)}`);
    const names = first.toolCalls.map((call) => call.name);
    check("turn 1 replies DONE", /DONE/.test(first.text ?? ""), first.text);
    check(
      "the stream showed the Edit tool call (or Write)",
      names.includes("Edit") || names.includes("Write"),
      names,
    );
    check(
      "the stream showed the Bash tool calls",
      names.filter((name) => name === "Bash").length >= 1,
      names,
    );

    // What the agent did, read from the files.
    check(
      "app.txt has the edit",
      readFileSync(join(repository, "app.txt"), "utf8") === "alpha\nBETA-EDITED\ngamma\n",
    );
    check(
      "notes.txt has the two lines of the shell",
      readFileSync(join(repository, "notes.txt"), "utf8") === "first note\nx\ny\n",
    );
    check("created.txt is a new file of the shell", existsSync(join(repository, "created.txt")));

    const diff = await checkpoints.diff({ repository, from: ref(0), to: ref(1) });
    log("TURN DIFF 0 -> 1", JSON.stringify(diff));
    const counts = countsOf(diff.files);
    check("the turn diff has 3 files", diff.files.length === 3, counts);
    check("app.txt (edit tool): +1 -1", counts["app.txt"] === "+1 -1", counts["app.txt"]);
    check("notes.txt (shell command): +2 -0", counts["notes.txt"] === "+2 -0", counts["notes.txt"]);
    check(
      "created.txt (shell command, not tracked): +1 -0",
      counts["created.txt"] === "+1 -0",
      counts["created.txt"],
    );
    check("no file is `imported`", diff.imported.length === 0, diff.imported);
    const text = await checkpoints.diffText({ repository, from: ref(0), to: ref(1) });
    log(`DIFF TEXT 0 -> 1 (on demand):\n${text}`);
    check("the diff text has the edit", text.includes("-beta") && text.includes("+BETA-EDITED"));
    check(
      "the diff text has the lines of the shell",
      text.includes("+x") && text.includes("+y") && text.includes("+made by shell"),
    );
    const one = await checkpoints.diffText({ repository, from: ref(0), to: ref(1), paths: ["notes.txt"] });
    check(
      "the diff text of one path has only that file",
      one.includes("notes.txt") && !one.includes("app.txt"),
    );

    // The capture changed nothing that the person sees.
    check("HEAD did not move", git(repository, "rev-parse", "HEAD") === headBefore);
    const status = git(repository, "status", "--porcelain");
    log(`git status --porcelain after the two captures:\n${status}`);
    check(
      "the index has no staged change, and created.txt is not tracked",
      status.split("\n").every((line) => line.startsWith(" M") || line.startsWith("??")),
      status,
    );

    // Turn 2 changes nothing.
    const second = await thread.send("Reply with exactly one word: OK. Do not use a tool.");
    const two = await capture(2);
    const empty = await checkpoints.diff({ repository, from: ref(1), to: ref(2) });
    log("TURN DIFF 1 -> 2", JSON.stringify(empty));
    check(
      "turn 2 replies OK with no tool call",
      /OK/.test(second.text ?? "") && second.toolCalls.length === 0,
      second,
    );
    check(
      "the turn diff of a turn that changes nothing is empty",
      empty.files.length === 0 && empty.imported.length === 0,
    );
    const oneCheckpoint = git(repository, "rev-parse", `${ref(1)}^{tree}`);
    check("checkpoint 1 and checkpoint 2 have the same tree", oneCheckpoint === two.tree);
    check("one process ran the two turns", thread.spawns.length === 1, thread.spawns.length);

    log(
      "REPORT",
      JSON.stringify({ repository, turn1Tools: names, turnDiff: counts, emptyTurnDiff: empty }, null, 1),
    );
    await thread.close();
    await checkpoints.dispose();
  },
};
