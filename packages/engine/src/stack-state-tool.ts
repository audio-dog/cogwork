import type { TrackerItem } from "@cogwork/contracts";
import { toolDefinition } from "@tanstack/ai";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { Coordination } from "./coordination";
import { WorktreeManager } from "./git/worktree";
import { recordForPullRequest } from "./git/worktree-link-key";
import { baseBranchOf } from "./git/worktree-settings";
import { IssueTracker } from "./issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { type OpenPullRequest, SourceControlProvider } from "./source-control";
import { blockerPullRequests, type StackPullRequest } from "./stack-selection";
import { stackPullRequestOf } from "./stacks/tracker-trigger-source-stack";
import type { RunPromise } from "./worktree-setup-tool";

const inputSchema = Schema.toStandardJSONSchemaV1(Schema.toStandardSchemaV1(Schema.Struct({})));

export interface StackStateRequest {
  readonly workspace: RegisteredWorkspace;
  readonly item: TrackerItem;
  readonly branch: string;
}

const linkedRecordOf = Effect.fn("StackState.linkedRecordOf")(function* (
  { workspace, item }: StackStateRequest,
  open: ReadonlyArray<OpenPullRequest>,
) {
  const unstacked = { item, stackedOn: null };
  if (Predicate.isTagged(item, "Issue"))
    return { item, stackedOn: (yield* (yield* Coordination).read(item)).stackedOn };
  const own = yield* (yield* SourceControlProvider).resolvePullRequest(workspace, item);
  if (own === null) return unstacked;
  const records = yield* (yield* Coordination).stackedOnIn(workspace.config.id);
  return recordForPullRequest(records, open, own) ?? unstacked;
});

const pullRequestFacts = (pull: OpenPullRequest) => ({
  number: pull.number,
  headBranch: pull.headBranch,
  baseBranch: pull.baseBranch,
  author: pull.author,
  byConnectedAccount: pull.byConnectedAccount,
  sameRepository: pull.sameRepositoryHead,
});

const stackPosition = (pull: OpenPullRequest) => pull.stack?.position ?? 0;

const stackMembersOf = (top: StackPullRequest, open: ReadonlyArray<OpenPullRequest>) => {
  const stack = top.stack;
  if (stack === null) return open.filter(({ number }) => number === top.number);
  return open
    .filter((pull) => pull.stack?.number === stack.number)
    .toSorted((lower, upper) => stackPosition(lower) - stackPosition(upper));
};

const stackFacts = (top: StackPullRequest, open: ReadonlyArray<OpenPullRequest>, behindTop: number) => {
  const members = stackMembersOf(top, open);
  return {
    stack: top.stack?.number ?? null,
    pullRequests: members.map(pullRequestFacts),
    top: top.number,
    base: members[0]?.baseBranch ?? null,
    branchBehindTop: behindTop,
  };
};

export const read = Effect.fn("StackState.read")(
  function* (request: StackStateRequest) {
    const { workspace, branch } = request;
    const sourceControl = yield* SourceControlProvider;
    const open = yield* sourceControl.openPullRequests(workspace);
    const linked = yield* linkedRecordOf(request, open);
    const blockers = Predicate.isTagged(linked.item, "Issue")
      ? yield* (yield* IssueTracker).openBlockerIds(workspace, linked.item.id)
      : [];
    const { matched, tops } = blockerPullRequests(blockers, open.map(stackPullRequestOf));
    const workspaceBaseBranch = baseBranchOf(workspace.config.worktrees);
    const startBranch = linked.stackedOn?.headBranch ?? workspaceBaseBranch;
    const position = yield* (yield* WorktreeManager).branchPosition(
      workspace,
      branch,
      startBranch,
      tops.map(({ headRef }) => headRef),
    );
    const requestBudget = yield* sourceControl.requestBudget(workspace);
    return {
      status: "read" as const,
      workspaceBaseBranch,
      blockers: matched.map(({ blocker, pull }) => ({ id: blocker, pullRequest: pull?.number ?? null })),
      stacks: Arr.zipWith(tops, position.behind, (top, behind) => stackFacts(top, open, behind)),
      branch: { name: branch, cutFrom: { branch: startBranch, commit: position.cutFrom } },
      requestBudget,
    };
  },
  Effect.catch((error) => Effect.succeed({ status: "failed" as const, reason: error.message })),
);

export type StackStateResult = Effect.Success<ReturnType<typeof read>>;

export const make = (readState: Effect.Effect<StackStateResult>, runPromise: RunPromise) =>
  toolDefinition({
    name: "stack-state",
    description:
      "Read the facts of the stack for this Run: the open blockers of the Work item and their open pull requests, each stack that holds them, the author of each pull request, this Run's branch and the commit that it was cut from, how far the branch is behind each top, and the GitHub request budget. It takes no input, writes nothing, and decides nothing. On a failure it returns the reason.",
    inputSchema,
  }).server((_input, context) => runPromise(readState, { signal: context?.abortSignal }));
