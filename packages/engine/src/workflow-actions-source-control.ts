import {
  SourceControlType,
  WorkflowActionOrigin,
  type WorkflowActionPlanStep,
  WorkflowActionTarget,
  type WorkflowCatalogEntry,
  WorkflowCatalogKey,
  type WorkflowReviewComment,
  type WorkflowWorkspaceSource,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";

import { PullRequestReadiness } from "./git/worktree";
import { baseBranchOf } from "./git/worktree-settings";
import { IssueTrackerError } from "./issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import type { PullRequestContext, PullRequestReviewEvent } from "./source-control";
import {
  type ActionContext,
  type ActionEntry,
  type ActionExecutor,
  decodeFailure,
  type EngineToolName,
  invalidTarget,
  parameterValues,
  stringInput,
  type TargetContext,
  type TargetProducer,
  targetWorkspaceOf,
  WorkflowActionPlanDecodeError,
} from "./workflow-action-entry";

type FrozenSourceControlTarget = Pick<RegisteredWorkspace, "repository"> & {
  readonly app: SourceControlType;
  readonly config: Pick<RegisteredWorkspace["config"], "id" | "issueTracker" | "sourceControl">;
};

const githubSourceControlType = SourceControlType.make("github");

const sourceControlTargetFields = <const Fields extends object>(
  target: FrozenSourceControlTarget,
  fields: Fields,
) => {
  const shared = {
    workspace: target.config.id,
    app: target.app,
    issueTracker: target.config.issueTracker,
    repository: target.repository ?? null,
    ...fields,
  };
  const sourceControl = target.config.sourceControl;
  return sourceControl ? { ...shared, sourceControl } : shared;
};

const frozenSourceControlTarget = Effect.fn("WorkflowActionPlan.frozenSourceControlTarget")(function* (
  entry: WorkflowCatalogEntry,
  selected: ReadonlyArray<RegisteredWorkspace>,
  workspaceId: string | undefined,
) {
  if (workspaceId === "none") return Option.none<FrozenSourceControlTarget>();
  if (workspaceId === undefined) return yield* decodeFailure(`Action ${entry.key} needs a Workspace`);
  const workspace = selected.find(({ config }) => config.id === workspaceId);
  const app = workspace?.config.sourceControl?.type ?? workspace?.config.issueTracker.type;
  if (entry.system !== "github" || app !== "github" || !workspace) {
    return yield* decodeFailure(`Workspace ${workspaceId} does not bind ${entry.system ?? "the action app"}`);
  }
  return Option.some<FrozenSourceControlTarget>({
    app: githubSourceControlType,
    config: workspace.config,
    repository: workspace.repository,
  });
});

const sourceControlTarget = (context: TargetContext) =>
  frozenSourceControlTarget(context.entry, context.workspaces, targetWorkspaceOf(context));

export const planReadFailure = (error: { readonly message: string; readonly retryable?: boolean }) =>
  WorkflowActionPlanDecodeError.make({
    reason: error.retryable ? "unavailable" : "invalid",
    message: error.message,
  });

const newPullRequestTarget = Effect.fn("WorkflowActionPlan.newPullRequestTarget")(function* (
  context: TargetContext,
) {
  const frozen = yield* sourceControlTarget(context);
  if (Option.isNone(frozen)) return WorkflowActionTarget.cases.NoWorkspace.make({});
  const target = frozen.value;
  const item = context.admission.event.key;
  if (!Predicate.isTagged(item, "Issue") || item.workspace !== target.config.id) {
    return yield* decodeFailure("Open a pull request needs an Issue in the selected Workspace");
  }
  const workspace = context.workspaces.find(({ config }) => config.id === target.config.id);
  if (!workspace || !context.worktrees || !context.runBranch) {
    return yield* decodeFailure("Open a pull request needs the Run's branch");
  }
  const readiness = yield* context.worktrees
    .pullRequestReadiness(workspace, { id: item.id, title: "" }, context.runBranch)
    .pipe(Effect.mapError(planReadFailure));
  if (PullRequestReadiness.$is("Declined")(readiness)) {
    return yield* WorkflowActionPlanDecodeError.make({ reason: "declined", message: readiness.reason });
  }
  return WorkflowActionTarget.cases.NewPullRequest.make(
    sourceControlTargetFields(target, { issue: item.id }),
  );
});

export const currentPullRequestTarget = Effect.fn("WorkflowActionPlan.currentPullRequestTarget")(function* (
  context: TargetContext,
) {
  const frozen = yield* sourceControlTarget(context);
  if (Option.isNone(frozen)) return WorkflowActionTarget.cases.NoWorkspace.make({});
  const target = frozen.value;
  const item = context.admission.event.key;
  if (!WorkItemRef.isAnyOf(["Issue", "PullRequest"])(item) || item.workspace !== target.config.id) {
    return yield* decodeFailure("The action cannot target this pull request in the selected Workspace");
  }
  return WorkflowActionTarget.cases.CurrentPullRequest.make(sourceControlTargetFields(target, { item }));
});

interface DiffLineState {
  inHunk: boolean;
  newLine: number;
  readonly lines: Set<number>;
}

const advanceDiffLine = (state: DiffLineState, line: string) => {
  const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
  if (hunk) {
    state.inHunk = true;
    state.newLine = Number(hunk[1]);
    return state;
  }
  if (!state.inHunk || line.startsWith("\\")) return state;
  if (line.startsWith("-")) return state;
  state.lines.add(state.newLine);
  state.newLine += 1;
  return state;
};

const diffNewSideLines = (patch: string) =>
  patch.split("\n").reduce<DiffLineState>(advanceDiffLine, { inHunk: false, newLine: 0, lines: new Set() })
    .lines;

const reviewCommentFailure = (comment: WorkflowReviewComment, pullRequest: PullRequestContext) => {
  const fileIsChanged = pullRequest.changedFiles.some(({ path }) => path === comment.path);
  const fileDiff = pullRequest.diff
    .split(/(?=^diff --git )/m)
    .find((section) => section.split("\n").includes(`+++ b/${comment.path}`));
  const lineIsInDiff = fileIsChanged && fileDiff ? diffNewSideLines(fileDiff).has(comment.line) : false;
  return lineIsInDiff
    ? null
    : `Review comment ${comment.path}:${comment.line} is not on the new side of the diff`;
};

const namedPullRequestTarget = Effect.fn("WorkflowActionPlan.namedPullRequestTarget")(function* (
  context: TargetContext,
) {
  const { inputs, sourceControl, pullRequestSnapshots: snapshots } = context;
  const frozen = yield* sourceControlTarget(context);
  if (Option.isNone(frozen)) return WorkflowActionTarget.cases.NoWorkspace.make({});
  const target = frozen.value;
  const reference = Predicate.isString(inputs.pull_request) ? inputs.pull_request : "";
  const workspace = context.workspaces.find(({ config }) => config.id === target.config.id);
  if (!workspace) return yield* decodeFailure("The named pull request Workspace is unavailable");
  if (!sourceControl) return yield* decodeFailure("Source control provider is not configured");
  const currentPullRequest = yield* sourceControl
    .readPullRequest(workspace, reference)
    .pipe(
      Effect.mapError((error) =>
        WorkflowActionPlanDecodeError.make({ reason: "invalid", message: error.message }),
      ),
    );
  if (currentPullRequest === null) return yield* decodeFailure(`Pull request ${reference} was not found`);
  const snapshot = snapshots?.findLast(
    ({ workspace: snapshotWorkspace, pullRequest }) =>
      snapshotWorkspace === workspace.config.id && pullRequest.number === currentPullRequest.number,
  );
  if (snapshots && !snapshot) {
    return yield* decodeFailure(`Read pull request ${reference} with the pull-request Tool`);
  }
  if (snapshot && snapshot.pullRequest.headSha !== currentPullRequest.headSha) {
    return yield* decodeFailure(`Pull request ${reference} received a new commit after it was read`);
  }
  const pullRequest = snapshot?.pullRequest ?? currentPullRequest;
  const comments = Array.isArray(inputs.review_comments) ? inputs.review_comments : [];
  const failure = comments.map((comment) => reviewCommentFailure(comment, pullRequest)).find(Boolean);
  if (failure) return yield* decodeFailure(failure);
  return WorkflowActionTarget.cases.NamedPullRequest.make(
    sourceControlTargetFields(target, {
      number: pullRequest.number,
      url: pullRequest.url,
      headBranch: pullRequest.headBranch,
      baseBranch: pullRequest.baseBranch,
      headSha: pullRequest.headSha,
    }),
  );
});

const requireSourceWorkspace = (context: ActionContext) =>
  Effect.fromNullishOr(context.sourceWorkspace).pipe(Effect.mapError(() => invalidTarget(context.step)));

const requireSourceControl = (context: ActionContext) =>
  Effect.fromNullishOr(context.sourceControl).pipe(Effect.mapError(() => invalidTarget(context.step)));

const requireWorktrees = (context: ActionContext) =>
  Effect.fromNullishOr(context.worktrees).pipe(Effect.mapError(() => invalidTarget(context.step)));

const actionOrigin = (context: ActionContext) =>
  WorkflowActionOrigin.make({
    item: context.plan.item,
    workflow: context.plan.workflow,
    attempt: context.plan.attempt,
    writeKey: context.step.writeKey,
    lineage: context.plan.lineage,
  });

const requirePullRequest = Effect.fn("WorkflowActionPlan.requirePullRequest")(function* (
  context: ActionContext,
) {
  const workspace = yield* requireSourceWorkspace(context);
  const sourceControl = yield* requireSourceControl(context);
  if (Predicate.isTagged(context.step.target, "NamedPullRequest")) {
    return {
      workspace,
      pullRequest: {
        number: context.step.target.number,
        url: context.step.target.url,
        headBranch: context.step.target.headBranch,
        baseBranch: context.step.target.baseBranch,
      },
    };
  }
  if (!Predicate.isTagged(context.step.target, "CurrentPullRequest"))
    return yield* invalidTarget(context.step);
  const pullRequest = yield* sourceControl.resolvePullRequest(workspace, context.step.target.item);
  if (pullRequest === null) return yield* invalidTarget(context.step);
  return { workspace, pullRequest };
});

const worktreeError = (message: string, retryable: boolean) =>
  new IssueTrackerError({ reason: "unavailable", message, retryable });

const openPullRequest = Effect.fn("WorkflowActionPlan.openPullRequest")(function* (context: ActionContext) {
  const workspace = yield* requireSourceWorkspace(context);
  const sourceControl = yield* requireSourceControl(context);
  const worktrees = yield* requireWorktrees(context);
  if (!Predicate.isTagged(context.step.target, "NewPullRequest")) return yield* invalidTarget(context.step);
  const run = yield* context.ledger.getRun(context.plan.attempt);
  if (run?.branch === null || run?.branch === undefined) return yield* invalidTarget(context.step);
  yield* worktrees
    .pushBranch(workspace, run.branch)
    .pipe(Effect.mapError((error) => worktreeError(error.message, error.retryable)));
  return yield* sourceControl.openWorkflowPullRequest(workspace, {
    headBranch: run.branch,
    baseBranch: baseBranchOf(workspace.config.worktrees),
    title: stringInput(context.step, "pr_title"),
    body: stringInput(context.step, "pr_body"),
    origin: actionOrigin(context),
  });
});

const pushPullRequest = Effect.fn("WorkflowActionPlan.pushPullRequest")(function* (context: ActionContext) {
  const { workspace, pullRequest } = yield* requirePullRequest(context);
  const sourceControl = yield* requireSourceControl(context);
  const worktrees = yield* requireWorktrees(context);
  const pushed = yield* worktrees
    .pushBranchIfAhead(workspace, pullRequest.headBranch)
    .pipe(Effect.mapError((error) => worktreeError(error.message, error.retryable)));
  return pushed
    ? yield* sourceControl.recordPullRequestPush(workspace, pullRequest, actionOrigin(context))
    : null;
});

const commentPullRequest = Effect.fn("WorkflowActionPlan.commentPullRequest")(function* (
  context: ActionContext,
) {
  const { workspace, pullRequest } = yield* requirePullRequest(context);
  const sourceControl = yield* requireSourceControl(context);
  return yield* sourceControl.commentPullRequest(
    workspace,
    pullRequest,
    stringInput(context.step, "comment"),
    actionOrigin(context),
  );
});

const requestReview = Effect.fn("WorkflowActionPlan.requestReview")(function* (context: ActionContext) {
  const { workspace, pullRequest } = yield* requirePullRequest(context);
  const sourceControl = yield* requireSourceControl(context);
  const reviewer = parameterValues(context.step.parameters, "reviewer").at(0);
  if (!reviewer) return yield* invalidTarget(context.step);
  return yield* sourceControl.requestReview(workspace, pullRequest, reviewer, actionOrigin(context));
});

const commentNamedPullRequest = Effect.fn("WorkflowActionPlan.commentNamedPullRequest")(function* (
  context: ActionContext,
) {
  const { workspace, pullRequest } = yield* requirePullRequest(context);
  const sourceControl = yield* requireSourceControl(context);
  return yield* sourceControl.commentNamedPullRequest(
    workspace,
    pullRequest,
    stringInput(context.step, "comment_body"),
    actionOrigin(context),
  );
});

const reviewEvents: ReadonlyMap<string, PullRequestReviewEvent> = new Map([
  ["approve", "approve"],
  ["comment", "comment"],
  ["request-changes", "request-changes"],
] as const);

const reviewInput = (step: WorkflowActionPlanStep, commitId: string) => {
  const comments = step.inputs.review_comments;
  return {
    body: stringInput(step, "review_body"),
    comments: Array.isArray(comments) ? comments : [],
    commitId,
  };
};

const postReview = Effect.fn("WorkflowActionPlan.postReview")(function* (context: ActionContext) {
  const { workspace, pullRequest } = yield* requirePullRequest(context);
  const sourceControl = yield* requireSourceControl(context);
  if (!Predicate.isTagged(context.step.target, "NamedPullRequest")) return yield* invalidTarget(context.step);
  const event = reviewEvents.get(parameterValues(context.step.parameters, "event").at(0) ?? "");
  if (!event) return yield* invalidTarget(context.step);
  return yield* sourceControl.postReview(
    workspace,
    pullRequest,
    event,
    reviewInput(context.step, context.step.target.headSha),
    actionOrigin(context),
  );
});

const draftReview = Effect.fn("WorkflowActionPlan.draftReview")(function* (context: ActionContext) {
  const { workspace, pullRequest } = yield* requirePullRequest(context);
  const sourceControl = yield* requireSourceControl(context);
  if (!Predicate.isTagged(context.step.target, "NamedPullRequest")) return yield* invalidTarget(context.step);
  return yield* sourceControl.draftReview(
    workspace,
    pullRequest,
    reviewInput(context.step, context.step.target.headSha),
    actionOrigin(context),
  );
});

const reviewerParameter = {
  id: "reviewer",
  required: true,
  source: "live",
  values: [],
} satisfies WorkflowCatalogEntry["parameters"][number];

const reviewEventParameter = {
  id: "event",
  required: true,
  source: "fixed",
  values: ["approve", "comment", "request-changes"],
} satisfies WorkflowCatalogEntry["parameters"][number];

export const sourceControlActionRow = (
  id: string,
  name: string,
  permissionProfile: WorkflowCatalogEntry["permissionProfile"],
  agentInputs: ReadonlyArray<string>,
  parameters: WorkflowCatalogEntry["parameters"] = [],
  actsOn: ReadonlyArray<string> = ["issue", "pull-request"],
) =>
  ({
    key: WorkflowCatalogKey.make(`github.${id}`),
    name,
    kind: "action",
    system: "github",
    connection: "github",
    requires: [],
    parameters,
    itemKind: null,
    actsOn,
    requiresWorkspace: true,
    permissionProfile,
    agentInputs,
    emits: [],
  }) satisfies Omit<WorkflowCatalogEntry, "workspaceSource">;

type SourceControlActionRow = ReturnType<typeof sourceControlActionRow>;

export const sourceControlEntry = (
  row: SourceControlActionRow,
  target: TargetProducer,
  execute: ActionExecutor,
  workspaceSource: WorkflowWorkspaceSource,
  tools: ReadonlyArray<EngineToolName> = [],
): ActionEntry => ({ row: { ...row, workspaceSource }, target, execute, phase: "write", tools });

const currentPullRequestEntry = (row: SourceControlActionRow, execute: ActionExecutor) =>
  sourceControlEntry(row, currentPullRequestTarget, execute, "item-else-agent");

const namedPullRequestEntry = (row: SourceControlActionRow, execute: ActionExecutor) =>
  sourceControlEntry(row, namedPullRequestTarget, execute, "agent", ["pull-request"]);

const reviewAgentInputs = ["pull_request", "review_body", "review_comments"];

export const sourceControlActionEntries = [
  sourceControlEntry(
    sourceControlActionRow(
      "open-pull-request",
      "Open a pull request",
      "full",
      ["pr_title", "pr_body"],
      [],
      ["issue"],
    ),
    newPullRequestTarget,
    openPullRequest,
    "item-else-agent",
  ),
  currentPullRequestEntry(
    sourceControlActionRow("push-to-this-pull-request", "Push to this pull request", "full", []),
    pushPullRequest,
  ),
  currentPullRequestEntry(
    sourceControlActionRow("comment-on-this-pull-request", "Comment on this pull request", "read-only", [
      "comment",
    ]),
    commentPullRequest,
  ),
  currentPullRequestEntry(
    sourceControlActionRow("request-review", "Request a review", "read-only", [], [reviewerParameter]),
    requestReview,
  ),
  namedPullRequestEntry(
    sourceControlActionRow(
      "comment-on-named-pull-request",
      "Comment on a named pull request",
      "read-only",
      ["pull_request", "comment_body"],
      [],
      ["*"],
    ),
    commentNamedPullRequest,
  ),
  namedPullRequestEntry(
    sourceControlActionRow(
      "post-review",
      "Post a review",
      "read-only",
      reviewAgentInputs,
      [reviewEventParameter],
      ["*"],
    ),
    postReview,
  ),
  namedPullRequestEntry(
    sourceControlActionRow("draft-review", "Draft a review", "read-only", reviewAgentInputs, [], ["*"]),
    draftReview,
  ),
];
