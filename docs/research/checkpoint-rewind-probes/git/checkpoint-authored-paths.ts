import * as Effect from "effect/Effect";

import type { GitRunner } from "./checkpoint-git.ts";

// A reflog subject that only moves a ref to a commit that exists. A different subject made a
// commit in this Repository. The pattern is the one of t3code (`vcs/GitVcsDriver.ts`).
const refMoveSubject =
  /^(?:$|(?:checkout|reset|branch|clone|fetch)\b|[^:]*\((?:start|finish|abort|reset)\): |(?:merge|pull|rebase|cherry-pick)\b[^()]*: fast-forward$)/i;

const nonEmpty = (stdout: string, separator: string) =>
  stdout.split(separator).filter((entry) => entry !== "");

/**
 * The paths that the work between two checkpoints changed. A checkpoint has `HEAD` as its first
 * parent. When `HEAD` is the same at the two checkpoints, each path of the diff is from the work,
 * and the result is `null`. When `HEAD` moved, a path is from the work if it is in one of these:
 * the files that were not committed at the first or the second checkpoint, a commit that left
 * `HEAD`, or a commit that this Repository made after the first checkpoint (the reflog of `HEAD`
 * says so). A commit that a pull or a fast-forward merge brought is in none of them.
 *
 * This is a small form of `listAuthoredPaths` of t3code. t3code reads the reflogs of the remote
 * refs to find the commits that a fetch brought, and it keeps a commit of unknown origin.
 */
export const authoredPaths = Effect.fnUntraced(function* (
  git: GitRunner,
  input: { readonly from: string; readonly to: string },
) {
  const firstParent = (ref: string) =>
    git({ args: ["rev-parse", "--verify", "--quiet", `${ref}^1`], successfulExitCodes: [0, 1] }).pipe(
      Effect.map((result) => result.stdout.trim()),
    );
  const names = (args: ReadonlyArray<string>) =>
    git({ args: [...args, "--name-only", "-z", "--no-renames", "--no-ext-diff"] }).pipe(
      Effect.map((result) => nonEmpty(result.stdout, "\0")),
    );

  const startHead = yield* firstParent(input.from);
  const endHead = yield* firstParent(input.to);
  if (startHead === "" || endHead === "" || startHead === endHead) return null;

  // A commit that is older than the first checkpoint was not made in this turn. A merge of a
  // local branch brings such commits.
  const capturedAt = (yield* git({
    args: ["log", "--no-walk", "--format=%ct", `${input.from}^{commit}`],
  })).stdout.trim();
  const arrived = nonEmpty(
    (yield* git({ args: ["rev-list", `--max-age=${capturedAt}`, `${startHead}..${endHead}`] })).stdout,
    "\n",
  );
  const reflog = nonEmpty(
    (yield* git({ args: ["log", "--walk-reflogs", "--format=%H %gs", "HEAD"] })).stdout,
    "\n",
  );
  const madeHere = new Set(
    reflog
      .map((line) => ({
        commit: line.slice(0, line.indexOf(" ")),
        subject: line.slice(line.indexOf(" ") + 1),
      }))
      .filter((entry) => !refMoveSubject.test(entry.subject))
      .map((entry) => entry.commit),
  );
  const ownCommits = arrived.filter((commit) => madeHere.has(commit));
  const ownCommitPaths =
    ownCommits.length === 0
      ? []
      : yield* names(["log", "--no-walk=unsorted", "--format=", "--diff-merges=remerge", ...ownCommits]);

  const pathLists = yield* Effect.all(
    [
      names(["diff", startHead, `${input.from}^{commit}`]),
      names(["diff", endHead, `${input.to}^{commit}`]),
      names(["log", "--format=", "--diff-merges=remerge", `${endHead}..${startHead}`]),
    ],
    { concurrency: "unbounded" },
  );
  return new Set([...pathLists.flat(), ...ownCommitPaths]);
});
