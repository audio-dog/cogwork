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
import { itemReportOf, providerPollingStream, type WorkspaceConditions } from "../provider-polling-stream";
import {
  catchUpParameter,
  conditionEntryKeys,
  isolateProviderItemRead,
  liveParameter,
  providerCursorAfterRead,
  providerModifiedSinceGraceMillis,
  providerSubject,
  sourceFailure,
  triggerEntry,
  workspaceOptionReader,
  workspaceSubscriptions,
} from "../provider-trigger-source";
import { RequestCaller } from "../request-budget";
import {
  ConditionState,
  ItemRead,
  SourceFailure,
  type TriggerEvent,
  type TriggerReadPort,
  type TriggerSource,
  type TriggerSubscription,
} from "../trigger-source";
import { type AuthorTrust, type GitHubClientService, type RawPull, trustedAuthor } from "./client";
import { machineAuthored } from "./feedback";
import { sameRepositoryHead } from "./provider-stacks";
import {
  behindMergedConditions,
  behindMergedKey,
  type PollStackReads,
  pollStackReadsOf,
  pullRequestBelowOf,
} from "./pull-request-behind-merged";
import { conflictObservation, type SeenConflicts } from "./pull-request-conflicts";
import { readPullNow } from "./pull-request-now";
import { occurrenceEventsOf, reviewCommentKey } from "./pull-request-occurrences";
import { feedbackOf, readPullRequestProse } from "./pull-request-prose";
import {
  checkFactsOf,
  type KeptRead,
  keptAfterRead,
  type ObservationReads,
  type PriorRead,
  readBaseTips,
  reusableReadsOf,
  rollingReadOf,
  type WorkspaceReads,
} from "./pull-request-read-plan";
import {
  observesStackBehindBase,
  pollStackConditions,
  type SeenWaits,
  stackBehindBaseKey,
  stackConditionNow,
} from "./pull-request-stack-behind-base";
import { itemRef, pullLabel, pullRequestOf, stateOf, withStackConditions } from "./pull-request-state";
import { type GitHubTargetConfig, sourceControlTargetFor } from "./source-control-target";

const checksFailedKey = WorkflowCatalogKey.make("github.pull-request-checks-failed");
const conflictsKey = WorkflowCatalogKey.make("github.pull-request-conflicts-with-base");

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
    stackBehindBaseKey,
    "Pull request is behind its base, in a stack with a missing check or a conflict",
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
  const pullRequest = pullRequestOf(pull);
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
  const occurrenceEvents = selected.flatMap(
    occurrenceEventsOf({ ref, workspace: workspace.config.id, subject, personFeedback, feedback, now }),
  );
  if (conditions.length === 0 && occurrenceEvents.length === 0) return { reports: [], read };
  const state = stateOf(workspace, pull, conditions);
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
  seenWaits: Ref.Ref<SeenWaits>,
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
  const baseTips = yield* readBaseTips(client, target, pulls);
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
  const latest = keptAfterRead(kept, openPulls, fresh);
  yield* Ref.update(reads, (current) =>
    new Map(current).set(workspaceId, { kept: latest, rollingAfter: rolling.after }),
  );
  const freshNumbers = new Set(fresh.map(({ number }) => number));
  const stacks = observesStackBehindBase(selected, workspace.config)
    ? yield* pollStackConditions(
        {
          client,
          target,
          workspace: workspace.config,
          actorLogin,
          openPulls,
          stackPullRequests: stackReads.stackPullRequests,
          seen: seenWaits,
          baseTips,
        },
        now,
        latest,
      )
    : { added: [], unread: [], failures: [] };
  const observations = withStackConditions(
    workspace,
    observed.flatMap(({ reports }) => reports),
    stacks.added.filter(({ pull }) => freshNumbers.has(pull.number)),
  );
  const failedItems = new Set([...failures.map(({ item }) => item), ...stacks.unread.map(pullLabel)]);
  const failureMessages = [...failures.map(({ message }) => message), ...stacks.failures];
  const conditions: WorkspaceConditions = {
    states: observations.flatMap(({ state }) => (state.conditions.length > 0 ? [state] : [])),
    unread: new Set(
      pulls.filter((pull) => failedItems.has(pullLabel(pull))).map((pull) => keyOf(itemRef(workspace, pull))),
    ),
  };
  return {
    events: observations.flatMap(({ events }) => events),
    conditions,
    cursor: failureMessages.length === 0 ? providerCursorAfterRead(cursor, now) : (cursor ?? 0),
    failures: failureMessages,
  };
});

const readPullReport = Effect.fn("GitHubPullRequestTriggerSource.readPullReport")(function* (
  client: GitHubClientService,
  registry: Effect.Effect<RegistryState>,
  subscriptions: ReadonlyArray<TriggerSubscription>,
  ref: WorkItemRef,
  seenConflicts: Ref.Ref<SeenConflicts>,
  seenWaits: Ref.Ref<SeenWaits>,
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
      Effect.gen(function* () {
        const { reports, read } = yield* readPull(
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
        );
        if (read === undefined) return reports;
        const conditions = yield* stackConditionNow(
          {
            client,
            target,
            workspace: workspace.config,
            actorLogin,
            openPulls: pulls,
            seen: seenWaits,
            ...stackReads,
          },
          selected,
          pull,
          now,
          true,
        );
        return withStackConditions(
          workspace,
          reports,
          conditions.map((condition) => ({ pull, condition })),
        );
      }),
    { concurrency: 1 },
  );
  return itemReportOf(observed.flat());
});

const unreadable = (message: string) =>
  Effect.fail(
    new SourceFailure({ source: "github", reason: "unavailable", retryAfterMillis: null, message }),
  );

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
    seenWaits: Ref.Ref<SeenWaits>,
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
    const now = yield* Clock.currentTimeMillis;
    const stackReads = yield* pollStackReadsOf(client, target, [pull]);
    const { reports } = yield* readPull(
      client,
      target,
      workspace,
      [subscription],
      pull,
      now,
      seenConflicts,
      trust,
      actorLogin,
      undefined,
      stackReads,
    );
    const openPulls = observesStackBehindBase([subscription], workspace.config)
      ? yield* client.listPulls(target)
      : [];
    const stackConditions = yield* stackConditionNow(
      {
        client,
        target,
        workspace: workspace.config,
        actorLogin,
        openPulls,
        seen: seenWaits,
        ...stackReads,
      },
      [subscription],
      pull,
      now,
      false,
    );
    const isReported = [...reports.flatMap(({ state }) => state.conditions), ...stackConditions].some(
      ({ entry, revision }) => entry === event.entry && revision === event.revision,
    );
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
  const seenWaits = Ref.makeUnsafe<SeenWaits>(HashMap.empty());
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
            readWorkspace(
              client,
              cursor,
              subscriptions,
              workspace,
              seenConflicts,
              readPort,
              reads,
              seenWaits,
            ),
          readReport: (item) =>
            readPullReport(client, registry, subscriptions, item, seenConflicts, seenWaits, readPort),
          reportHealth,
        })
        .pipe(Stream.provideService(RequestCaller, "trigger-poll"));
    },
    readItem: (event) =>
      readItem(client, registry, event).pipe(Effect.provideService(RequestCaller, "live-recheck")),
    stillHolds: (event, subscription) =>
      stillHolds(client, registry, seenConflicts, seenWaits, event, subscription).pipe(
        Effect.provideService(RequestCaller, "live-recheck"),
      ),
    startOver: pollingStream.startOver,
    readNow: pollingStream.readNow,
  };
};
