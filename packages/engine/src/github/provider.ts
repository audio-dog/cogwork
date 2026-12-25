import {
  type PrReviewStatus,
  WorkflowActionArtifact,
  type WorkflowActionOrigin,
  type WorkItem,
  WorkItemId,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

import { checkState } from "../ci";
import { IssueTrackerError } from "../issue-tracker";
import type { RegisteredWorkspace, RegistryState } from "../projector";
import { workspaceOptionReader } from "../provider-trigger-source";
import { WorkspaceRegistry } from "../registry-service";
import {
  type PrSignals,
  type PullRequestContext,
  type PullRequestReviewEvent,
  type PullRequestReviewInput,
  type ResolvedPullRequest,
  SourceControlProvider,
  type SourceControlProviderService,
} from "../source-control";
import { sourceControlActionEntries } from "../workflow-actions-source-control";
import type { WorkflowCatalogContribution } from "../workflow-catalog";
import { pullClosesWorkItem, pullMatchesLinkKey } from "../worktree-link-key";
import { branchName } from "../worktree-naming";
import {
  GitHubClient,
  type GitHubClientService,
  type GitHubRepoRef,
  type RawPull,
  type ReviewDecision,
  trustedAuthor,
  writeAccessReviewDecision,
} from "./client";
import { wireCodec } from "./markers";
import { slackReviewTemplate } from "./provider-slack-review-template";
import { baseBranchOf, openPullRequestsOf, sameRepositoryHead, placeInStackOf } from "./provider-stacks";
import { pullRequestBelowOf } from "./pull-request-behind-merged";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import {
  baseDivergenceOf,
  sourceControlTarget,
  type GitHubTargetConfig,
  sourceControlTargetFor,
} from "./source-control-target";

export const githubSourceControlActionEntries = sourceControlActionEntries.map(({ row }) => row);

interface GitHubTarget extends GitHubTargetConfig {
  readonly actorLogin: string;
}

export const prReview = (pull: RawPull, decision: ReviewDecision): PrReviewStatus => {
  if (pull.draft) return "pending";
  if (decision === "changes-requested") return "changes-requested";
  if (decision === "approved") return "ready";
  return "pending";
};

const pullNumberFromUrl = (url: string) => {
  const value = url.match(/\/pull\/(\d+)(?:$|[?#])/i)?.[1];
  return value === undefined ? null : Number.parseInt(value, 10);
};

export const readyToMergeArtifact = (pull: RawPull, artifacts: ReadonlyArray<WorkflowActionArtifact>) =>
  artifacts.find(
    (artifact) => artifact.kind === "PullRequestOpened" && pullNumberFromUrl(artifact.url) === pull.number,
  ) ?? null;

export const isReadyToMerge = (signals: PrSignals) =>
  !signals.draft &&
  signals.checks === "passing" &&
  signals.baseDivergence !== "conflict" &&
  signals.review === "ready";

const make = (
  client: GitHubClientService,
  registry: Effect.Effect<RegistryState>,
): SourceControlProviderService => {
  const authenticatedTarget = Effect.fn("github.authenticatedSourceControlTarget")(function* (
    target: GitHubTargetConfig,
  ) {
    const actorLogin = yield* client.authenticatedLogin(target);
    return { ...target, actorLogin } satisfies GitHubTarget;
  });

  const observePr = Effect.fn("github.observePr")(function* (target: GitHubTarget, pull: RawPull) {
    const [checks, reviews, mergeableState] = yield* Effect.all(
      [
        client.listCheckRuns(target, pull.headSha),
        client.listReviews(target, pull.number),
        client.pullMergeableState(target, pull.number),
      ],
      { concurrency: 1 },
    );
    const decision = yield* writeAccessReviewDecision(
      trustedAuthor(client, target, target.actorLogin),
      reviews,
    );
    return {
      number: pull.number,
      url: pull.url,
      review: prReview(pull, decision),
      checks: checkState(checks),
      baseDivergence: baseDivergenceOf(mergeableState),
      waitingSinceMillis: pull.updatedAtMillis,
      draft: pull.draft,
    } satisfies PrSignals;
  });

  // The final key is the PR number: the higher number is the newer PR, since GitHub numbers them in
  // creation order.
  const rank = (target: GitHubTarget, item: WorkItem, branch: string, pull: RawPull) =>
    [
      sameRepositoryHead(target, pull) ? 1 : 0,
      pull.draft ? 0 : 1,
      pullClosesWorkItem(item.id, pull) ? 1 : 0,
      pull.headRef === branch ? 1 : 0,
      pull.authorLogin === target.actorLogin ? 1 : 0,
      pull.number,
    ] as const;

  const outranks = (target: GitHubTarget, item: WorkItem, branch: string, a: RawPull, b: RawPull) => {
    const [aSameRepository, aNonDraft, aClosing, aExact, aBot, aNumber] = rank(target, item, branch, a);
    const [bSameRepository, bNonDraft, bClosing, bExact, bBot, bNumber] = rank(target, item, branch, b);
    if (aSameRepository !== bSameRepository) return aSameRepository > bSameRepository;
    if (aNonDraft !== bNonDraft) return aNonDraft > bNonDraft;
    if (aClosing !== bClosing) return aClosing > bClosing;
    if (aExact !== bExact) return aExact > bExact;
    if (aBot !== bBot) return aBot > bBot;
    return aNumber > bNumber;
  };

  const linkedPull = (target: GitHubTarget, item: WorkItem, trusted: ReadonlyArray<RawPull>) => {
    const branch = branchName(item);
    const better = (best: RawPull | null, pull: RawPull) => {
      if (!pullMatchesLinkKey(item.id, pull)) return best;
      if (best === null) return pull;
      return outranks(target, item, branch, pull, best) ? pull : best;
    };
    return trusted.reduce<RawPull | null>(better, null);
  };

  // The pulls the daemon trusts to act on: those it authored or that a write-access account opened.
  const trustedPulls = Effect.fn("github.trustedPulls")(function* (target: GitHubTarget) {
    const pulls = yield* client.listPulls(target);
    return yield* Effect.filter(pulls, trustedAuthor(client, target, target.actorLogin));
  });

  const writeMarker = (writeKey: string) =>
    wireCodec.encode({ name: "write", pairs: `key=${encodeURIComponent(writeKey)}` });

  const carriesWriteKey = (body: string, writeKey: string) =>
    wireCodec
      .scan(body)
      .some(({ name, pairs }) => name === "write" && pairs === `key=${encodeURIComponent(writeKey)}`);

  const workflowMarkedBody = (body: string, writeKey: string) =>
    [body.trim(), writeMarker(writeKey)].filter((part) => part.length > 0).join("\n\n");

  const workflowArtifact = (
    kind: WorkflowActionArtifact["kind"],
    workspace: RegisteredWorkspace,
    pullRequest: ResolvedPullRequest,
    origin: WorkflowActionOrigin,
  ) =>
    WorkflowActionArtifact.make({
      kind,
      workspace: workspace.config.id,
      issue: WorkItemId.make(`#${pullRequest.number}`),
      url: pullRequest.url,
      origin,
    });

  const resolvedPull = (workspace: RegisteredWorkspace, pull: RawPull): ResolvedPullRequest => ({
    number: pull.number,
    url: pull.url,
    headBranch: pull.headRef,
    baseBranch: baseBranchOf(workspace, pull),
  });

  const pullNumberFromReference = (
    workspace: RegisteredWorkspace,
    target: GitHubRepoRef,
    reference: string,
  ) => {
    const prefix = `${workspace.config.id}:`;
    const raw = reference.startsWith(prefix) ? reference.slice(prefix.length) : reference;
    const numeric = /^#?(\d+)$/.exec(raw)?.[1];
    if (numeric) return Option.some(Number(numeric));
    if (!URL.canParse(raw)) return Option.none<number>();
    const url = new URL(raw);
    const match = /^\/([^/]+)\/([^/]+)\/pull\/(\d+)\/?$/.exec(url.pathname);
    const sameRepository =
      url.origin === "https://github.com" &&
      match?.[1]?.toLowerCase() === target.owner.toLowerCase() &&
      match?.[2]?.toLowerCase() === target.name.toLowerCase();
    return sameRepository && match?.[3] ? Option.some(Number(match[3])) : Option.none<number>();
  };

  const pullRequestContext = Effect.fn("github.pullRequestContext")(function* (
    workspace: RegisteredWorkspace,
    target: GitHubTargetConfig,
    number: number,
  ) {
    const pull = yield* client.getPull(target, number);
    if (!pull.baseSha) {
      return yield* new IssueTrackerError({
        reason: "unavailable",
        retryable: true,
        message: `Pull request #${number} has no base commit`,
      });
    }
    const [diff, changedFiles, issueComments, reviewComments, reviews] = yield* Effect.all(
      [
        client.getPullDiff(target, pull.baseSha, pull.headSha),
        client.listPullFiles(target, pull.baseSha, pull.headSha),
        client.listAllComments(target, number),
        client.listReviewComments(target, number),
        client.listReviews(target, number),
      ],
      { concurrency: 1 },
    );
    const comments = [
      ...issueComments.map(({ authorLogin, body }) => ({
        author: authorLogin ?? "unknown",
        body,
        path: null,
        line: null,
      })),
      ...reviews.flatMap(({ authorLogin, body }) =>
        body ? [{ author: authorLogin, body, path: null, line: null }] : [],
      ),
      ...reviewComments.map(({ authorLogin, body, path, line }) => ({
        author: authorLogin,
        body,
        path: path ?? null,
        line: line ?? null,
      })),
    ];
    return {
      number: pull.number,
      url: pull.url,
      headBranch: pull.headRef,
      baseBranch: baseBranchOf(workspace, pull),
      headSha: pull.headSha,
      title: pull.title,
      description: pull.body,
      diff,
      changedFiles,
      comments,
    } satisfies PullRequestContext;
  });

  const readPullRequest = Effect.fn("github.readPullRequest")(function* (
    workspace: RegisteredWorkspace,
    reference: string,
  ) {
    const target = yield* sourceControlTarget(workspace);
    const number = pullNumberFromReference(workspace, target, reference.trim());
    return Option.isSome(number) ? yield* pullRequestContext(workspace, target, number.value) : null;
  });

  const pullForItem = (target: GitHubTarget, item: WorkItemRef, pulls: ReadonlyArray<RawPull>) =>
    WorkItemRef.match(item, {
      Issue: ({ id }) =>
        linkedPull(
          target,
          { id, title: "" },
          pulls.filter(({ authorLogin }) => authorLogin === target.actorLogin),
        ),
      PullRequest: ({ number }) => pulls.find((pull) => pull.number === number) ?? null,
      GranolaNote: () => null,
      SlackMessage: () => null,
      SlackConversation: () => null,
      ScheduleInstant: () => null,
      FanOutChild: () => null,
    });

  const resolvePullRequest = Effect.fn("github.resolvePullRequest")(function* (
    workspace: RegisteredWorkspace,
    item: WorkItemRef,
  ) {
    const configuredTarget = yield* sourceControlTarget(workspace);
    const target = yield* authenticatedTarget(configuredTarget);
    const pulls = (yield* trustedPulls(target)).filter((pull) => sameRepositoryHead(target, pull));
    const pull = pullForItem(target, item, pulls);
    return pull ? resolvedPull(workspace, pull) : null;
  });

  const commentsCarry = (target: GitHubTarget, pullNumber: number, writeKey: string) =>
    client
      .listAllComments(target, pullNumber)
      .pipe(
        Effect.map((comments) =>
          comments.some(
            ({ authorLogin, body }) => authorLogin === target.actorLogin && carriesWriteKey(body, writeKey),
          ),
        ),
      );

  const reviewsCarry = (target: GitHubTarget, pullNumber: number, writeKey: string) =>
    client
      .listReviews(target, pullNumber)
      .pipe(
        Effect.map((reviews) =>
          reviews.some(
            ({ authorLogin, body }) => authorLogin === target.actorLogin && carriesWriteKey(body, writeKey),
          ),
        ),
      );

  const reviewEvents = {
    approve: "APPROVE",
    comment: "COMMENT",
    "request-changes": "REQUEST_CHANGES",
  } as const satisfies Record<PullRequestReviewEvent, "APPROVE" | "COMMENT" | "REQUEST_CHANGES">;

  const writeReview = Effect.fn("github.writeReview")(function* (
    workspace: RegisteredWorkspace,
    pullRequest: ResolvedPullRequest,
    event: PullRequestReviewEvent | null,
    input: PullRequestReviewInput,
    origin: WorkflowActionOrigin,
  ) {
    const target = yield* sourceControlTarget(workspace).pipe(Effect.flatMap(authenticatedTarget));
    if (!(yield* reviewsCarry(target, pullRequest.number, origin.writeKey))) {
      yield* client.createReview(target, pullRequest.number, {
        commitId: input.commitId,
        body: workflowMarkedBody(input.body, origin.writeKey),
        comments: input.comments,
        event: event === null ? null : reviewEvents[event],
      });
    }
    return workflowArtifact("PullRequestUpdated", workspace, pullRequest, origin);
  });

  const writePullRequestComment = Effect.fn("github.writePullRequestComment")(function* (
    workspace: RegisteredWorkspace,
    pullRequest: ResolvedPullRequest,
    body: string,
    origin: WorkflowActionOrigin,
  ) {
    const target = yield* sourceControlTarget(workspace).pipe(Effect.flatMap(authenticatedTarget));
    if (!(yield* commentsCarry(target, pullRequest.number, origin.writeKey))) {
      yield* client.createComment(target, pullRequest.number, workflowMarkedBody(body, origin.writeKey));
    }
    return workflowArtifact("PullRequestUpdated", workspace, pullRequest, origin);
  });

  const collaborators = (workspace: RegisteredWorkspace) => {
    const target = sourceControlTargetFor(workspace);
    return target ? client.listCollaborators(target) : Effect.succeed([]);
  };

  const reviewer = workspaceOptionReader("github", registry, collaborators);

  const contribution: WorkflowCatalogContribution = {
    entries: [],
    templates: [slackReviewTemplate],
    options: [{ system: "github", readers: { reviewer } }],
  };

  const readyToMerge = Effect.fn("github.readyToMerge")(function* (
    workspace: RegisteredWorkspace,
    artifacts: ReadonlyArray<WorkflowActionArtifact>,
  ) {
    const configuredTarget = sourceControlTargetFor(workspace);
    if (!configuredTarget) return [];
    const target = yield* authenticatedTarget(configuredTarget);
    const opened = (yield* client.listPulls(target)).flatMap((pull) =>
      Option.fromNullishOr(readyToMergeArtifact(pull, artifacts)).pipe(
        Option.map((artifact) => ({ pull, artifact })),
        Option.toArray,
      ),
    );
    const observed = yield* Effect.forEach(
      opened,
      ({ pull, artifact }) =>
        observePr(target, pull).pipe(Effect.map((signals) => ({ pull, artifact, signals }))),
      { concurrency: 1 },
    );
    return observed
      .filter(({ signals }) => isReadyToMerge(signals))
      .map(({ pull, artifact, signals }) => ({
        id: artifact.issue,
        title: pull.title ?? `Pull request #${pull.number}`,
        url: pull.url,
        pr: {
          number: signals.number,
          url: signals.url,
          checks: signals.checks,
          review: signals.review,
          baseDivergence: signals.baseDivergence,
          waitingSinceMillis: signals.waitingSinceMillis,
        },
      }));
  });

  const openPullRequests = openPullRequestsOf(client);

  const openPullRequestBranches = (workspace: RegisteredWorkspace) =>
    sourceControlTargetFor(workspace) === null
      ? Effect.succeed([])
      : openPullRequests(workspace).pipe(Effect.map((pulls) => pulls.map(({ headBranch }) => headBranch)));

  return {
    triggerSourcesOf: () => [githubPullRequestTriggerSourceOf(client, registry)],
    workflowCatalogContribution: contribution,
    readyToMerge,
    openPullRequestBranches,
    openPullRequests,
    requestBudget: Effect.fn("github.requestBudget")(function* (workspace) {
      return yield* client.requestBudget(yield* sourceControlTarget(workspace));
    }),
    placeInStack: placeInStackOf(client),
    unstack: Effect.fn("github.unstack")(function* (workspace, stack) {
      yield* client.unstack(yield* sourceControlTarget(workspace), stack);
    }),
    changePullRequestBase: Effect.fn("github.changePullRequestBase")(function* (workspace, number, base) {
      yield* client.updatePullBase(yield* sourceControlTarget(workspace), number, base);
    }),
    pullRequestStates: Effect.fn("github.pullRequestStates")(function* (workspace, numbers) {
      return yield* client.getPullStates(yield* sourceControlTarget(workspace), numbers);
    }),
    pullRequestBelow: Effect.fn("github.pullRequestBelow")(function* (workspace, pull) {
      const below = yield* pullRequestBelowOf(client, yield* sourceControlTarget(workspace), pull);
      return Option.getOrNull(below);
    }),
    resolvePullRequest,
    readPullRequest,
    openWorkflowPullRequest: (workspace, input) =>
      Effect.gen(function* () {
        const configuredTarget = yield* sourceControlTarget(workspace);
        const target = yield* authenticatedTarget(configuredTarget);
        const existing = yield* client
          .listPulls(target, input.headBranch)
          .pipe(
            Effect.map(
              (pulls) =>
                pulls.find(
                  (pull) =>
                    pull.headRef === input.headBranch &&
                    pull.baseRef === input.baseBranch &&
                    pull.authorLogin === target.actorLogin &&
                    sameRepositoryHead(target, pull),
                ) ?? null,
            ),
          );
        const opened = existing
          ? resolvedPull(workspace, existing)
          : {
              ...(yield* client.createPull(target, {
                ...input,
                body: workflowMarkedBody(input.body, input.origin.writeKey),
              })),
              headBranch: input.headBranch,
              baseBranch: input.baseBranch,
            };
        return workflowArtifact("PullRequestOpened", workspace, opened, input.origin);
      }),
    recordPullRequestPush: (workspace, pullRequest, origin) =>
      Effect.succeed(workflowArtifact("PullRequestUpdated", workspace, pullRequest, origin)),
    commentPullRequest: writePullRequestComment,
    requestReview: (workspace, pullRequest, reviewer, origin) =>
      Effect.gen(function* () {
        const target = yield* sourceControlTarget(workspace).pipe(Effect.flatMap(authenticatedTarget));
        const requested = yield* client.listRequestedReviewers(target, pullRequest.number);
        if (!requested.includes(reviewer)) {
          yield* client.requestReview(target, pullRequest.number, reviewer);
        }
        return workflowArtifact("PullRequestUpdated", workspace, pullRequest, origin);
      }),
    commentNamedPullRequest: writePullRequestComment,
    postReview: (workspace, pullRequest, event, input, origin) =>
      writeReview(workspace, pullRequest, event, input, origin),
    draftReview: (workspace, pullRequest, input, origin) =>
      writeReview(workspace, pullRequest, null, input, origin),
    closePullRequest: Effect.fn("github.closePullRequest")(function* (workspace, pullRequest, comment) {
      const target = yield* sourceControlTarget(workspace);
      yield* client.createComment(target, pullRequest.number, comment);
      yield* client.closeIssue(target, pullRequest.number);
    }),
    deleteRemoteBranch: Effect.fn("github.deleteRemoteBranch")(function* (workspace, branch) {
      yield* client.deleteBranch(yield* sourceControlTarget(workspace), branch);
    }),
  };
};

export const layer = Layer.effect(
  SourceControlProvider,
  Effect.gen(function* () {
    const client = yield* GitHubClient;
    const registry = yield* WorkspaceRegistry;
    return make(client, registry.state);
  }),
);
