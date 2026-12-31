import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const gitModule = "packages/engine/src/git";
const oldFolders = ["packages/engine/src", "apps/cli/src"];

const filesOfTheModule = {
  "git.ts": "[RD-1415]",
  "worktree.ts": "[RD-1416]",
  "worktree-fs.ts": "[RD-1419]",
  "worktree-naming.ts": "[GC-04]",
  "worktree-settings.ts": "[GC-04]",
  "worktree-error.ts": "[GC-04]",
  "worktree-link-key.ts": "[GC-04]",
  "worktree-diagnostics.ts": "[GC-04]",
  "worktree-shared.ts": "[GC-04]",
  "worktree-fixtures.ts": "[GC-04]",
  "branch-lease.ts": "[GC-04]",
  "platform.ts": "[CS-06, RD-131, RD-201]",
  "platform-worktree-fs.ts": "[CS-06, RD-130, RD-202]",
  "platform-subprocess.ts": "[CS-06, RD-129, RD-203]",
  "platform-failure.ts": "[CS-06, RD-127, RD-203]",
  "git-output.ts": "[CS-06, RD-110, RD-203]",
  "platform-fixtures.ts": "[CS-06]",
};

for (const [file, rows] of Object.entries(filesOfTheModule)) {
  test(`${rows} ${file} is in the module git, and not in an old folder`, () => {
    const places = [gitModule, ...oldFolders].filter((folder) =>
      existsSync(path.join(repoRoot, folder, file)),
    );

    assert.deepEqual(places, [gitModule]);
  });
}

test("[CS-06] apps/cli/src has no file of the Git implementation or of the worktree code", () => {
  const files = globSync("{platform,platform-*,git-output,git-operation-record}.ts", {
    cwd: path.join(repoRoot, "apps/cli/src"),
  });

  assert.deepEqual(files, []);
});

const sourceFiles = globSync("{apps,packages}/*/{src,scripts}/**/*.{ts,tsx}", { cwd: repoRoot }).map(
  (file) => ({ file, text: readFileSync(path.join(repoRoot, file), "utf8") }),
);

const definitions = [
  { rows: "[GC-04]", name: "the Git service", pattern: /\bclass Git extends\b/, file: "git.ts" },
  {
    rows: "[GC-04]",
    name: "the Worktree manager",
    pattern: /\bclass WorktreeManager extends\b/,
    file: "worktree.ts",
  },
  {
    rows: "[GC-04]",
    name: "the Branch lease",
    pattern: /\bclass BranchLease extends\b/,
    file: "branch-lease.ts",
  },
];

for (const { rows, name, pattern, file } of definitions) {
  test(`${rows} only ${file} of the module git defines ${name}`, () => {
    const places = sourceFiles.filter(({ text }) => pattern.test(text)).map((source) => source.file);

    assert.deepEqual(places, [`${gitModule}/${file}`]);
  });
}

const layersThatAHostFileTakes = {
  "apps/cli/src/rpc.ts": { rows: "[RD-230, RD-231]", layers: ["gitLayer", "worktreeManagerLayer"] },
  "apps/cli/src/worktree-commands.ts": { rows: "[RD-151]", layers: ["gitLayer", "worktreeManagerLayer"] },
  "apps/cli/scripts/count-worktree-git-invocations.ts": {
    rows: "[RD-2015]",
    layers: ["gitLayer", "worktreeFsLayer"],
  },
};

for (const [file, { rows, layers }] of Object.entries(layersThatAHostFileTakes)) {
  test(`${rows} ${file} takes ${layers.join(" and ")} from the engine`, () => {
    const text = readFileSync(path.join(repoRoot, file), "utf8");

    for (const layer of layers) {
      assert.match(text, new RegExp(`\\b${layer}\\b[^;]*from "@cogwork/engine";`));
    }
  });
}
