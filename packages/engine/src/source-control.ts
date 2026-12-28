import type {
  PrSummary,
  ReadyToMergeItem,
  StackedOn,
  TrackerItem,
  WorkflowActionArtifact,
  WorkflowActionOrigin,
  WorkflowReviewComment,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

import { IssueTrackerError } from "./issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import type { RequestCaller } from "./request-budget";
import type { ReadFreshness } from "./shared-read";
import type { TriggerSource } from "./triggers/trigger-source";
import type { WorkflowCatalogContribution } from "./workflow-catalog";

export type PrSignals = PrSummary & { readonly draft: boolean };

export interface OpenPullRequestInput {
  readonly headBranch: string;
  readonly baseBranch: string;
  readonly title: string;
  readonly body: string;
}

export interface OpenedPullRequest {
  readonly number: number;
  readonly url: string;
}

export interface ResolvedPullRequest extends OpenedPullRequest {
  readonly headBranch: string;
  readonly baseBranch: string;
}

export interface PullRequestStack {
  readonly number: number;
  readonly position: number;
  readonly size: number;
}

export interface RequestBudget {
  readonly remaining: number;
  readonly resetAt: string;
}

export interface OpenPullRequest {
  readonly number: number;
  readonly headBranch: string;
  readonly baseBranch: string;
  readonly draft: boolean;
  readonly author: string;
  readonly byConnectedAccount: boolean;
  readonly trustedAuthor: boolean;
  readonly closingIssueNumbers: ReadonlyArray<number>;
  readonly sameRepositoryHead: boolean;
  readonly stack: PullRequestStack | null;
}

interface PullRequestBranches {
  readonly headBranch: string;
  readonly baseBranch: string;
}

export type PullRequestState =
  | (PullRequestBranches & { readonly state: "open" | "closed" })
  | (PullRequestBranches & {
      readonly state: "merged";
      readonly mergeCommit: string;
      readonly mergedAtMillis: number;
    });

export interface PullRequestBelow {
  readonly pullRequest: number;
  readonly below: PullRequestState;
}

export interface PullRequestChangedFile {
  readonly path: string;
  readonly status: string;
  readonly additions: number;
  readonly deletions: number;
  readonly changes: number;
  readonly patch: string | null;
}

export interface PullRequestComment {
  readonly author: string;
  readonly body: string;
  readonly path: string | null;
  readonly line: number | null;
}

export interface PullRequestContext extends ResolvedPullRequest {
  readonly headSha: string;
  readonly title: string;
  readonly description: string;
  readonly diff: string;
  readonly changedFiles: ReadonlyArray<PullRequestChangedFile>;
  readonly comments: ReadonlyArray<PullRequestComment>;
}

export type PullRequestReviewEvent = "approve" | "comment" | "request-changes";

export interface PullRequestReviewInput {
  readonly body: string;
  readonly comments: ReadonlyArray<WorkflowReviewComment>;
  readonly commitId: string;
}

export interface WorkflowPullRequestInput extends OpenPullRequestInput {
  readonly origin: WorkflowActionOrigin;
}

export interface StackedOnRecord {
  readonly item: Extract<TrackerItem, { readonly _tag: "Issue" }>;
  readonly stackedOn: StackedOn;
  readonly closedAtMillis: number | null;
  readonly mergedAtMillis: number | null;
}

export interface SourceControlProviderService {
  readonly triggerSourcesOf?: () => ReadonlyArray<TriggerSource>;
  readonly workflowCatalogContribution: WorkflowCatalogContribution;
  readonly readyToMerge: (
    workspace: RegisteredWorkspace,
    artifacts: ReadonlyArray<WorkflowActionArtifact>,
  ) => Effect.Effect<ReadonlyArray<ReadyToMergeItem>, IssueTrackerError, RequestCaller>;
  readonly openPullRequestBranches: (
    workspace: RegisteredWorkspace,
    freshness: ReadFreshness,
  ) => Effect.Effect<ReadonlyArray<string>, IssueTrackerError, RequestCaller>;
  readonly openPullRequests: (
    workspace: RegisteredWorkspace,
  ) => Effect.Effect<ReadonlyArray<OpenPullRequest>, IssueTrackerError, RequestCaller>;
  readonly requestBudget: (
    workspace: RegisteredWorkspace,
  ) => Effect.Effect<RequestBudget, IssueTrackerError, RequestCaller>;
  readonly placeInStack: (
    workspace: RegisteredWorkspace,
    below: number | null,
    pullRequests: ReadonlyArray<number>,
  ) => Effect.Effect<number, IssueTrackerError, RequestCaller>;
  readonly unstack: (
    workspace: RegisteredWorkspace,
    stack: number,
  ) => Effect.Effect<void, IssueTrackerError, RequestCaller>;
  readonly changePullRequestBase: (
    workspace: RegisteredWorkspace,
    number: number,
    base: string,
  ) => Effect.Effect<void, IssueTrackerError, RequestCaller>;
  readonly pullRequestStates: (
    workspace: RegisteredWorkspace,
    numbers: ReadonlyArray<number>,
  ) => Effect.Effect<ReadonlyMap<number, PullRequestState>, IssueTrackerError, RequestCaller>;
  readonly pullRequestBelow: (
    workspace: RegisteredWorkspace,
    pull: { readonly number: number; readonly stack: PullRequestStack | null },
  ) => Effect.Effect<PullRequestBelow | null, IssueTrackerError, RequestCaller>;
  readonly resolvePullRequest: (
    workspace: RegisteredWorkspace,
    item: WorkItemRef,
  ) => Effect.Effect<ResolvedPullRequest | null, IssueTrackerError, RequestCaller>;
  readonly readPullRequest: (
    workspace: RegisteredWorkspace,
    reference: string,
  ) => Effect.Effect<PullRequestContext | null, IssueTrackerError, RequestCaller>;
  readonly openWorkflowPullRequest: (
    workspace: RegisteredWorkspace,
    input: WorkflowPullRequestInput,
  ) => Effect.Effect<WorkflowActionArtifact, IssueTrackerError, RequestCaller>;
  readonly recordPullRequestPush: (
    workspace: RegisteredWorkspace,
    pullRequest: ResolvedPullRequest,
    origin: WorkflowActionOrigin,
  ) => Effect.Effect<WorkflowActionArtifact, IssueTrackerError, RequestCaller>;
  readonly commentPullRequest: (
    workspace: RegisteredWorkspace,
    pullRequest: ResolvedPullRequest,
    body: string,
    origin: WorkflowActionOrigin,
  ) => Effect.Effect<WorkflowActionArtifact, IssueTrackerError, RequestCaller>;
  readonly requestReview: (
    workspace: RegisteredWorkspace,
    pullRequest: ResolvedPullRequest,
    reviewer: string,
    origin: WorkflowActionOrigin,
  ) => Effect.Effect<WorkflowActionArtifact, IssueTrackerError, RequestCaller>;
  readonly commentNamedPullRequest: (
    workspace: RegisteredWorkspace,
    pullRequest: ResolvedPullRequest,
    body: string,
    origin: WorkflowActionOrigin,
  ) => Effect.Effect<WorkflowActionArtifact, IssueTrackerError, RequestCaller>;
  readonly postReview: (
    workspace: RegisteredWorkspace,
    pullRequest: ResolvedPullRequest,
    event: PullRequestReviewEvent,
    input: PullRequestReviewInput,
    origin: WorkflowActionOrigin,
  ) => Effect.Effect<WorkflowActionArtifact, IssueTrackerError, RequestCaller>;
  readonly draftReview: (
    workspace: RegisteredWorkspace,
    pullRequest: ResolvedPullRequest,
    input: PullRequestReviewInput,
    origin: WorkflowActionOrigin,
  ) => Effect.Effect<WorkflowActionArtifact, IssueTrackerError, RequestCaller>;
  readonly closePullRequest: (
    workspace: RegisteredWorkspace,
    pullRequest: ResolvedPullRequest,
    comment: string,
  ) => Effect.Effect<void, IssueTrackerError, RequestCaller>;
  readonly deleteRemoteBranch: (
    workspace: RegisteredWorkspace,
    branch: string,
  ) => Effect.Effect<void, IssueTrackerError, RequestCaller>;
}

export class SourceControlProvider extends Context.Service<
  SourceControlProvider,
  SourceControlProviderService
>()("@cogwork/engine/source-control/SourceControlProvider") {}

const unavailable = () =>
  Effect.fail(
    new IssueTrackerError({
      reason: "unavailable",
      retryable: false,
      message: "source control provider is not configured",
    }),
  );

export const emptyService: SourceControlProviderService = {
  workflowCatalogContribution: { entries: [], templates: [] },
  readyToMerge: () => Effect.succeed([]),
  openPullRequestBranches: () => Effect.succeed([]),
  openPullRequests: () => Effect.succeed([]),
  requestBudget: unavailable,
  placeInStack: unavailable,
  unstack: unavailable,
  changePullRequestBase: unavailable,
  pullRequestStates: unavailable,
  pullRequestBelow: () => Effect.succeed(null),
  resolvePullRequest: () => Effect.succeed(null),
  readPullRequest: () => Effect.succeed(null),
  openWorkflowPullRequest: unavailable,
  recordPullRequestPush: unavailable,
  commentPullRequest: unavailable,
  requestReview: unavailable,
  commentNamedPullRequest: unavailable,
  postReview: unavailable,
  draftReview: unavailable,
  closePullRequest: unavailable,
  deleteRemoteBranch: unavailable,
};
