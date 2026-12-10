# Local gate (hard)

The local gate of the [Stacked implement agent](INSTRUCTIONS.md). The gate runs in three stages, in order: checks, one review round, then one build.

In this gate, `<base>` is the base that you chose from `stack-state` as [`stack-rules/STACK-RULES.md`](stack-rules/STACK-RULES.md#choose-the-base) tells. Choose it before the checks, and run `git fetch origin <base>`.

## Checks

Before review, run all four from a clean run:

1. Typecheck — no errors and no suppressions (`as any` / `@ts-ignore` / `@ts-expect-error` defeat the point of a clean typecheck).
2. Targeted tests — every test file that exercises your diff. Find them by reading what the diff calls and what calls the diff, then run that whole set.
3. Red proofs — every new or changed test fails on an assertion for the contract it guards. Use one of two sources:
   - **Base** — run the test against the base commit's production code for a bug fix or behavior change.
   - **Mutation** — make a small, named break in the new production code for new behavior, run the test, then restore the code.

   An import, compile, or type error is not a red: it proves only that a symbol is new. One proof covers one contract, not every case in its table. A moved test, or a characterization test that passes on the base by design, records that fact instead.

4. Targeted lint and formatting — every file the diff touches.

Record each proof in the pull request draft's **Test proof** section: test, red source, and failing assertion.

Completion: typecheck, targeted tests, and targeted lint pass, and every new or changed test has a recorded red proof or an explicit moved/characterization entry.

Commit the checked implementation with `/git-master` before review, but do not push. The merge-base-to-HEAD diff is then the exact review scope.

## Review — one round, then stop

Dispatch three reviews **in parallel**, each with a clean context: the diff and nothing from this conversation. All report; none edits code.

Capture the diff before you dispatch: run `git diff $(git merge-base HEAD origin/<base>)..HEAD` and paste its full output into every reviewer prompt as the review scope. A reviewer subagent can be unable to run shell commands. If it rebuilds the diff from the files, it reviews code that was there before your change.

Give every reviewer the proposal's Review requirements as mandatory focus. They can strengthen a review; they never remove one of these three reviewers, and the security review always runs.

- **`/code-review`** — invoke it intact. Fixed point: the merge-base with `origin/<base>`. Spec source: this work item, including its body, thread, and the triage proposal's requirements digest. Add `~/.agents/rules/*` to the repo's documented standards sources. It owns standards, the smell baseline, and spec fidelity, and numbers every finding (`S1`, `SP1`, …).
- **minimalist** — review over-engineering and needless code. Give it `test-value/TEST-VALUE.md`, next to these Operating Instructions, and the work item so it judges added tests and scope creep against the real requirement.
- **security-auditor** — review every diff.

Reviewers cite the specific hunk and the specific rule, risk, smell, or spec line. They do not go for perfection. There is no second round.

**One fix round.** Fix every blocking finding. A React composition violation is a blocking finding. A finding against an acceptance criterion — a spec-fidelity gap — is blocking too. Fix nits at your judgment. Sort every other finding as [discovered work](INSTRUCTIONS.md#discovered-work), also a finding about code your diff did not touch: fix it, or record it in the draft's Decisions section as _won't-fix_ with the reason and the source it follows from, or as _remaining-work_ when it passes the bar. Key each record to the finding's id when `/code-review` supplied one. Then re-run the checks above on what the fixes touched. Findings a reviewer would raise against the fixes wait for human review.

Completion: every finding from `/code-review`, minimalist, and security-auditor is fixed in the diff, or is won't-fix or remaining-work in the PR-body draft's Decisions section, and the checks are green on the fixed diff.

## Build, once

Run the full production build (`pnpm build`).

Green checks plus a green build is the bar. **The one failure compatible with publishing is a baseline failure: one you have proved already fails on the base commit, with your diff absent.** You prove it, you never judge it. Saying "this looks unrelated to my change" is the exact reasoning this gate exists to refuse, and it is wrong often enough to be worthless. Untested, every failure is yours.

## Prove a baseline failure

Take each failure the gate reports and:

1. Commit your work first, so the base run cannot lose it.
2. Find the base commit: `git merge-base HEAD origin/<base>`.
3. Check that commit out detached in this same worktree. Call the `worktree-setup` tool when your diff touched a manifest or a lockfile, then run the same command and capture the output. Then return to the engine's branch, and call the `worktree-setup` tool again if you called it at the base — a detached base checkout is a measurement, and the branch rule in [`INSTRUCTIONS.md`](INSTRUCTIONS.md) still holds.
4. Compare by **identity**, not by color: the same test and assertion, the same file and lint rule, the same type error at the same symbol. A suite red before and red now is not a match, and a failure whose message moved is a new failure.

A failure that reproduces by identity at the base is a **baseline failure**: it does not block the pull request, and it is [discovered work](INSTRUCTIONS.md#discovered-work) to sort. Every other failure is yours: fix it and re-run the failed check or build. Do not run another review round. A baseline failure the brief asked you to fix is yours too, whatever the base does.

Prepare the pull request once the gate is green or every failure left is a proved baseline failure. Record each one in the body (see [step 4](INSTRUCTIONS.md#4-commit-and-publish-the-pr)): the command, the failure identity, and the base sha it reproduces on, so a reviewer can re-run your proof in one command. If a failure that is yours will not go green after a genuine effort, escalate per the [authority boundary](INSTRUCTIONS.md#authority-boundary).
