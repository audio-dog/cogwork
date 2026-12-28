# Prove a change

[AGENTS.md](AGENTS.md) tells what an instance is and how to write a Scenario.

`pnpm scenarios:prove <file> --base <commit> [--head <commit>]` runs one Scenario on the app of the
base commit and on the app of the head commit (default `HEAD`). Commit the change first: a commit
that is not the clean checkout runs in a temporary worktree. The Scenario and the fake CLIs come
from your checkout on both sides.

| Exit | Meaning                                                            |
| ---- | ------------------------------------------------------------------ |
| 0    | Proven: the Scenario fails on the base and passes on the head.     |
| 1    | Not proven: the result on a side is not that.                      |
| 2    | The app did not start, or the file does not hold exactly one test. |
| 3    | The Scenario stopped before its `expect`. Correct the Scenario.    |

The proof is `packages/scenarios/.prove/proof.md`: the verdict and the pictures of the two sides. Put the
verdict in the Verification section of the pull request.

The CI job `decisions` runs `prove` on each Scenario file that a pull request adds. The base commit
is the base of the pull request. The proofs are in the artifact `scenario-proofs` of the run.
