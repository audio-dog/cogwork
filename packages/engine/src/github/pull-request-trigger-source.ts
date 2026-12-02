import {
  Cause,
  keyOf,
  WorkflowAvailability,
  WorkflowCatalogKey,
  type WorkItemKey,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import { type CheckRun, isFailing, latestFailingCheckAtMillis } from "../ci";
import { providerWorkContext } from "../issue-tracker";
import type { RegisteredWorkspace, RegistryState } from "../projector";
import {
  catchUpParameter,
  catchUpSince,
  changedConditionStates,
  conditionEntryKeys,
  isolateProviderItemRead,
  liveParameter,
  type ProviderPollCheckpoint,
  parameterValue,
  providerCursorAfterRead,
  providerModifiedSinceGraceMillis,
  providerPollingStream,
  providerSubject,
  type ReportedStates,
  triggerEntry,
  type WorkspaceConditions,
  workspaceOptionReader,
  workspaceSubscriptions,
} from "../provider-trigger-source";
import {
  ConditionState,
  healthMessageOf,
  type TriggerEvent,
  type TriggerHealthReport,
  type TriggerSource,
  type TriggerSubscription,
} from "../trigger-source";
import {
  type GitHubClientService,
  type RawIssueComment,
  type RawPull,
  type RawPullDetail,
  type RawPullFile,
  type RawReview,
  type RawReviewComment,
  writeAccessReviewDecision,
} from "./client";
import { trustedBotFeedback } from "./feedback";
import { hasCogworkMarker } from "./markers";
import {
  baseDivergenceOf,
  botAllowlistFrom,
  type GitHubTargetConfig,
  sourceControlTargetFor,
} from "./source-control-target";

const checksFailedKey = WorkflowCatalogKey.make("github.pull-request-checks-failed");
const conflictsKey = WorkflowCatalogKey.make("github.pull-request-conflicts-with-base");
const reviewCommentKey = WorkflowCatalogKey.make("github.new-review-comment-from-person");
const botFindingKey = WorkflowCatalogKey.make("github.new-finding-from-bot");

export const githubPullRequestEntries = [
  triggerEntry(
    "github.pull-request-checks-failed",
    "Pull request checks failed",
    "github",
    "pull-request",
    "condition",
    [],
  ),
  triggerEntry(
    "github.pull-request-conflicts-with-base",
    "Pull request conflicts with its base",
    "github",
    "pull-request",
    "condition",
    [],
  ),
  triggerEntry(
    "github.new-review-comment-from-person",
    "New review comment from a person",
    "github",
    "pull-request",
    "occurrence",
    [catchUpParameter],
  ),
  triggerEntry(
    "github.new-finding-from-bot",
    "New finding from a bot",
    "github",
    "pull-request",
    "occurrence",
    [liveParameter("bot"), catchUpParameter],
  ),
];

const personAssociations = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);
const conditionEntries = conditionEntryKeys(githubPullRequestEntries);

interface Feedback {
  readonly id: string;
  readonly authorLogin: string;
  readonly authorAssociation: string;
  readonly authorType?: string;
  readonly body: string;
  readonly atMillis: number;
  readonly inReplyToId?: number | null;
  readonly subjectType?: "line" | "file";
}

const feedbackOf = (
  comments: ReadonlyArray<RawIssueComment>,
  reviewComments: ReadonlyArray<RawReviewComment>,
  reviews: ReadonlyArray<RawReview>,
): ReadonlyArray<Feedback> => [
  ...comments.flatMap((comment) =>
    comment.authorLogin === null
      ? []
      : [
          {
            id: `issue-${comment.id}`,
            authorLogin: comment.authorLogin,
            authorAssociation: comment.authorAssociation,
            authorType: comment.authorType,
            body: comment.body,
            atMillis: comment.createdAtMillis,
          },
        ],
  ),
  ...reviewComments.map((comment) => ({
    id: `review-comment-${comment.id}`,
    authorLogin: comment.authorLogin,
    authorAssociation: comment.authorAssociation,
    authorType: comment.authorType,
    body: comment.body,
    atMillis: comment.createdAtMillis,
    inReplyToId: comment.inReplyToId,
    subjectType: comment.subjectType,
  })),
  ...reviews.flatMap((review) =>
    review.body.length === 0
      ? []
      : [
          {
            id: `review-${review.id}`,
            authorLogin: review.authorLogin,
            authorAssociation: review.authorAssociation,
            authorType: review.authorType,
            body: review.body,
            atMillis: review.submittedAtMillis,
          },
        ],
  ),
];

