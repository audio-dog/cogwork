import { Git } from "@cogwork/engine";
import { assert, describe, it, layer } from "@effect/vitest";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import {
  conflictedFixture,
  executeFixtureCommand,
  fixture,
  gitFixtureEnvironment,
  operationFixtures,
  revision,
  shell,
  testLayer,
} from "./platform-fixtures";

describe.concurrent("gitLayer against a real repository", { timeout: 30_000 }, () => {
  layer(testLayer)((it) => {
    it.effect("blocks engine-owned pushes and restores the configured agent pushurl", () =>
      Effect.gen(function* () {
        const git = yield* Git.Git;
        const path = yield* Path.Path;
        const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
        const { root, checkout, worktree, branch } = yield* fixture("807-engine-push");
        const fetchRemote = path.join(root, "remote.git");
        const pushRemote = path.join(root, "push.git");
        const revision = (args: ReadonlyArray<string>) =>
          spawner.string(ChildProcess.make("git", [...args], { cwd: root, env: gitFixtureEnvironment }));

        yield* executeFixtureCommand(root, `git init -q --bare ${pushRemote}`);
        yield* shell(root, checkout, `git remote set-url --push origin ${pushRemote}`);

        yield* git.allowPush(worktree, "origin");
        yield* git.blockPush(worktree, "origin");
        yield* shell(
          root,
          checkout,
          "echo main >> base.txt && git commit -qam main && git push -q origin main",
        );
        yield* shell(root, worktree, "echo engine >> work.txt && git commit -qam engine");

        const directPush = yield* Effect.exit(shell(root, worktree, `git push -q origin ${branch}`));
        assert.include(
          Exit.isFailure(directPush) ? Cause.pretty(directPush.cause) : "pushed",
          "fixture failed (128)",
        );

        yield* git.pushBranch({
          repoPath: worktree,
          remote: "origin",
          remoteUrl: yield* git.remoteUrl(checkout, "origin"),
          branch,
        });
        yield* git.fetch(checkout, "origin", { branches: [branch] });

        assert.deepStrictEqual(yield* git.divergence(worktree, "origin", branch), {
          ahead: 0,
          behind: 0,
        });

        yield* git.allowPush(worktree, "origin");
        yield* shell(root, worktree, "echo agent >> work.txt && git commit -qam agent");
        const restoredPush = yield* Effect.exit(shell(root, worktree, `git push -q origin ${branch}`));
        assert.isTrue(Exit.isSuccess(restoredPush));
        const localHead = (yield* revision(["-C", worktree, "rev-parse", "HEAD"])).trim();
        const fetchHead = (yield* revision([
          "--git-dir",
          fetchRemote,
          "rev-parse",
          `refs/heads/${branch}`,
        ])).trim();
        assert.notStrictEqual(fetchHead, localHead);
        const pushHead = (yield* revision([
          "--git-dir",
          pushRemote,
          "rev-parse",
          `refs/heads/${branch}`,
        ])).trim();
        assert.strictEqual(pushHead, localHead);
      }).pipe(Effect.scoped),
    );

    it.effect(
      "force pushes with a lease, and refuses when the remote has a commit that the branch never held",
      () =>
        Effect.gen(function* () {
          const git = yield* Git.Git;
          const { root, checkout, worktree, peer, branch } = yield* fixture("1624-force-lease");
          const push = {
            repoPath: worktree,
            remote: "origin",
            remoteUrl: yield* git.remoteUrl(checkout, "origin"),
            branch,
          };
          const remoteHead = () => revision(`${root}/remote.git`, `refs/heads/${branch}`);
          const localHead = () => revision(worktree, "HEAD");

          yield* shell(root, worktree, "git commit -q --amend -m rewritten");
          yield* git.forcePushBranch(push);
          const rewritten = { remote: yield* remoteHead(), local: yield* localHead() };

          yield* shell(
            root,
            peer,
            `git fetch -q origin && git checkout -q -B ${branch} origin/${branch} && echo peer > peer.txt && git add -A && git commit -qm peer && git push -q origin HEAD`,
          );
          const peerHead = yield* remoteHead();
          yield* shell(root, worktree, "git commit -q --amend -m again");
          const stale = yield* Effect.flip(git.forcePushBranch(push));

          yield* shell(root, checkout, "git fetch -q origin");
          const unheld = yield* Effect.flip(git.forcePushBranch(push));

          assert.strictEqual(rewritten.remote, rewritten.local);
          assert.include(
            stale.message,
            `the remote branch ${branch} has a commit that the last fetch did not see`,
          );
          assert.include(
            unheld.message,
            `the remote branch ${branch} has commit ${peerHead} that this branch never held`,
          );
          assert.strictEqual(yield* remoteHead(), peerHead);
        }).pipe(Effect.scoped),
    );

    it.effect("returns the configured remote before insteadOf rewriting", () =>
      Effect.gen(function* () {
        const git = yield* Git.Git;
        const { root, checkout } = yield* fixture("452-configured-remote");

        yield* shell(
          root,
          checkout,
          "git remote set-url origin https://github.com/colonylabs/cogwork.git && git config url.git@github.com-work:.insteadOf https://github.com/",
        );

        assert.strictEqual(
          yield* git.remoteUrl(checkout, "origin"),
          "https://github.com/colonylabs/cogwork.git",
        );
      }).pipe(Effect.scoped),
    );

    it.effect("keeps identity out of the fixture repository config", () =>
      Effect.gen(function* () {
        const { root, checkout } = yield* fixture("437-environment-identity");

        yield* shell(
          root,
          checkout,
          `test -z "$(git config --local --get-regexp '^user\\.')" && test "$(git log -1 --format='%an <%ae>')" = "cogwork-test <cogwork-test@invalid>"`,
        );
      }).pipe(Effect.scoped),
    );

    it.effect("clears a prunable registration so its worktree can be recreated", () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const git = yield* Git.Git;
        const { checkout, worktree, branch } = yield* fixture("277-prunable-recreation");

        yield* fs.rename(worktree, `${worktree}-removed`);
        const entries = yield* git.listWorktrees(checkout);
        assert.deepStrictEqual(
          entries.map((entry) => entry.branch),
          ["main"],
        );

        yield* git.addWorktree({
          repoPath: checkout,
          worktreePath: worktree,
          branch,
          startPoint: "origin/main",
        });
      }).pipe(Effect.scoped),
    );

    it.effect.each(operationFixtures)(
      "reports a $operation in progress, its identity, and its unmerged paths",
      ({ operation, head, command, identity, headDuring }) =>
        Effect.gen(function* () {
          const git = yield* Git.Git;
          const { root, worktree, branch } = yield* conflictedFixture(`84-${operation}-probe`);
          const revisions = {
            theirs: yield* revision(worktree, `origin/${branch}`),
            ours: yield* revision(worktree, "HEAD"),
          };

          yield* shell(
            root,
            worktree,
            `${command(branch)} >/dev/null 2>&1 || test -f "$(git rev-parse --git-path ${head})"`,
          );

          assert.deepStrictEqual(yield* git.operationInProgress(worktree), {
            operation,
            identity: identity(revisions),
            head: headDuring(revisions),
            unmergedPaths: ["shared.txt"],
          });
        }).pipe(Effect.scoped),
    );

    it.effect("keeps the record of a Git operation in the worktree's own config until it is removed", () =>
      Effect.gen(function* () {
        const git = yield* Git.Git;
        const { root, checkout, worktree, branch } = yield* conflictedFixture("1014-operation-record");
        yield* shell(
          root,
          worktree,
          `git merge origin/${branch} >/dev/null 2>&1 || test -f "$(git rev-parse --git-path MERGE_HEAD)"`,
        );
        const operation = yield* git.operationInProgress(worktree);
        assert.isNotNull(operation);
        if (operation === null) return;

        yield* git.recordOperation(worktree, operation);
        const recorded = {
          worktree: yield* git.recordedOperation(worktree),
          checkout: yield* git.recordedOperation(checkout),
        };
        yield* git.recordOperation(worktree, null);

        assert.deepStrictEqual(
          { ...recorded, removed: yield* git.recordedOperation(worktree) },
          {
            worktree: { operation: "merge", identity: operation.identity, head: operation.head },
            checkout: null,
            removed: null,
          },
        );
      }).pipe(Effect.scoped),
    );

    it.effect("reports a paused rebase without REBASE_HEAD", () =>
      Effect.gen(function* () {
        const git = yield* Git.Git;
        const { root, worktree } = yield* fixture("84-paused-rebase-probe");

        const revisions = {
          onto: yield* revision(worktree, "HEAD~1"),
          original: yield* revision(worktree, "HEAD"),
        };

        yield* shell(
          root,
          worktree,
          `GIT_SEQUENCE_EDITOR=true git rebase -i --exec false HEAD~1 >/dev/null 2>&1 || { test -d "$(git rev-parse --git-path rebase-merge)" && test ! -f "$(git rev-parse --git-path REBASE_HEAD)"; }`,
        );

        assert.deepStrictEqual(yield* git.operationInProgress(worktree), {
          operation: "rebase",
          identity: `${revisions.onto},${revisions.original}`,
          head: revisions.original,
          unmergedPaths: [],
        });
      }).pipe(Effect.scoped),
    );

    it.effect("does not report a completed rebase with leftover REBASE_HEAD", () =>
      Effect.gen(function* () {
        const git = yield* Git.Git;
        const { worktree, branch } = yield* conflictedFixture("434-completed-rebase-probe");

        yield* shell(
          worktree,
          `git rebase origin/${branch} >/dev/null 2>&1 || test -f "$(git rev-parse --git-path REBASE_HEAD)"`,
        );
        yield* shell(
          worktree,
          `echo resolved > shared.txt && git add shared.txt && GIT_EDITOR=true git rebase --continue >/dev/null && test -f "$(git rev-parse --git-path REBASE_HEAD)"`,
        );

        assert.isNull(yield* git.operationInProgress(worktree));
      }).pipe(Effect.scoped),
    );

    it.effect("does not report an aborted rebase", () =>
      Effect.gen(function* () {
        const git = yield* Git.Git;
        const { worktree, branch } = yield* conflictedFixture("434-aborted-rebase-probe");

        yield* shell(
          worktree,
          `git rebase origin/${branch} >/dev/null 2>&1 || test -f "$(git rev-parse --git-path REBASE_HEAD)"`,
        );
        yield* shell(worktree, "git rebase --abort");

        assert.isNull(yield* git.operationInProgress(worktree));
      }).pipe(Effect.scoped),
    );

    it.effect("does not report git am as a rebase", () =>
      Effect.gen(function* () {
        const git = yield* Git.Git;
        const { root, worktree } = yield* fixture("84-git-am-probe");

        yield* shell(
          root,
          worktree,
          `echo base > shared.txt && git add -A && git commit -qm shared && echo theirs > shared.txt && git commit -qam theirs && git format-patch -1 --stdout > ../theirs.patch && git reset --hard -q HEAD~1 && echo ours > shared.txt && git commit -qam ours && git am ../theirs.patch >/dev/null 2>&1 || test -f "$(git rev-parse --git-path rebase-apply/applying)"`,
        );

        assert.isNull(yield* git.operationInProgress(worktree));
      }).pipe(Effect.scoped),
    );
  });

  it.effect("stops reporting a branch that was deleted on the remote", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const { root, checkout, peer, branch } = yield* fixture("84-diverged-branch");

      yield* shell(root, peer, `git push -q origin --delete ${branch}`);
      assert.isTrue(yield* git.remoteBranchExists(checkout, "origin", branch));

      yield* git.fetch(checkout, "origin");

      assert.isFalse(yield* git.remoteBranchExists(checkout, "origin", branch));
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("clears a confirmed missing branch after a targeted fetch fails", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const { root, checkout, peer, branch } = yield* fixture("707-targeted-fetch-delete");

      yield* shell(root, peer, `git push -q origin --delete ${branch}`);
      assert.isTrue(yield* git.remoteBranchExists(checkout, "origin", branch));

      yield* Effect.flip(git.fetch(checkout, "origin", { branches: ["main", branch] }));

      assert.isFalse(yield* git.remoteBranchExists(checkout, "origin", branch));
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("measures divergence against the fetched remote and replays local commits", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const { root, worktree, peer, branch } = yield* fixture("84-diverged-branch");

      yield* shell(
        root,
        peer,
        `git checkout -q -b ${branch} origin/${branch} && echo one > one.txt && git add -A && git commit -qm one && echo two > two.txt && git add -A && git commit -qm two && git push -q origin ${branch}`,
      );
      yield* shell(root, worktree, "echo ours > ours.txt && git add -A && git commit -qm ours");
      yield* git.fetch(worktree, "origin");

      assert.deepStrictEqual(yield* git.divergence(worktree, "origin", branch), {
        ahead: 1,
        behind: 2,
      });

      yield* git.rebase(worktree, "origin", branch);

      assert.deepStrictEqual(yield* git.divergence(worktree, "origin", branch), {
        ahead: 1,
        behind: 0,
      });
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("measures a prepared head against a different base branch", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const { worktree, branch } = yield* fixture("474-ready-for-pr");

      assert.deepStrictEqual(yield* git.divergence(worktree, "origin", "main", { branch }), {
        ahead: 1,
        behind: 0,
      });
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("finds the commit of the base that a branch was cut from after the base moves on", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const { root, checkout, branch } = yield* fixture("1623-stack-state");
      const cutFrom = yield* revision(checkout, "origin/main");

      yield* shell(
        root,
        checkout,
        "echo later >> base.txt && git commit -qam later && git push -q origin main",
      );
      yield* git.fetch(checkout, "origin", { branches: ["main"] });

      assert.notStrictEqual(yield* revision(checkout, "origin/main"), cutFrom);
      assert.strictEqual(yield* git.mergeBase(checkout, "origin", "main", branch), cutFrom);
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("leaves the branch where it was when a rebase conflicts", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const { root, worktree, peer, branch } = yield* fixture("84-diverged-branch");

      yield* shell(
        root,
        peer,
        `git checkout -q -b ${branch} origin/${branch} && echo theirs > shared.txt && git add -A && git commit -qm theirs && git push -q origin ${branch}`,
      );
      yield* shell(root, worktree, "echo ours > shared.txt && git add -A && git commit -qm ours");
      yield* git.fetch(worktree, "origin");

      const failure = yield* Effect.flip(git.rebase(worktree, "origin", branch));
      assert.strictEqual(failure._tag, "GitError");

      assert.deepStrictEqual(yield* git.divergence(worktree, "origin", branch), {
        ahead: 1,
        behind: 1,
      });
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("tracks the commit that a push sent when a later commit lands during the push", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { root, checkout, worktree, branch } = yield* fixture("commit-during-push");
      const prePushHook = path.join(checkout, ".git", "hooks", "pre-push");

      yield* shell(root, worktree, "echo sent > sent.txt && git add -A && git commit -qm sent");
      const sent = yield* revision(worktree, "HEAD");
      yield* fs.writeFileString(
        prePushHook,
        "#!/bin/sh\necho late > late.txt && git add -A && git commit -qm late\n",
        { mode: 0o755 },
      );

      yield* git.pushBranch({
        repoPath: worktree,
        remote: "origin",
        remoteUrl: yield* git.remoteUrl(checkout, "origin"),
        branch,
      });

      assert.notStrictEqual(yield* revision(worktree, "HEAD"), sent);
      assert.strictEqual(yield* revision(checkout, `origin/${branch}`), sent);
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("replays onto a rewritten remote branch only the commits that the remote never held", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { root, checkout, worktree, peer, branch } = yield* fixture("rewritten-remote-branch");

      yield* shell(root, worktree, "echo published > shared.txt && git add -A && git commit -qm published");
      yield* git.pushBranch({
        repoPath: worktree,
        remote: "origin",
        remoteUrl: yield* git.remoteUrl(checkout, "origin"),
        branch,
      });
      yield* shell(
        root,
        peer,
        `git checkout -q -b ${branch} origin/main && echo rewritten > shared.txt && git add -A && git commit -qm rewritten && git push -q --force origin ${branch}`,
      );
      yield* shell(root, worktree, "echo unpublished > ours.txt && git add -A && git commit -qm unpublished");
      yield* git.fetch(worktree, "origin");

      yield* git.rebase(worktree, "origin", branch);

      assert.deepStrictEqual(yield* git.divergence(worktree, "origin", branch), {
        ahead: 1,
        behind: 0,
      });
      assert.isTrue(yield* fs.exists(path.join(worktree, "ours.txt")));
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});
