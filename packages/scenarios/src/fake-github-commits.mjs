import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { onRepository } from "./fake-github-repository.mjs";
import { gitEnvironment, gitOf } from "./instance-git.mjs";

const fileStatuses = { A: "added", D: "removed", M: "modified", R: "renamed" };
const compareStatuses = [
  { status: "diverged", holds: (ahead, behind) => ahead > 0 && behind > 0 },
  { status: "ahead", holds: (ahead) => ahead > 0 },
  { status: "behind", holds: (_ahead, behind) => behind > 0 },
];

// GitHub keeps the last commit of a pull request whose branch is gone. Git sorts `refs/gone` before `refs/heads`, so in
// `tips` the tip of a branch that is there comes after its old commit, and wins.
const keepDeletedTips = `#!/bin/sh
while read -r old new ref; do
  case "$new" in
    *[!0]*) ;;
    *) git update-ref "refs/gone/\${ref#refs/heads/}" "$old" ;;
  esac
done
`;

export const authorEnvironment = (by, at) => ({
  GIT_AUTHOR_NAME: by,
  GIT_AUTHOR_EMAIL: `${by}@cogwork.invalid`,
  GIT_AUTHOR_DATE: at,
  GIT_COMMITTER_DATE: at,
});

const compareStatusOf = (ahead, behind) =>
  compareStatuses.find(({ holds }) => holds(ahead, behind))?.status ?? "identical";

const writeText = async (folder, file, text, flag = "w") => {
  const target = path.join(folder, file);
  if (!target.startsWith(`${folder}${path.sep}`))
    throw new Error(`The path \`${file}\` is outside the repository`);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, text, { flag });
};

/**
 * @param {{ home: string, remote: string, worktree: string }} folders `worktree` is a folder that the first commit makes, for the
 *   commits that come from no Project folder.
 */
export const makeCommits = async ({ home, remote, worktree }) => {
  const git = gitOf(home);
  await writeText(remote, "hooks/post-receive", keepDeletedTips);
  await chmod(path.join(remote, "hooks/post-receive"), 0o755);

  const tipOf = (branch) => git(remote, "rev-parse", `refs/heads/${branch}`);
  const hasBranch = async (branch) => (await git(remote, "branch", "--list", branch)) !== "";

  // `failCheck` gives no Promise, and its check is of the commit that is the tip at the call.
  const tips = () => {
    const refs = execFileSync(
      "git",
      ["for-each-ref", "--format=%(refname:lstrip=2) %(objectname)", "refs/gone", "refs/heads"],
      { cwd: remote, env: gitEnvironment(home), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    return new Map(
      refs
        .trim()
        .split("\n")
        .map((line) => line.split(" ")),
    );
  };

  const commit = async ({ branch, parent, files, flag, by, message, at }) => {
    const gitAs = gitOf(home, authorEnvironment(by, at));
    if (!existsSync(worktree))
      await git(remote, "worktree", "add", "--no-checkout", "--detach", worktree, parent);
    // An agent of a live run can push a symbolic link to a file of the person, and a write follows a link.
    await git(worktree, "-c", "core.symlinks=false", "checkout", "--force", "--detach", parent);
    for (const [file, text] of Object.entries(files)) await writeText(worktree, file, text, flag);
    await git(worktree, "add", "--force", "--", ...Object.keys(files));
    await gitAs(worktree, "commit", "--allow-empty", "-m", message);
    // A push refuses to drop a commit that a different push put on the branch in the meantime.
    await git(worktree, "push", remote, `HEAD:refs/heads/${branch}`);
    return { sha: await git(worktree, "rev-parse", "HEAD") };
  };

  const compare = async (range) => {
    const [base, head] = await Promise.all(
      range.split("...").map((end) => git(remote, "rev-parse", "--verify", "--end-of-options", end)),
    );
    const [behind, ahead] = (await git(remote, "rev-list", "--left-right", "--count", `${base}...${head}`))
      .split(/\s+/)
      .map(Number);
    const changed = (await git(remote, "diff", "--numstat", base, head)).split("\n").filter(Boolean);
    const files = await Promise.all(
      changed.map(async (line) => {
        const [additions, deletions, filename] = line.split("\t");
        const letter = (await git(remote, "diff", "--name-status", base, head, "--", filename)).charAt(0);
        return {
          filename,
          status: fileStatuses[letter] ?? "modified",
          additions: Number(additions),
          deletions: Number(deletions),
          changes: Number(additions) + Number(deletions),
          patch: await git(remote, "diff", base, head, "--", filename),
        };
      }),
    );
    return { status: compareStatusOf(ahead, behind), files };
  };

  const routes = [
    {
      method: "GET",
      pattern: onRepository(/\/compare\/(.+)/),
      answer: (_url, _body, range) => compare(range),
    },
    {
      method: "GET",
      pattern: onRepository(/\/git\/ref\/heads\/(.+)/),
      answer: async (_url, _body, branch) => ({ object: { sha: await tipOf(branch) } }),
    },
  ];

  return { tipOf, hasBranch, tips, commit, routes };
};