const itemRef = (workspace: RegistryState["workspaces"][number], pull: RawPull): WorkItemRef =>
  WorkItemRef.cases.PullRequest.make(
    { workspace: workspace.config.id, number: pull.number },
    { disableChecks: true },
  );

const indented = (text: string) =>
  text
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");

const singleLine = (text: string) => text.replaceAll(/\s*[\r\n]+\s*/g, " ");

type JobLogExcerpts = ReadonlyMap<number, string | null>;

const jobLogLines = (check: CheckRun, logs: JobLogExcerpts) =>
  check.actionsJobId == null
    ? []
    : ["  - Log excerpt:", indented(logs.get(check.actionsJobId) ?? "unavailable")];

const checkLines = (check: CheckRun, logs: JobLogExcerpts) => [
  `- ${singleLine(check.name)}: ${check.status}, ${check.conclusion ?? "no conclusion"}, ${singleLine(check.detailsUrl ?? "no details URL")}`,
  ...(isFailing(check)
    ? [
        `  - Title: ${singleLine(check.outputTitle ?? "none")}`,
        "  - Summary:",
        indented(check.outputSummary ?? "none"),
        ...jobLogLines(check, logs),
      ]
    : []),
];

const fileLine = (file: RawPullFile) =>
  `- ${singleLine(file.path)} (${file.status}, +${file.additions} -${file.deletions})`;

const listOrNone = (lines: ReadonlyArray<string>) => (lines.length === 0 ? "none" : lines.join("\n"));

const mergeabilityOf = (mergeableState: string | null) =>
  baseDivergenceOf(mergeableState) === "conflict"
    ? `${mergeableState}, conflicts with base`
    : (mergeableState ?? "unknown");

const changedFilesSection = (files: ReadonlyArray<RawPullFile> | null) =>
  files === null ? "unavailable" : listOrNone(files.map(fileLine));

interface PullRequestFacts {
  readonly detail: RawPullDetail;
  readonly checks: ReadonlyArray<CheckRun>;
  readonly logs: JobLogExcerpts;
  readonly reviews: ReadonlyArray<RawReview>;
  readonly files: ReadonlyArray<RawPullFile> | null;
}

const pullRequestBody = ({ detail, checks, logs, reviews, files }: PullRequestFacts) =>
  [
    `# ${singleLine(detail.title)}`,
    "",
    detail.url,
    "",
    "## Description",
    detail.body ? indented(detail.body) : "none",
    "",
    "## Head and base",
    `- Head: ${detail.headRef}@${detail.headSha}`,
    `- Base: ${detail.baseRef ?? "unknown"}@${detail.baseSha ?? "unknown"}`,
    "",
    "## Mergeability",
    mergeabilityOf(detail.mergeableState),
    "",
    "## Review state",
    writeAccessReviewDecision(reviews),
    "",
    "## Checks",
    listOrNone(checks.flatMap((check) => checkLines(check, logs))),
    "",
    "## Changed files",
    changedFilesSection(files),
  ].join("\n");

const proseOf = (facts: PullRequestFacts, feedback: ReadonlyArray<Feedback>) =>
  providerWorkContext(
    pullRequestBody(facts),
    feedback.map((comment) => ({
      ...comment,
      author: comment.authorLogin,
      createdAtMillis: comment.atMillis,
    })),
  );

