import type { TrackerItem } from "@cogwork/contracts";
import { toolDefinition } from "@tanstack/ai";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { Coordination } from "./coordination";
import { IssueTracker } from "./issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { type OpenPullRequest, type ResolvedPullRequest, SourceControlProvider } from "./source-control";
import { blockerPullRequests, type StackPullRequest } from "./stack-selection";
import { stackPullRequestOf } from "./tracker-trigger-source-stack";
import { WorktreeManager } from "./worktree";
import { recordForPull } from "./worktree-link-key";
import { baseBranchOf } from "./worktree-settings";

const inputSchema = Schema.toStandardJSONSchemaV1(Schema.toStandardSchemaV1(Schema.Struct({})));

type RunPromise = <A>(effect: Effect.Effect<A>, options?: Effect.RunOptions) => Promise<A>;

export interface StackStateRequest {
  readonly workspace: RegisteredWorkspace;
  readonly item: TrackerItem;
  readonly branch: string;
}

const blockerOwnerOf = Effect.fn("StackState.blockerOwnerOf")(function* (
  { workspace, item }: StackStateRequest,
  own: ResolvedPullRequest | null,
  open: ReadonlyArray<OpenPullRequest>,
) {
  if (Predicate.isTagged(item, "Issue") || own === null) return item;
  const closingIssueNumbers = open.find(({ number }) => number === own.number)?.closingIssueNumbers ?? [];
  const records = yield* (yield* Coordination).stackedOnIn(workspace.config.id);
  return recordForPull(records, { headRef: own.headBranch, closingIssueNumbers })?.item ?? item;
});

const pullRequestFacts = (pull: OpenPullRequest) => ({
  number: pull.number,
  headBranch: pull.headBranch,
  baseBranch: pull.baseBranch,
  author: pull.author,
  byConnectedAccount: pull.byConnectedAccount,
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
    const { workspace, item, branch } = request;
    const sourceControl = yield* SourceControlProvider;
    const open = yield* sourceControl.openPullRequests(workspace);
    const own = yield* sourceControl.resolvePullRequest(workspace, item);
    const owner = yield* blockerOwnerOf(request, own, open);
    const blockers = Predicate.isTagged(owner, "Issue")
      ? yield* (yield* IssueTracker).openBlockerIds(workspace, owner.id)
      : [];
    const { matched, tops } = blockerPullRequests(blockers, open.map(stackPullRequestOf));
    const workspaceBaseBranch = baseBranchOf(workspace.config.worktrees);
    const { stackedOn } = yield* (yield* Coordination).read(item);
    const openStackedOnHead = open.find(({ headBranch }) => headBranch === stackedOn?.headBranch)?.headBranch;
    const startBranch = own?.baseBranch ?? openStackedOnHead ?? workspaceBaseBranch;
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
      "Read the stack facts for this Run. It returns the open blockers of the Work item and the open pull request of each blocker; each stack that holds one of them, with its pull requests in order, its top, its base, and how many commits this Run's branch is behind the head of its top; the author of each pull request, and if it is the connected account; the Workspace base branch; this Run's branch and the commit that it was cut from; and the GitHub request budget that remains, with its reset time. It writes nothing and decides nothing. On a failure it returns the reason.",
    inputSchema,
  }).server((_input, context) => runPromise(readState, { signal: context?.abortSignal }));
