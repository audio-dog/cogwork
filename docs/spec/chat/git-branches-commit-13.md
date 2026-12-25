# Git branches commit: the next sections of the area (part 13)

This file continues [git-branches-commit.md](git-branches-commit.md). It holds the next sections of that
file.

## Create a branch, or check out a pull request

The branch picker is also the place to make a branch and to get the branch of a pull request. The picker
has no UI prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features GI-17 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-17** (feature, In, chat only, proof: scenario) Create a branch or check out a pull request in the picker (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: A new name creates a branch and switches to it. A pull request reference shows "Checkout PR". The menu copies the branch name.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/BranchToolbarBranchSelector.tsx`
    - `.repos/t3code/apps/web/src/components/BranchToolbar.logic.ts`
    - `.repos/t3code/apps/web/src/components/BranchPicker.tsx`
    - `.repos/t3code/apps/web/src/components/PullRequestThreadDialog.tsx`
    - `.repos/t3code/apps/web/src/components/chat/usePullRequestDraftThread.ts`
    - `.repos/t3code/packages/client-runtime/src/pullRequestLinkInput.ts`
    - `.repos/t3code/packages/shared/src/git.ts`
    - `.repos/t3code/apps/server/src/git/GitManager.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
  - Acceptance lines
    - In [git-branches-commit-10.md](git-branches-commit-10.md): GI-17.1, GI-17.2, GI-17.3, GI-17.4, GI-17.5, GI-17.6, GI-17.7, GI-17.8, GI-17.9, GI-17.10, GI-17.11, GI-17.12
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GI-17.13, GI-17.14, GI-17.15, GI-17.16, GI-17.17, GI-17.18, GI-17.19, GI-17.20, GI-17.21, GI-17.22, GI-17.23
  - Rows that bear on it
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GC-60, AS-4801, AS-4603
    - In [diffs-files-3.md](diffs-files-3.md): GC-A1
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-18
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-02, AS-5004
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): MA-905, AS-4605
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The commit dialog

A person decides which files a commit has, and what its message says. The dialog has no UI prototype, so
its lines come from the UI of t3code (CD-04).

<!-- decisions:features GI-18 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **GI-18** (feature, In, chat only, proof: scenario) Commit dialog (N) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-surfaces.md)
  - In t3code: The person selects the files, writes a message or leaves it empty for a generated one, then selects Commit or "Commit on new branch".
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/GitActionsControl.tsx`
    - `.repos/t3code/apps/web/src/components/GitActionsControl.logic.ts`
    - `.repos/t3code/packages/client-runtime/src/state/gitActions.ts`
    - `.repos/t3code/packages/contracts/src/git.ts`
    - `.repos/t3code/apps/server/src/git/GitManager.ts`
    - `.repos/t3code/apps/server/src/vcs/GitVcsDriverCore.ts`
  - Acceptance lines
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GI-18.1, GI-18.2, GI-18.3, GI-18.4, GI-18.5, GI-18.6, GI-18.7, GI-18.8, GI-18.9, GI-18.10, GI-18.11, GI-18.12, GI-18.13, GI-18.14, GI-18.15, GI-18.16, GI-18.17, GI-18.18, GI-18.19
    - In [git-branches-commit-12.md](git-branches-commit-12.md): GI-18.20, GI-18.21, GI-18.22, GI-18.23, GI-18.24, GI-18.25, GI-18.26, GI-18.27, GI-18.28, GI-18.29, GI-18.30, GI-18.31, GI-18.32, GI-18.33
  - Rows that bear on it
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GC-60, AS-4801, AS-4603
    - In [git-branches-commit-12.md](git-branches-commit-12.md): GC-61, GC-62, SP-SC-120
    - In [git-branches-commit-9.md](git-branches-commit-9.md): GC-18
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): MA-905
    - In [git-branches-commit-7.md](git-branches-commit-7.md): GC-02
    - In [diffs-rewind-toolbar-9.md](diffs-rewind-toolbar-9.md): SP-Q511
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A question that has no subject now

This row is a question about a form of the worktree commands that the maintainer did not choose. It
builds nothing.

<!-- decisions:rows SP-Q221 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **SP-Q221** (decision, shared, proof: none, a catalog decision: the build tickets that serve it prove it (DC-15)) Gone: SP-D17. Form B did not win. · Reason: If form B wins: are the words "Turn on the {kind} command" correct? · Sources: [1](https://github.com/audio-dog/cogwork/blob/main/docs/research/settings-pages-catalog-projects-notes-sp-q220-to-sp-pr-248.md)
<!-- prettier-ignore-end -->
<!-- decisions:end -->