const changedFilesOf = (client: GitHubClientService, target: GitHubTargetConfig, pull: RawPull) =>
  pull.baseSha === undefined
    ? Effect.succeed(null)
    : client.listPullFiles(target, pull.baseSha, pull.headSha).pipe(Effect.orElseSucceed(() => null));

const failedJobLogsOf = (
  client: GitHubClientService,
  target: GitHubTargetConfig,
  checks: ReadonlyArray<CheckRun>,
) =>
  Effect.forEach(
    checks.filter(isFailing).flatMap(({ actionsJobId }) => (actionsJobId == null ? [] : [actionsJobId])),
    (jobId) =>
      client.getActionsJobLogExcerpt(target, jobId).pipe(
        Effect.orElseSucceed(() => null),
        Effect.map((excerpt) => [jobId, excerpt] as const),
      ),
    { concurrency: 1 },
  ).pipe(Effect.map((entries): JobLogExcerpts => new Map(entries)));

interface Conflict {
  readonly revision: string;
  readonly atMillis: number;
}

type SeenConflicts = ReadonlyMap<WorkItemKey, Conflict | null>;

const conflictStartOf = (seen: SeenConflicts, item: WorkItemKey, firstSeenAtMillis: number, now: number) => {
  // A daemon restart forgets which conflicts it saw; dating them now would wake every parked pull request.
  if (!seen.has(item)) return firstSeenAtMillis;
  return seen.get(item)?.atMillis ?? now;
};

const conflictObservation =
  (item: WorkItemKey, pull: RawPull, mergeableState: string | null, now: number) => (seen: SeenConflicts) => {
    const recomputing = mergeableState === null || mergeableState === "unknown";
    if (recomputing) return [seen.get(item) ?? null, seen] as const;
    const conflict =
      baseDivergenceOf(mergeableState) === "conflict"
        ? {
            revision: `conflict:${pull.headSha}:${pull.baseSha ?? "unknown"}`,
            atMillis: conflictStartOf(seen, item, pull.updatedAtMillis, now),
          }
        : null;
    return [conflict, new Map(seen).set(item, conflict)] as const;
  };

