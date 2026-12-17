// PROTOTYPE, not for a pull request. Case 6 on Cursor: the turn diff (GC-43).
//
// A **checkpoint** is a commit on a hidden ref that Cogwork takes with Git
// before the first turn and at the end of each turn. The **turn diff** is the
// difference of two checkpoints. The case proves that the turn diff holds a
// file that the agent changed with its edit tool AND a different file that
// the agent changed with a shell command.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { checkpoints } from "../git/checkpoint-promise.ts";
import { check, git, log, model, newRunFolders, observe, openSession, short } from "./cursor-probe-setup.mjs";

/** The count of added and deleted lines of each file in a patch text (`git diff --patch`). */
export function countsOfPatch(patch) {
  const counts = {};
  let current;
  for (const line of patch.split("\n")) {
    const header = /^diff --git a\/(.+) b\/(.+)$/.exec(line);
    if (header) {
      current = { additions: 0, deletions: 0 };
      counts[header[2]] = current;
    } else if (!current || line.startsWith("+++") || line.startsWith("---")) continue;
    else if (line.startsWith("+")) current.additions += 1;
    else if (line.startsWith("-")) current.deletions += 1;
  }
  return counts;
}

const byPath = (files) => Object.fromEntries(files.map((file) => [file.path, file]));

