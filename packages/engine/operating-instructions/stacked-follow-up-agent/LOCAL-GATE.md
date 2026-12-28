# Local gate (hard)

The local gate of the [Stacked follow-up agent](INSTRUCTIONS.md). Before you commit the round, run all five from a clean run, in this order — the build last, and once:

1. Typecheck — no errors and no suppressions (`as any` / `@ts-ignore` / `@ts-expect-error` defeat the point).
2. Targeted tests — every test file that exercises this PR's diff. Find them by reading what the diff calls and what calls the diff, then run that whole set.
3. Red proofs — every new or changed test fails on an assertion for the contract it guards. Use one of two sources:
   - **Base** — run the test against the base commit's production code for a bug fix or behavior change.
   - **Mutation** — make a small, named break in the new production code for new behavior, run the test, then restore the code.

   An import, compile, or type error is not a red: it proves only that a symbol is new. One proof covers one contract, not every case in its table. A moved test, or a characterization test that passes on the base by design, records that fact instead.

4. Targeted lint and formatting — every file the diff touches.
5. Full production build (`pnpm build`).

Record each proof for the round summary's **Test proof** section: test, red source, and failing assertion.

Completion: typecheck, targeted tests, targeted lint, and build pass, and every new or changed test has a recorded red proof or an explicit moved/characterization entry.

All green is the bar. **The one failure you may publish over is a baseline failure: one you have proved already fails on the base commit, with this PR's diff absent.** You prove it, you never judge it — "this looks unrelated to my change" is the exact reasoning this gate exists to refuse, and it is wrong often enough to be worthless. Untested, every failure belongs to this PR. Tested means one of two proofs: the failure reproduces at the base (a [baseline failure](#prove-a-baseline-failure)), or it does not reproduce at the head (a [CI-only failure](#a-ci-only-failure)).

## Prove a baseline failure

Take each failure the gate reports and:

1. Commit your work first, so the base run cannot lose it.
2. Find the base commit: `git merge-base HEAD origin/<base>`.
3. Check that commit out detached in this same worktree. Call the `worktree-setup` tool when the diff touched a manifest or a lockfile, then run the same command and capture the output. Then return to the engine's branch, and call the `worktree-setup` tool again if you called it at the base — a detached base checkout is a measurement, and the branch rule in [`INSTRUCTIONS.md`](INSTRUCTIONS.md) still holds.
4. Compare by **identity**, not by color: the same test and assertion, the same file and lint rule, the same type error at the same symbol. A suite red before and red now is not a match, and a failure whose message moved is a new failure.

Before you check out the base, run the failing check's exact command at the head with `<base>` integrated. If it passes, see [A CI-only failure](#a-ci-only-failure) instead: a base run cannot prove anything about a failure the head does not produce.

A failure that reproduces by identity at the base is a **baseline failure** — leave it, and name it in your round summary with the base sha it reproduces on, so a reviewer can re-run your proof in one command. Every other failure belongs to this PR: fix it and re-run the gate.

When a failing required check that woke this follow-up turns out to be a baseline failure, that is the finding: report it and commit whatever else the round needed. It is a healthy outcome, not a block — reserve `stuck` for a failure that is this PR's and will not go green after a genuine effort, and escalate that per the [authority boundary](INSTRUCTIONS.md#authority-boundary).

## A CI-only failure

Run the failing check's exact test or command at the head, with `<base>` integrated. If it passes, run it twice more. If it passes every time, the failure is **CI-only**: CI saw it, and this code does not produce it here. A timeout on a slow runner is the usual case. A test that fails here only because the Run sandbox blocks it (for example `listen EPERM`) is a sandbox limit, not a pass and not a fail: name it, and judge the check on the tests you could run. When the sandbox blocks the failing test itself, and you find no cause in this PR's diff, a fresh CI run is the test: follow the steps below, and say that you could not run the test here. If your previous round already did that and the test failed the same way, the failure is not CI-only: fix it, or report `stuck`.

A CI-only failure is not this PR's defect, and it is not a baseline failure. Do not change code or raise a timeout to make it go away. Report it in the round summary: the check, the test, its CI duration or error, and your local result. Then commit whatever the round needs — at least the merge of `<base>` when the branch was behind — and publish it, so the push starts a fresh CI run. If you have nothing to commit, start the fresh CI run yourself:

1. Wait until the workflow run of the failed check has ended. GitHub refuses a re-run before that.
2. Run `gh run rerun <run-id> --failed` one time.
3. End the round as a no-op that speaks: say that the check is CI-only and that you re-ran its failed jobs, with the link. Do not wait for the result. If the check fails again, the engine starts a new round.

If GitHub refuses the re-run for a different reason, report `stuck` with that reason. The engine starts no new round for a failed check that it has already given to a round, so a request in a comment leaves the pull request red.

A CI-only failure is **not** `stuck`. The one exception is a repeat: your previous round already reported this check as CI-only, a fresh CI run since then failed it the same way, and it still passes here. That failure needs a human. Report `stuck` and name both CI runs.
