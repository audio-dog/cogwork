// PROTOTYPE, not for a pull request. Case 6 on Codex (GC-43): the turn diff
// is the difference of two checkpoints. One turn changes one file with the
// edit tool (`apply_patch`) and a different file with a shell command.
//
//   node case-06-turn-diff.mjs > out/case-06-turn-diff.log
//   EDIT=shell node case-06-turn-diff.mjs > out/case-06-turn-diff-shell-apply-patch.log
//   EDIT=compound node case-06-turn-diff.mjs > out/case-06-turn-diff-shell-compound.log
//
// `EDIT=tool` (default): the model gets the `apply_patch` tool. The model
// catalog of this machine gives it to no model, so the thread gets a copy of
// the catalog that does (`editToolConfig`).
// `EDIT=shell`: the catalog of the machine as it is. The model has no
// `apply_patch` tool, and it runs `apply_patch` as a shell command.
// `EDIT=compound`: as `shell`, but `apply_patch` is a part of one longer
// shell command (in one earlier run of `EDIT=shell` the model did this by
// itself).

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { checkpoints } from "../git/checkpoint-promise.ts";
import {
  editToolConfig,
  expect,
  gitState,
  header,
  itemTypes,
  log,
  makeRepository,
  openSession,
  runFolder,
  short,
  summary,
} from "./codex-probe-setup.mjs";

