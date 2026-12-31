import { Cause, keyOf, WorkflowAvailability, WorkflowCatalogKey, WorkItemRef } from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as HashMap from "effect/HashMap";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import type { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { RegisteredWorkspace, RegistryState } from "../projector";
import { RequestCaller } from "../request-budget";
import {
  itemReportOf,
  providerPollingStream,
  type WorkspaceConditions,
} from "../triggers/provider-polling-stream";
import {
  catchUpParameter,
  catchUpSince,
  conditionEntryKeys,
  isolateProviderItemRead,
  liveParameter,
  parameterValue,
  providerCursorAfterRead,
  providerModifiedSinceGraceMillis,
  providerSubject,
  sourceFailure,
  triggerEntry,
  workspaceOptionReader,
  workspaceSubscriptions,
} from "../triggers/provider-trigger-source";
import {
  ConditionState,
  ItemRead,
  SourceFailure,
  type TriggerEvent,
  type TriggerReadPort,
  type TriggerSource,
  type TriggerSubscription,
} from "../triggers/trigger-source";
import {
  type AuthorTrust,
  type GitHubClientService,
  type RawPull,
  type RawPullDetail,
  trustedAuthor,
} from "./client";
import { machineAuthored, trustedBotFeedback } from "./feedback";
import { sameRepositoryHead } from "./provider-stacks";
import {
  behindMergedConditions,
  behindMergedKey,
  type PollStackReads,
  pollStackReadsOf,
  pullRequestBelowOf,
} from "./pull-request-behind-merged";
import { conflictObservation, type SeenConflicts } from "./pull-request-conflicts";
import { feedbackOf, readPullRequestProse } from "./pull-request-prose";
import {
  baseTipReadsOf,
  checkFactsOf,
  type KeptRead,
  keptAfterRead,
  type ObservationReads,
  type PriorRead,
  reusableReadsOf,
  rollingReadOf,
  type WorkspaceReads,
} from "./pull-request-read-plan";
import { botAllowlistFrom, type GitHubTargetConfig, sourceControlTargetFor } from "./source-control-target";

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
    behindMergedKey,
    "Pull request is behind a merged pull request",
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

const conditionEntries = conditionEntryKeys(githubPullRequestEntries);

const itemRef = (workspace: RegistryState["workspaces"][number], pull: RawPull): WorkItemRef =>
  WorkItemRef.cases.PullRequest.make(
    { workspace: workspace.config.id, number: pull.number },
    { disableChecks: true },
  );

const pullLabel = ({ number }: RawPull) => `pull request #${number}`;

const readPull = Effect.fn("GitHubPullRequestTriggerSource.readPull")(function* (
  client: GitHubClientService,
  target: GitHubTargetConfig,
  workspace: RegistryState["workspaces"][number],
  selected: ReadonlyArray<TriggerSubscription>,
  pull: RawPull,
  now: number,
  seenConflicts: Ref.Ref<SeenConflicts>,
  trust: AuthorTrust,
  actorLogin: string,
  readPort: TriggerReadPort | undefined,
  stackReads: PollStackReads,
  prior?: PriorRead,
) {
  const unobserved = { reports: [], read: undefined };
  const ref = itemRef(workspace, pull);
  const pullRequest = {
    author: pull.authorLogin,
    headRef: pull.headRef,
    closingIssueNumbers: pull.closingIssueNumbers,
  };
  const canPass = yield* (
    readPort?.canPassAssigneeGate({ key: ref, workspace: workspace.config.id, pullRequest }) ??
    Effect.succeed(true)
  );
  if (!canPass) return unobserved;
  if (!(yield* trust(pull))) return unobserved;
  const reusable = reusableReadsOf(prior, pull);
  const checks = reusable.checks ?? checkFactsOf(yield* client.listCheckRuns(target, pull.headSha));
  const mergeableState =
    reusable.mergeableState ?? (yield* client.getPull(target, pull.number)).mergeableState;
  const feedback =
    reusable.feedback ??
    feedbackOf(
      ...(yield* Effect.all(
        [
          client.listTriggerComments(target, pull.number),
          client.listReviewComments(target, pull.number),
          client.listReviews(target, pull.number),
        ],
        { concurrency: 1 },
      )),
    );
  const behindMerged = yield* behindMergedConditions(
    client,
    target,
    selected,
    pull,
    actorLogin,
    stackReads,
    prior?.kept?.mergedBelow,
  );
  const read: KeptRead = {
    number: pull.number,
    headSha: pull.headSha,
    baseSha: pull.baseSha,
    baseTip: prior?.baseTip,
    updatedAtMillis: pull.updatedAtMillis,
    readAtMillis: now,
    checks,
    mergeableState,
    mergedBelow: behindMerged.mergedBelow,
  };
  const personFeedback = selected.some(({ entry }) => entry === reviewCommentKey)
    ? yield* Effect.filter(feedback.filter(Predicate.not(machineAuthored(target.botAllowlist))), trust)
    : [];
  const subject = providerSubject(pull.title, pull.url);
  const conflict = selected.some(({ entry }) => entry === conflictsKey)
    ? yield* Ref.modify(seenConflicts, conflictObservation(keyOf(ref), pull, mergeableState, now))
    : null;
  const conditions: ConditionState["conditions"] = [
    ...(selected.some(({ entry }) => entry === checksFailedKey) && checks.failed.length > 0
      ? [
          {
            entry: checksFailedKey,
            parameters: [],
            revision: `checks:${pull.headSha}:${checks.failed.join(",")}`,
            cause: Cause.cases.Unknown.make({}),
            atMillis: checks.failedAtMillis ?? pull.updatedAtMillis,
          },
        ]
      : []),
    ...(conflict === null
      ? []
      : [{ entry: conflictsKey, parameters: [], cause: Cause.cases.Unknown.make({}), ...conflict }]),
    ...behindMerged.conditions,
  ];
  const occurrenceEventsOf = (subscription: TriggerSubscription): ReadonlyArray<TriggerEvent> => {
    const cutoff = catchUpSince(subscription.parameters, subscription.catchUp?.since ?? now, now);
    if (subscription.entry === reviewCommentKey) {
      return personFeedback
        .filter((comment) => comment.atMillis > cutoff)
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
  if (conditions.length === 0 && occurrenceEvents.length === 0) return { reports: [], read };
  const state = ConditionState.make({
    key: ref,
    workspace: workspace.config.id,
    conditions,
    filters: [],
    subject,
    assignees: [],
    pullRequest,
  });
  return {
    reports: [{ state, events: occurrenceEvents.map((event) => ({ ...event, pullRequest })) }],
    read,
  };
});

const readWorkspace = Effect.fn("GitHubPullRequestTriggerSource.readWorkspace")(function* (
  client: GitHubClientService,
  cursor: number | undefined,
  subscriptions: ReadonlyArray<TriggerSubscription>,
  workspace: RegisteredWorkspace,
  seenConflicts: Ref.Ref<SeenConflicts>,
  readPort: TriggerReadPort | undefined,
  reads: Ref.Ref<ObservationReads>,
) {
  const workspaceId = workspace.config.id;
  const selected = workspaceSubscriptions(workspaceId, subscriptions);
  const target = selected.length > 0 ? sourceControlTargetFor(workspace) : null;
  if (!target) {
    const conditions: WorkspaceConditions = { states: [], unread: new Set() };
    return { events: [], conditions, cursor: cursor ?? 0, failures: [] };
  }
  const now = yield* Clock.currentTimeMillis;
  const actorLogin = yield* client.authenticatedLogin(target);
  const since = cursor === undefined ? 0 : Math.max(0, cursor - providerModifiedSinceGraceMillis);
  const trust = trustedAuthor(client, target, actorLogin);
  const openPulls = yield* client.listPulls(target);
  const observesCondition = selected.some(({ entry }) => conditionEntries.has(entry));
  const pulls =
    cursor === undefined || observesCondition
      ? openPulls
      : openPulls.filter(({ updatedAtMillis }) => updatedAtMillis >= since);
  const emptyReads: WorkspaceReads = { kept: new Map(), rollingAfter: null };
  const { kept, rollingAfter } = (yield* Ref.get(reads)).get(workspaceId) ?? emptyReads;
  const rolling = rollingReadOf(openPulls, rollingAfter);
  const baseTips = new Map<string | undefined, string>(
    yield* Effect.forEach(
      baseTipReadsOf(pulls),
      (baseRef) => Effect.map(client.branchTip(target, baseRef), (tip) => [baseRef, tip] as const),
      { concurrency: 1 },
    ),
  );
  const stackReads = yield* pollStackReadsOf(client, target, openPulls);
  const [observed, failures] = Arr.separate(
    yield* Effect.forEach(
      pulls,
      (pull) =>
        isolateProviderItemRead(
          { source: "github", workspace: workspaceId, item: pullLabel(pull) },
          readPull(
            client,
            target,
            workspace,
            selected,
            pull,
            now,
            seenConflicts,
            trust,
            actorLogin,
            readPort,
            stackReads,
            {
              kept: kept.get(pull.number),
              inRollingRead: rolling.numbers.has(pull.number),
              baseTip: baseTips.get(pull.baseRef),
            },
          ),
        ),
      { concurrency: 1 },
    ),
  );
  const fresh = observed.flatMap(({ read }) => (read === undefined ? [] : [read]));
  yield* Ref.update(reads, (current) =>
    new Map(current).set(workspaceId, {
      kept: keptAfterRead(kept, openPulls, fresh),
      rollingAfter: rolling.after,
    }),
  );
  const observations = observed.flatMap(({ reports }) => reports);
  const failedItems = new Set(failures.map(({ item }) => item));
  const conditions: WorkspaceConditions = {
    states: observations.flatMap(({ state }) => (state.conditions.length > 0 ? [state] : [])),
    unread: new Set(
      pulls.filter((pull) => failedItems.has(pullLabel(pull))).map((pull) => keyOf(itemRef(workspace, pull))),
    ),
  };
  return {
    events: observations.flatMap(({ events }) => events),
    conditions,
    cursor: failures.length === 0 ? providerCursorAfterRead(cursor, now) : (cursor ?? 0),
    failures: failures.map(({ message }) => message),
  };
});

const pullEndRules: ReadonlyArray<{
  readonly holds: (detail: RawPullDetail, trusted: boolean) => boolean;
  readonly reason: (detail: RawPullDetail) => string;
}> = [
  { holds: ({ merged }) => merged, reason: ({ number }) => `#${number} is merged` },
  { holds: ({ state }) => state === "closed", reason: ({ number }) => `#${number} is closed` },
  {
    holds: (_detail, trusted) => !trusted,
    reason: ({ number }) => `#${number} is not from a trusted author`,
  },
];

const readPullReport = Effect.fn("GitHubPullRequestTriggerSource.readPullReport")(function* (
  client: GitHubClientService,
  registry: Effect.Effect<RegistryState>,
  subscriptions: ReadonlyArray<TriggerSubscription>,
  ref: WorkItemRef,
  seenConflicts: Ref.Ref<SeenConflicts>,
  readPort: TriggerReadPort | undefined,
) {
  if (!WorkItemRef.guards.PullRequest(ref)) return Option.none();
  const workspace = (yield* registry).workspaces.find(({ config }) => config.id === ref.workspace);
  const target = workspace === undefined ? null : sourceControlTargetFor(workspace);
  const selected = workspaceSubscriptions(ref.workspace, subscriptions);
  if (workspace === undefined || target === null || selected.length === 0) return Option.none();
  const [pulls, actorLogin] = yield* Effect.all(
    [client.listPulls(target), client.authenticatedLogin(target)],
    {
      concurrency: 1,
    },
  );
  const now = yield* Clock.currentTimeMillis;
  const trust = trustedAuthor(client, target, actorLogin);
  const stackReads = yield* pollStackReadsOf(client, target, pulls);
  const observed = yield* Effect.forEach(
    pulls.filter(({ number }) => number === ref.number),
    (pull) =>
      readPull(
        client,
        target,
        workspace,
        selected,
        pull,
        now,
        seenConflicts,
        trust,
        actorLogin,
        readPort,
        stackReads,
      ),
    { concurrency: 1 },
  );
  return itemReportOf(observed.flatMap(({ reports }) => reports));
});

const unreadable = (message: string) =>
  Effect.fail(
    new SourceFailure({ source: "github", reason: "unavailable", retryAfterMillis: null, message }),
  );

const readPullNow = Effect.fn("GitHubPullRequestTriggerSource.readPullNow")(function* (
  client: GitHubClientService,
  target: GitHubTargetConfig,
  number: number,
) {
  const [pull, actorLogin] = yield* Effect.all(
    [client.getPull(target, number), client.authenticatedLogin(target)],
    { concurrency: 1 },
  );
  const trust = trustedAuthor(client, target, actorLogin);
  const trusted = yield* trust(pull);
  return { pull, actorLogin, trust, ended: pullEndRules.find(({ holds }) => holds(pull, trusted)) };
});

const readItem = Effect.fn("GitHubPullRequestTriggerSource.readItem")(function* (
  client: GitHubClientService,
  registry: Effect.Effect<RegistryState>,
  event: TriggerEvent,
) {
  if (!WorkItemRef.isAnyOf(["PullRequest"])(event.key)) {
    return yield* unreadable(`${keyOf(event.key)} is not a pull request`);
  }
  const { workspace, number } = event.key;
  const registered = (yield* registry).workspaces.find(({ config }) => config.id === workspace);
  const target = registered === undefined ? null : sourceControlTargetFor(registered);
  if (target === null) return yield* unreadable(`${workspace} has no GitHub source control target`);
  const readFailure = (error: IssueTrackerError) => sourceFailure("github", error);
  const {
    pull: detail,
    trust,
    ended,
  } = yield* readPullNow(client, target, number).pipe(Effect.mapError(readFailure));
  if (ended !== undefined) return ItemRead.Ended({ reason: ended.reason(detail) });
  const below = yield* pullRequestBelowOf(client, target, detail).pipe(Effect.mapError(readFailure));
  const workContext = yield* readPullRequestProse(client, target, detail, below, trust).pipe(
    Effect.mapError(readFailure),
  );
  return ItemRead.Current({ filters: [], workContext });
});

const stillHolds = Effect.fn("GitHubPullRequestTriggerSource.stillHolds")(
  function* (
    client: GitHubClientService,
    registry: Effect.Effect<RegistryState>,
    seenConflicts: Ref.Ref<SeenConflicts>,
    event: TriggerEvent,
    subscription: TriggerSubscription,
  ) {
    const { key } = event;
    if (!WorkItemRef.guards.PullRequest(key)) return false;
    const workspace = (yield* registry).workspaces.find(({ config }) => config.id === key.workspace);
    if (workspace === undefined) return false;
    const target = sourceControlTargetFor(workspace);
    if (target === null) return false;
    const { pull, actorLogin, trust, ended } = yield* readPullNow(client, target, key.number);
    if (ended !== undefined) return false;
    const { reports } = yield* readPull(
      client,
      target,
      workspace,
      [subscription],
      pull,
      yield* Clock.currentTimeMillis,
      seenConflicts,
      trust,
      actorLogin,
      undefined,
      yield* pollStackReadsOf(client, target, [pull]),
    );
    const isReported = reports
      .flatMap(({ state }) => state.conditions)
      .some(({ entry, revision }) => entry === event.entry && revision === event.revision);
    if (!isReported || !sameRepositoryHead(target, pull)) return isReported;
    // GitHub moves the head of a pull request some time after a push. The branch has the pushed commit at once.
    return (yield* client.branchTip(target, pull.headRef)) === pull.headSha;
  },
  Effect.mapError((error) => sourceFailure("github", error)),
);

const configuredBots = ({ config }: RegisteredWorkspace) =>
  config.sourceControl?.botAllowlist ??
  (config.issueTracker.type === "github" ? config.issueTracker.botAllowlist : undefined) ??
  [];

export const githubPullRequestTriggerSourceOf = (
  client: GitHubClientService,
  registry: Effect.Effect<RegistryState>,
): TriggerSource => {
  const pollingStream = providerPollingStream<number>("github");
  const seenConflicts = Ref.makeUnsafe<SeenConflicts>(HashMap.empty());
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
    observe: (subscriptions, readPort, reportHealth) => {
      const reads = Ref.makeUnsafe<ObservationReads>(new Map());
      return pollingStream
        .observe({
          workspaces: Effect.map(registry, ({ workspaces }) => workspaces),
          read: (workspace, cursor) =>
            readWorkspace(client, cursor, subscriptions, workspace, seenConflicts, readPort, reads),
          readReport: (item) =>
            readPullReport(client, registry, subscriptions, item, seenConflicts, readPort),
          reportHealth,
        })
        .pipe(Stream.provideService(RequestCaller, "trigger-poll"));
    },
    readItem: (event) =>
      readItem(client, registry, event).pipe(Effect.provideService(RequestCaller, "live-recheck")),
    stillHolds: (event, subscription) =>
      stillHolds(client, registry, seenConflicts, event, subscription).pipe(
        Effect.provideService(RequestCaller, "live-recheck"),
      ),
    startOver: pollingStream.startOver,
    readNow: pollingStream.readNow,
  };
};
