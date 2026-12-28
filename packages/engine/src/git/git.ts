import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

export class GitError extends Schema.TaggedError<GitError, { readonly brand: unique symbol }>()("GitError", {
  command: Schema.String,
  message: Schema.String,
  missingBranches: Schema.optional(Schema.Array(Schema.String)),
  reason: Schema.optional(Schema.Literal("timeout")),
  retryable: Schema.Boolean,
}) {}

export interface WorktreeEntry {
  readonly path: string;
  readonly branch: string | null;
}

export interface AddWorktreeArgs {
  readonly repoPath: string;
  readonly worktreePath: string;
  readonly branch: string;
  readonly startPoint: string;
}

export interface BranchDivergence {
  readonly ahead: number;
  readonly behind: number;
}

export interface DivergenceHead {
  readonly branch: string;
  readonly remote?: string;
}

export type GitOperation = "merge" | "rebase" | "cherry-pick";

export interface GitOperationRecord {
  readonly operation: GitOperation;
  readonly identity: string;
  readonly head: string;
}

export interface GitOperationInProgress extends GitOperationRecord {
  readonly unmergedPaths: ReadonlyArray<string>;
}

export interface FetchOptions {
  readonly branches: readonly [string, ...ReadonlyArray<string>];
}

export interface BranchPush {
  readonly repoPath: string;
  readonly remote: string;
  readonly remoteUrl: string;
  readonly branch: string;
}

export interface GitService {
  readonly fetch: (repoPath: string, remote: string, options?: FetchOptions) => Effect.Effect<void, GitError>;
  readonly remoteBranchExists: (
    repoPath: string,
    remote: string,
    branch: string,
  ) => Effect.Effect<boolean, GitError>;
  readonly addWorktree: (args: AddWorktreeArgs) => Effect.Effect<void, GitError>;
  readonly removeWorktree: (
    repoPath: string,
    worktreePath: string,
    force: boolean,
  ) => Effect.Effect<void, GitError>;
  readonly listWorktrees: (repoPath: string) => Effect.Effect<ReadonlyArray<WorktreeEntry>, GitError>;
  readonly localBranchExists: (repoPath: string, branch: string) => Effect.Effect<boolean, GitError>;
  readonly deleteBranch: (repoPath: string, branch: string) => Effect.Effect<void, GitError>;
  readonly fastForward: (
    worktreePath: string,
    remote: string,
    branch: string,
  ) => Effect.Effect<void, GitError>;
  readonly divergence: (
    worktreePath: string,
    remote: string,
    baseBranch: string,
    head?: DivergenceHead,
  ) => Effect.Effect<BranchDivergence, GitError>;
  readonly mergeBase: (
    repoPath: string,
    remote: string,
    baseBranch: string,
    branch: string,
  ) => Effect.Effect<string, GitError>;
  readonly operationInProgress: (
    worktreePath: string,
  ) => Effect.Effect<GitOperationInProgress | null, GitError>;
  readonly recordedOperation: (worktreePath: string) => Effect.Effect<GitOperationRecord | null, GitError>;
  readonly recordOperation: (
    worktreePath: string,
    operation: GitOperationRecord | null,
  ) => Effect.Effect<void, GitError>;
  readonly rebase: (worktreePath: string, remote: string, branch: string) => Effect.Effect<void, GitError>;
  readonly remoteUrl: (repoPath: string, remote: string) => Effect.Effect<string, GitError>;
  readonly blockPush: (worktreePath: string, remote: string) => Effect.Effect<void, GitError>;
  readonly allowPush: (worktreePath: string, remote: string) => Effect.Effect<void, GitError>;
  readonly pushBranch: (push: BranchPush) => Effect.Effect<void, GitError>;
  readonly forcePushBranch: (push: BranchPush) => Effect.Effect<void, GitError>;
}

export const withTransitionLogging = (service: GitService) =>
  ({
    ...service,
    addWorktree: Effect.fn("Git.addWorktree")(function* (args) {
      yield* service.addWorktree(args);
      yield* Effect.logInfo("added Git worktree", {
        worktreePath: args.worktreePath,
        branch: args.branch,
        startPoint: args.startPoint,
      });
    }),
    removeWorktree: Effect.fn("Git.removeWorktree")(function* (repoPath, worktreePath, force) {
      yield* service.removeWorktree(repoPath, worktreePath, force);
      yield* Effect.logInfo("removed Git worktree", { worktreePath, force });
    }),
    deleteBranch: Effect.fn("Git.deleteBranch")(function* (repoPath, branch) {
      yield* service.deleteBranch(repoPath, branch);
      yield* Effect.logInfo("deleted Git branch", { repoPath, branch });
    }),
    fastForward: Effect.fn("Git.fastForward")(function* (worktreePath, remote, branch) {
      yield* service.fastForward(worktreePath, remote, branch);
      yield* Effect.logInfo("fast-forwarded Git branch", { worktreePath, remote, branch });
    }),
    rebase: Effect.fn("Git.rebase")(function* (worktreePath, remote, branch) {
      yield* service.rebase(worktreePath, remote, branch);
      yield* Effect.logInfo("rebased Git branch", { worktreePath, remote, branch });
    }),
    blockPush: Effect.fn("Git.blockPush")(function* (worktreePath, remote) {
      yield* service.blockPush(worktreePath, remote);
      yield* Effect.logInfo("blocked direct Git pushes", { worktreePath, remote });
    }),
    allowPush: Effect.fn("Git.allowPush")(function* (worktreePath, remote) {
      yield* service.allowPush(worktreePath, remote);
      yield* Effect.logInfo("allowed direct Git pushes", { worktreePath, remote });
    }),
    pushBranch: Effect.fn("Git.pushBranch")(function* (push) {
      yield* service.pushBranch(push);
      yield* Effect.logInfo("pushed Git branch", { repoPath: push.repoPath, branch: push.branch });
    }),
    forcePushBranch: Effect.fn("Git.forcePushBranch")(function* (push) {
      yield* service.forcePushBranch(push);
      yield* Effect.logInfo("force pushed Git branch with a lease", {
        repoPath: push.repoPath,
        branch: push.branch,
      });
    }),
  }) satisfies GitService;

export class Git extends Context.Service<Git, GitService>()("@cogwork/engine/git/git") {}