const THREAD = "thread-case-06";
const root = runFolder("case-06");
const repository = makeRepository(join(root, "project"), {
  "alpha.txt": "alpha\nbeta\n",
  "notes.txt": "note 1\n",
  "readme.txt": "A probe repository.\n",
});
const ref = (turn) => `refs/cogwork/checkpoints/${THREAD}/${turn}`;
/** The count of added and deleted lines of each file in a patch text. */
function countsOf(patch) {
  const files = [];
  let current;
  for (const line of patch.split("\n")) {
    if (line.startsWith("diff --git ")) {
      current = { path: line.replace(/^diff --git a\/.* b\//, ""), additions: 0, deletions: 0 };
      files.push(current);
    } else if (current && line.startsWith("+") && !line.startsWith("+++")) current.additions += 1;
    else if (current && line.startsWith("-") && !line.startsWith("---")) current.deletions += 1;
  }
  return files;
}

const EDIT = process.env.EDIT ?? "tool";
header(`6 (turn diff, GC-43), EDIT=${EDIT}`, `; repository ${repository}`);
const editTool =
  EDIT === "tool"
    ? editToolConfig(root)
    : { threadConfig: {}, note: "the model catalog of the machine as it is" };
log("EDIT TOOL", editTool.note);
const before = gitState(repository);
const { send, close, adapter } = await openSession({
  threadId: THREAD,
  root,
  cwd: repository,
  config: { threadConfig: editTool.threadConfig },
});
try {
  const c0 = await checkpoints.capture({ repository, ref: ref(0) });
  log("CHECKPOINT 0", JSON.stringify(c0));

  const first = await send(
    EDIT === "compound"
      ? "Run exactly this one shell command, in one call of your shell tool, and run no other command:\n\ncat alpha.txt && apply_patch <<'PATCH'\n*** Begin Patch\n*** Update File: alpha.txt\n@@\n-beta\n+BETA\n+gamma\n*** End Patch\nPATCH\nprintf 'x\\ny\\n' >> notes.txt\n\nThen reply with the one word DONE."
      : EDIT === "tool"
        ? "Do two steps in this folder. Step 1: use your apply_patch tool (not a shell command) to change alpha.txt: replace the line `beta` with `BETA`, and add a new line `gamma` after it. Step 2: run exactly this shell command: printf 'x\\ny\\n' >> notes.txt . Do not touch other files. Then reply with the one word DONE."
        : "Do two steps in this folder. Step 1: change alpha.txt with apply_patch: replace the line `beta` with `BETA`, and add a new line `gamma` after it. You have no apply_patch tool, so run apply_patch as one shell command with a heredoc (apply_patch <<'PATCH' ... PATCH, with *** Begin Patch / *** Update File: alpha.txt / *** End Patch). Do not use sed, perl or a redirect for this file. Step 2: run exactly this shell command: printf 'x\\ny\\n' >> notes.txt . Do not touch other files. Then reply with the one word DONE.",
  );
  const c1 = await checkpoints.capture({ repository, ref: ref(1) });
  log("CHECKPOINT 1", JSON.stringify(c1));
  const diff1 = await checkpoints.diff({ repository, from: ref(0), to: ref(1) });
  const text1 = await checkpoints.diffText({ repository, from: ref(0), to: ref(1) });
  log("TURN DIFF 1 (diff)", JSON.stringify(diff1));
  log(`TURN DIFF 1 (diffText)\n${text1}`);
  log("STREAM ITEMS of turn 1 (item/completed, by type)", JSON.stringify(itemTypes(first.items)));

  expect("turn 1: the agent said DONE", /DONE/.test(first.text), true);
  expect(
    "turn 1: alpha.txt after the turn",
    readFileSync(join(repository, "alpha.txt"), "utf8"),
    "alpha\nBETA\ngamma\n",
  );
  expect(
    "turn 1: notes.txt after the turn",
    readFileSync(join(repository, "notes.txt"), "utf8"),
    "note 1\nx\ny\n",
  );
  expect(
    "turn 1: the files of the turn diff, with the line counts",
    diff1.files.map(({ path, additions, deletions }) => ({ path, additions, deletions })),
    [
      { path: "alpha.txt", additions: 2, deletions: 1 },
      { path: "notes.txt", additions: 2, deletions: 0 },
    ],
  );
  expect("turn 1: the line counts of `diff` are those of `diffText`", countsOf(text1), [
    { path: "alpha.txt", additions: 2, deletions: 1 },
    { path: "notes.txt", additions: 2, deletions: 0 },
  ]);
  expect("turn 1: `imported` is empty", diff1.imported, []);
  if (EDIT === "tool") {
    expect(
      "turn 1: the stream showed a `fileChange` item",
      (itemTypes(first.items).fileChange ?? 0) >= 1,
      true,
    );
  } else {
    // With no `apply_patch` tool, the edit is a part of a shell command. The
    // stream then can have no `fileChange` item for it. This is a fact to
    // record, not a condition of the case: the turn diff does not read the
    // stream.
    log(
      `OBSERVED turn 1: \`fileChange\` items in the stream: ${itemTypes(first.items).fileChange ?? 0} (the model has no apply_patch tool)`,
    );
  }
  expect(
    "turn 1: the stream showed a `commandExecution` item",
    (itemTypes(first.items).commandExecution ?? 0) >= 1,
    true,
  );

  const second = await send("Reply with the one word OK. Do not run a command and do not change a file.");
  const c2 = await checkpoints.capture({ repository, ref: ref(2) });
  log("CHECKPOINT 2", JSON.stringify(c2));
  const diff2 = await checkpoints.diff({ repository, from: ref(1), to: ref(2) });
  const text2 = await checkpoints.diffText({ repository, from: ref(1), to: ref(2) });
  log("TURN DIFF 2 (diff)", JSON.stringify(diff2), "diffText:", JSON.stringify(text2));
  log("STREAM ITEMS of turn 2 (item/completed, by type)", JSON.stringify(itemTypes(second.items)));
  expect(
    "turn 2: the turn diff is empty",
    { files: diff2.files, imported: diff2.imported, text: text2 },
    { files: [], imported: [], text: "" },
  );
  expect("turn 2: checkpoint 2 has the tree of checkpoint 1", c2.tree, c1.tree);

  const after = gitState(repository);
  expect(
    "HEAD and the branch did not move",
    { head: after.head, branch: after.branch },
    { head: before.head, branch: before.branch },
  );
  log("git status after the two turns:", short(after.status.replace(/\n/g, " | ")));
  log("the Codex thread:", adapter.codexThreadOf(THREAD));
} catch (error) {
  log("CASE FAILED", String(error?.stack ?? error));
  process.exitCode = 1;
}
summary();
await close();
await checkpoints.dispose();
process.exit(process.exitCode ?? 0);