export async function caseTurnDiff() {
  const { repository, state } = newRunFolders({
    "README.md": "# Probe\n\nstatus: draft\n",
    "notes.txt": "first note\nsecond note\n",
    "todo.txt": "nothing\n",
  });
  const threadId = "thread-6";
  const ref = (turn) => `refs/cogwork/checkpoints/${threadId}/${turn}`;
  const head = git(repository, "rev-parse", "HEAD").trim();
  log(`case 6: repository ${repository}, state folder ${state}, model ${model}`);

  // --- Checkpoint 0: before the first turn ---
  const c0 = await checkpoints.capture({ repository, ref: ref(0) });
  log("CHECKPOINT 0", JSON.stringify(c0));

  // --- Turn 1: one file with the edit tool, a DIFFERENT file with a shell command ---
  const session = await openSession({ label: "session-1", threadId, repository, state });
  const turn1 = await session.turn(
    "turn 1",
    "Do two steps. Step 1: with your file edit tool (not the shell), change the line `status: draft` in README.md to `status: final`. " +
      "Step 2: with your shell tool, run exactly this command: printf 'x\\ny\\n' >> notes.txt\n" +
      "Do not change a different file. Then reply with the one word DONE.",
  );
  check("turn 1 finished", turn1.status === "finished", { status: turn1.status, error: turn1.error });
  const c1 = await checkpoints.capture({ repository, ref: ref(1) });
  log("CHECKPOINT 1", JSON.stringify(c1));

  // The files, as they are on the disk.
  const readme = readFileSync(join(repository, "README.md"), "utf8");
  const notes = readFileSync(join(repository, "notes.txt"), "utf8");
  check("README.md on the disk has `status: final`", readme === "# Probe\n\nstatus: final\n", readme);
  check(
    "notes.txt on the disk ends with the lines x and y",
    notes === "first note\nsecond note\nx\ny\n",
    notes,
  );

  // --- The turn diff of turn 1 ---
  const diff1 = await checkpoints.diff({ repository, from: ref(0), to: ref(1) });
  log("TURN DIFF 0 -> 1", JSON.stringify(diff1));
  const text1 = await checkpoints.diffText({ repository, from: ref(0), to: ref(1) });
  log(`DIFF TEXT 0 -> 1\n${short(text1, 3000)}`);
  const files1 = byPath(diff1.files);
  const patchCounts = countsOfPatch(text1);
  check(
    "the turn diff has exactly the two files",
    Object.keys(files1).sort().join(",") === "README.md,notes.txt",
    Object.keys(files1),
  );
  check(
    "README.md (the edit tool): 1 addition, 1 deletion",
    files1["README.md"]?.additions === 1 && files1["README.md"]?.deletions === 1,
    files1["README.md"],
  );
  check(
    "notes.txt (the shell command): 2 additions, 0 deletions",
    files1["notes.txt"]?.additions === 2 && files1["notes.txt"]?.deletions === 0,
    files1["notes.txt"],
  );
  check(
    "the line counts of `diff` are equal to the counts of the patch text of `diffText`",
    Object.keys(patchCounts).length === diff1.files.length &&
      diff1.files.every(
        (file) =>
          patchCounts[file.path]?.additions === file.additions &&
          patchCounts[file.path]?.deletions === file.deletions,
      ),
    patchCounts,
  );
  check(
    "`imported` is empty (no pull, merge or rebase in the turn)",
    diff1.imported.length === 0,
    diff1.imported,
  );

  // --- Which tool calls the stream showed ---
  const edits = turn1.tools.filter((tool) => JSON.stringify(tool.args ?? {}).includes("README.md"));
  const shells = turn1.tools.filter((tool) => JSON.stringify(tool.args ?? {}).includes("notes.txt"));
  observe("tool calls of turn 1 in the stream of the session (TOOL_CALL_START)", turn1.streamTools);
  observe(
    "tool calls of turn 1 that name README.md",
    edits.map((tool) => tool.name),
  );
  observe(
    "tool calls of turn 1 that name notes.txt",
    shells.map((tool) => tool.name),
  );
  check(
    "the stream showed a tool call for the edit, and it is not the shell tool",
    edits.some((tool) => tool.name !== "shell"),
    edits.map((tool) => tool.name),
  );
  check(
    "the stream showed a shell tool call for notes.txt",
    shells.some((tool) => tool.name === "shell"),
    shells.map((tool) => tool.name),
  );

  // The capture must not change the Git state of the person.
  check("HEAD did not move", git(repository, "rev-parse", "HEAD").trim() === head);
  check("the index has no staged change", git(repository, "diff", "--cached", "--name-only").trim() === "");
  observe("git status --porcelain after turn 1", git(repository, "status", "--porcelain").trim());

  // --- Turn 2: a turn that changes nothing ---
  const turn2 = await session.turn(
    "turn 2",
    "Reply with the one word READY. Do not use a tool, and do not change a file.",
  );
  check("turn 2 finished", turn2.status === "finished", { status: turn2.status, error: turn2.error });
  const c2 = await checkpoints.capture({ repository, ref: ref(2) });
  log("CHECKPOINT 2", JSON.stringify(c2));
  const diff2 = await checkpoints.diff({ repository, from: ref(1), to: ref(2) });
  const text2 = await checkpoints.diffText({ repository, from: ref(1), to: ref(2) });
  log("TURN DIFF 1 -> 2", JSON.stringify(diff2));
  check("the turn diff of the turn that changed nothing has no file", diff2.files.length === 0, diff2.files);
  check("its diff text is empty", text2 === "", text2);
  check("checkpoint 2 has the tree of checkpoint 1", c2.tree === c1.tree, { c1: c1.tree, c2: c2.tree });
  observe("checkpoint 2 is a new commit (a different id) on the same tree", c2.commit !== c1.commit);
  observe("tool calls of turn 2 in the stream", turn2.streamTools);
  observe(
    "the refs of the thread",
    git(repository, "for-each-ref", "--format=%(refname) %(objectname:short)", "refs/cogwork/")
      .trim()
      .split("\n"),
  );

  await session.close();
  await checkpoints.dispose();
  return {
    repository,
    turnDiff1: diff1,
    turnDiff2: diff2,
    toolCallsTurn1: turn1.tools.map((tool) => tool.name),
    toolCallsTurn2: turn2.tools.map((tool) => tool.name),
    usage: { turn1: turn1.usage, turn2: turn2.usage },
  };
}