const readPull = Effect.fn("GitHubPullRequestTriggerSource.readPull")(function* (
  client: GitHubClientService,
  target: GitHubTargetConfig,
  workspace: RegistryState["workspaces"][number],
  selected: ReadonlyArray<TriggerSubscription>,
  pull: RawPull,
  now: number,
  seenConflicts: Ref.Ref<SeenConflicts>,
) {
  const [checks, detail, issueComments, reviewComments, reviews] = yield* Effect.all(
    [
      client.listCheckRuns(target, pull.headSha),
      client.getPull(target, pull.number),
      client.listTriggerComments(target, pull.number),
      client.listReviewComments(target, pull.number),
      client.listReviews(target, pull.number),
    ],
    { concurrency: 1 },
  );
  const feedback = feedbackOf(issueComments, reviewComments, reviews);
  const ref = itemRef(workspace, pull);
  const subject = providerSubject(pull.title, pull.url);
  const failed = checks
    .filter(isFailing)
    .map(({ name, conclusion }) => `${name}:${conclusion}`)
    .toSorted();
  const conflict = selected.some(({ entry }) => entry === conflictsKey)
    ? yield* Ref.modify(seenConflicts, conflictObservation(keyOf(ref), pull, detail.mergeableState, now))
    : null;
  const conditions: ConditionState["conditions"] = [
    ...(selected.some(({ entry }) => entry === checksFailedKey) && failed.length > 0
      ? [
          {
            entry: checksFailedKey,
            parameters: [],
            revision: `checks:${pull.headSha}:${failed.join(",")}`,
            cause: Cause.cases.Unknown.make({}),
            atMillis: latestFailingCheckAtMillis(checks) ?? pull.updatedAtMillis,
          },
        ]
      : []),
    ...(conflict === null
      ? []
      : [{ entry: conflictsKey, parameters: [], cause: Cause.cases.Unknown.make({}), ...conflict }]),
  ];
  const occurrenceEventsOf = (subscription: TriggerSubscription): ReadonlyArray<TriggerEvent> => {
    const cutoff = catchUpSince(subscription.parameters, subscription.catchUp?.since ?? now, now);
    if (subscription.entry === reviewCommentKey) {
      return feedback
        .filter(
          (comment) =>
            comment.atMillis > cutoff &&
            comment.authorType !== "Bot" &&
            !target.botAllowlist.has(comment.authorLogin) &&
            personAssociations.has(comment.authorAssociation) &&
            !hasCogworkMarker(comment.body),
        )
        .map(
          (comment) =>
            ({
              key: ref,
              revision: comment.id,
              cause: Cause.cases.Person.make({}),
              atMillis: comment.atMillis,
              entry: reviewCommentKey,
              workspace: workspace.config.id,
              target: { workflow: subscription.workflow, trigger: subscription.trigger },
              subject,
            }) satisfies TriggerEvent,
        );
    }
    if (subscription.entry !== botFindingKey) return [];
    const bot = parameterValue(subscription.parameters, "bot");
    const allowlist = bot ? botAllowlistFrom([bot]) : new Map();
    return trustedBotFeedback(feedback, allowlist)
      .filter((comment) => comment.atMillis > cutoff)
      .map(
        (comment) =>
          ({
            key: ref,
            revision: comment.id,
            cause: Cause.cases.Unknown.make({}),
            atMillis: comment.atMillis,
            entry: botFindingKey,
            workspace: workspace.config.id,
            target: { workflow: subscription.workflow, trigger: subscription.trigger },
            parameters: [{ id: "bot", value: bot ?? "" }],
            subject,
          }) satisfies TriggerEvent,
      );
  };
  const occurrenceEvents = selected.flatMap(occurrenceEventsOf);
  if (conditions.length === 0 && occurrenceEvents.length === 0) return [];
  const [files, logs] = yield* Effect.all(
    [changedFilesOf(client, target, pull), failedJobLogsOf(client, target, checks)],
    { concurrency: 1 },
  );
  const workContext = proseOf({ detail, checks, logs, reviews, files }, feedback);
  const pullRequest = {
    author: pull.authorLogin,
    headRef: pull.headRef,
    closingIssueNumbers: pull.closingIssueNumbers,
  };
  const state = ConditionState.make({
    key: ref,
    workspace: workspace.config.id,
    conditions,
    filters: [],
    subject,
    workContext,
    assignees: [],
    pullRequest,
  });
  return [{ state, events: occurrenceEvents.map((event) => ({ ...event, workContext, pullRequest })) }];
});

const readWorkspace = Effect.fn("GitHubPullRequestTriggerSource.readWorkspace")(function* (
  client: GitHubClientService,
  cursor: number | undefined,
  subscriptions: ReadonlyArray<TriggerSubscription>,
  workspace: RegistryState["workspaces"][number],
  now: number,
  seenConflicts: Ref.Ref<SeenConflicts>,
) {
  const workspaceId = workspace.config.id;
  const selected = workspaceSubscriptions(workspaceId, subscriptions);
  const target = selected.length > 0 ? sourceControlTargetFor(workspace) : null;
  if (!target) {
    const conditions: WorkspaceConditions = { workspace: workspaceId, states: [], unread: new Set() };
    return { events: [], conditions, cursor: cursor ?? 0, failures: [], workspace: workspaceId };
  }
  const actorLogin = yield* client.authenticatedLogin(target);
  const since = cursor === undefined ? 0 : Math.max(0, cursor - providerModifiedSinceGraceMillis);
  const isTrustedPull = ({ authorAssociation, authorLogin }: RawPull) =>
    authorLogin === actorLogin || personAssociations.has(authorAssociation);
  const trustedPulls = (yield* client.listPulls(target)).filter(isTrustedPull);
  const observesCondition = selected.some(({ entry }) => conditionEntries.has(entry));
  const pulls =
    cursor === undefined || observesCondition
      ? trustedPulls
      : trustedPulls.filter(({ updatedAtMillis }) => updatedAtMillis >= since);
  const [observed, failures] = Arr.separate(
    yield* Effect.forEach(
      pulls,
      (pull) =>
        isolateProviderItemRead(
          { source: "github", workspace: workspaceId, item: `pull request #${pull.number}` },
          readPull(client, target, workspace, selected, pull, now, seenConflicts),
        ),
      { concurrency: 1 },
    ),
  );
  const observations = observed.flat();
  const failedItems = new Set(failures.map(({ item }) => item));
  const conditions: WorkspaceConditions = {
    workspace: workspaceId,
    states: observations.flatMap(({ state }) => (state.conditions.length > 0 ? [state] : [])),
    unread: new Set(
      pulls
        .filter(({ number }) => failedItems.has(`pull request #${number}`))
        .map((pull) => keyOf(itemRef(workspace, pull))),
    ),
  };
  return {
    events: observations.flatMap(({ events }) => events),
    conditions,
    cursor: failures.length === 0 ? providerCursorAfterRead(cursor, now) : (cursor ?? 0),
    failures: failures.map(({ message }) => message),
    workspace: workspaceId,
  };
});

const read = Effect.fn("GitHubPullRequestTriggerSource.read")(function* (
  client: GitHubClientService,
  registry: Effect.Effect<RegistryState>,
  subscriptions: ReadonlyArray<TriggerSubscription>,
  checkpoint: ProviderPollCheckpoint<number>,
  seenConflicts: Ref.Ref<SeenConflicts>,
  reported: Ref.Ref<ReportedStates>,
  reportHealth: TriggerHealthReport | undefined,
) {
  const now = yield* Clock.currentTimeMillis;
  const state = yield* registry;
  const reads = yield* Effect.forEach(
    state.workspaces,
    (workspace) =>
      readWorkspace(
        client,
        checkpoint.cursors.get(workspace.config.id),
        subscriptions,
        workspace,
        now,
        seenConflicts,
      ),
    { concurrency: 1 },
  );
  const failures = reads.flatMap(({ failures }) => failures);
  yield* reportHealth?.(healthMessageOf(failures)) ?? Effect.void;
  const changed = yield* changedConditionStates(
    reported,
    reads.map(({ conditions }) => conditions),
  );
  return {
    events: [...changed, ...reads.flatMap(({ events }) => events)],
    cursors: new Map([
      ...checkpoint.cursors,
      ...reads.map(({ workspace, cursor }) => [workspace, cursor] as const),
    ]),
  };
});

const configuredBots = ({ config }: RegisteredWorkspace) =>
  config.sourceControl?.botAllowlist ??
  (config.issueTracker.type === "github" ? config.issueTracker.botAllowlist : undefined) ??
  [];

export const githubPullRequestTriggerSourceOf = (
  client: GitHubClientService,
  registry: Effect.Effect<RegistryState>,
): TriggerSource => {
  const pollingStream = providerPollingStream<number, ConditionState | TriggerEvent>("github");
  const seenConflicts = Ref.makeUnsafe<SeenConflicts>(new Map());
  return {
    id: "github",
    entries: githubPullRequestEntries,
    availability: () => Effect.succeed(WorkflowAvailability.cases.Available.make({})),
    options: [
      {
        system: "github",
        readers: {
          bot: workspaceOptionReader("github", registry, (workspace) =>
            Effect.succeed(configuredBots(workspace)),
          ),
        },
      },
    ],
    observe: (subscriptions, _readPort, reportHealth) =>
      Stream.unwrap(
        Effect.map(Ref.make<ReportedStates>(new Map()), (reported) =>
          pollingStream((checkpoint) =>
            read(client, registry, subscriptions, checkpoint, seenConflicts, reported, reportHealth),
          ),
        ),
      ),
  };
};
