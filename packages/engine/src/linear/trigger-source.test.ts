import {
  IssueTrackerError,
  IssueTrackerType,
  WorkflowCatalogKey,
  WorkflowId,
  WorkflowNodeId,
  WorkItemId,
  WorkItemRef,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { GitHubClient, type GitHubClientService } from "../github/client";
import { openPullRequestsOf } from "../github/provider-stacks";
import type { RegisteredWorkspace } from "../projector";
import { emptyService, type OpenPullRequest, type SourceControlProviderService } from "../source-control";
import { StackSelection } from "../stack-selection";
import { trackerTriggerSourceOf } from "../tracker-trigger-source";
import { triggerEventsOf } from "../tracker-trigger-source-fixtures";
import { matchTriggerEvent } from "../trigger-observation-subscriptions";
import { isConditionState, ItemRead, type TriggerEvent, type TriggerSubscription } from "../trigger-source";
import { workflowOptionsOf } from "../workflow-options";
import { LinearClient, type LinearClientService } from "./client";
import type { ObservedRawIssue } from "./client-issue-mapping";
import { issueReadsOf } from "./host";

const workspaceId = WorkspaceId.make("linear-workspace");
const workspace: RegisteredWorkspace = {
  source: "test",
  contributions: [],
  config: WorkspaceConfig.make({
    id: workspaceId,
    displayName: "Test workspace",
    checkoutPath: "/repos/example",
    issueTracker: {
      type: IssueTrackerType.make("linear"),
      connectionId: "unbound",
      teams: ["ENG"],
      assigneeAllowlist: ["owner"],
    },
    linearHistory: false,
  }),
};
type OpenPullRequestsRead = SourceControlProviderService["openPullRequests"];

const linearTrackerInstance = (
  client: LinearClientService,
  openPullRequests: OpenPullRequestsRead = emptyService.openPullRequests,
) =>
  trackerTriggerSourceOf(
    "linear",
    issueReadsOf(client),
    openPullRequests,
    Effect.succeed({ workspaces: [workspace], failures: [] }),
    null,
  );
const issueHasLabelKey = WorkflowCatalogKey.make("linear.issue-has-label");
const issueNotBlockedKey = WorkflowCatalogKey.make("linear.issue-not-blocked");
const stackFilterKey = WorkflowCatalogKey.make("linear.blockers-have-open-pull-requests");
const firstIssueId = WorkItemId.make("ENG-1");
const secondIssueId = WorkItemId.make("ENG-2");
const subscription = (
  entry: string,
  trigger: string,
  {
    label = "needs-triage",
    filters = [],
    catchUp = { since: 1_000 },
  }: Partial<Pick<TriggerSubscription, "filters" | "catchUp">> & { readonly label?: string } = {},
): TriggerSubscription => ({
  workflow: WorkflowId.make("coding"),
  trigger: WorkflowNodeId.make(trigger),
  operation: WorkflowNodeId.make("triage"),
  entry: WorkflowCatalogKey.make(entry),
  parameters: [{ id: "label", value: label }],
  filters,
  workspaces: [workspaceId],
  catchUp,
});

const labelledPage = (issues: ReadonlyArray<ObservedRawIssue>) => () =>
  Effect.succeed({
    issues: issues.map((listed) => ({ ...listed, blockerIds: listed.openBlockerIds })),
    after: null,
  });

const observeOpenIssuesSince = vi.fn<LinearClientService["observeOpenIssuesSince"]>(() =>
  Effect.succeed([
    {
      id: "issue-id",
      identifier: "ENG-1",
      title: "Issue",
      url: "https://linear.app/acme/issue/ENG-1",
      labels: ["needs-triage", "ready-for-human"],
      assignees: ["owner"],
      stateName: "In Progress",
      stateType: "started",
      openBlockerIds: [],
      priority: "medium" as const,
      updatedAtMillis: 3_000,
      coordinationComments: [],
    },
  ]),
);

const readTriggerProse = vi.fn<LinearClientService["readTriggerProse"]>(() =>
  Effect.succeed({
    body: "Body",
    comments: [
      {
        id: "old",
        authorId: "person",
        authorAssociation: "MEMBER" as const,
        body: "old",
        createdAtMillis: 900,
      },
      {
        id: "new",
        authorId: "person",
        authorAssociation: "MEMBER" as const,
        body: "new",
        createdAtMillis: 2_000,
      },
      {
        id: "marked",
        authorId: "person",
        authorAssociation: "MEMBER" as const,
        body: "cogwork:agent-note",
        createdAtMillis: 1_900,
      },
    ],
  }),
);
const readProse = vi.fn<LinearClientService["readProse"]>((ref, issueId) => readTriggerProse(ref, issueId));
const listLabels = vi.fn<LinearClientService["listLabels"]>(() =>
  Effect.succeed(["state:needs-triage", "unused-yet"]),
);

it.effect("lists the team's Linear labels without reading its issues", () =>
  Effect.gen(function* () {
    const client = yield* LinearClient;
    const source = linearTrackerInstance(client);
    const entry = source.entries.find(({ key }) => key === issueHasLabelKey);
    if (!entry) return assert.fail("missing issue-has-label entry");
    const options = yield* workflowOptionsOf(source.options ?? []).list(entry, "label", [workspaceId]);

    assert.deepStrictEqual(options, [
      { value: "state:needs-triage", name: "state:needs-triage", listedIn: [workspaceId] },
      { value: "unused-yet", name: "unused-yet", listedIn: [workspaceId] },
    ]);
    assert.strictEqual(listLabels.mock.calls.length, 1);
  }).pipe(Effect.provide(Layer.mock(LinearClient, { listLabels }))),
);

it.effect("reads Linear updates and keeps comment revisions distinct by label", () =>
  Effect.gen(function* () {
    const client = yield* LinearClient;
    const events = yield* linearTrackerInstance(client)
      .observe([
        subscription("linear.issue-has-label", "label"),
        subscription("linear.new-comment-from-person", "comment"),
        subscription("linear.new-comment-from-person", "ready-comment", { label: "ready-for-human" }),
      ])
      .pipe(Stream.take(3), Stream.runCollect);

    assert.deepStrictEqual(
      triggerEventsOf(events).map((event) => [event.revision, event.cause._tag, event.target?.trigger]),
      [
        ["label:needs-triage:3000", "Unknown", undefined],
        ["comment:new:label:needs-triage", "Person", "comment"],
        ["comment:new:label:ready-for-human", "Person", "ready-comment"],
      ],
    );
    assert.strictEqual(readTriggerProse.mock.calls.length, 1);
    assert.strictEqual(readProse.mock.calls.length, 0);
  }).pipe(
    Effect.provide(
      Layer.mock(LinearClient, {
        observeOpenIssuesSince,
        labelledIssuePage: labelledPage([]),
        readProse,
        readTriggerProse,
        labelAppliedAt: () => Effect.succeed(3_000),
      }),
    ),
  ),
);

const issue = (
  number: number,
  {
    stateType = "started",
    openBlockerIds = [],
  }: { readonly stateType?: string; readonly openBlockerIds?: Array<string> } = {},
) => ({
  id: `issue-${number}`,
  identifier: `ENG-${number}`,
  title: `Issue ${number}`,
  url: `https://linear.app/acme/issue/ENG-${number}`,
  labels: ["needs-triage"],
  assignees: ["owner"],
  stateName: "In Progress",
  stateType,
  openBlockerIds,
  priority: "medium" as const,
  updatedAtMillis: number + 3_000,
  coordinationComments: [],
});

it.effect("matches open issues only, and a not-blocked filter only unblocked issues", () =>
  Effect.gen(function* () {
    const client = yield* LinearClient;
    const source = linearTrackerInstance(client);
    const labelled = subscription("linear.issue-has-label", "labelled", { catchUp: null });
    const unblocked = subscription("linear.issue-has-label", "unblocked", {
      catchUp: null,
      filters: [issueNotBlockedKey],
    });
    const events = yield* source.observe([labelled, unblocked]).pipe(Stream.take(2), Stream.runCollect);
    const admitted = (selected: TriggerSubscription) =>
      triggerEventsOf(events).flatMap((event) =>
        matchTriggerEvent([selected], event).length > 0 ? [event.key] : [],
      );

    assert.deepStrictEqual(admitted(labelled), [
      WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }),
      WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: secondIssueId }),
    ]);
    assert.deepStrictEqual(admitted(unblocked), [
      WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }),
    ]);
  }).pipe(
    Effect.provide(
      Layer.mock(LinearClient, {
        labelledIssuePage: labelledPage([
          issue(3, { stateType: "canceled" }),
          issue(4, { stateType: "completed" }),
          issue(1),
          issue(2, { openBlockerIds: ["ENG-9"] }),
        ]),
        readTriggerProse: () => Effect.succeed({ body: "Body", comments: [] }),
        labelAppliedAt: (_target, id) => Effect.succeed(id === "ENG-3" || id === "ENG-4" ? 1_000 : 3_000),
      }),
    ),
  ),
);

const labelledIssuePage = vi.fn<LinearClientService["labelledIssuePage"]>(labelledPage([issue(1)]));

it.effect("reads every open issue with a filtered Trigger's label, so an unblocked issue is seen", () =>
  Effect.gen(function* () {
    const client = yield* LinearClient;
    const source = linearTrackerInstance(client);
    const filtered = subscription("linear.issue-has-label", "unblocked", {
      catchUp: null,
      filters: [issueNotBlockedKey],
    });
    const events = yield* source.observe([filtered]).pipe(Stream.take(1), Stream.runCollect);

    assert.deepStrictEqual(
      [...events].map(({ key }) => key),
      [WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId })],
    );
    assert.strictEqual(labelledIssuePage.mock.calls[0]?.[1], "needs-triage");
  }).pipe(
    Effect.provide(
      Layer.mock(LinearClient, {
        observeOpenIssuesSince: () => Effect.succeed([]),
        labelledIssuePage,
        readTriggerProse: () => Effect.succeed({ body: "Body", comments: [] }),
        labelAppliedAt: () => Effect.succeed(3_000),
      }),
    ),
  ),
);

it.effect.each([
  { case: "still matches", read: Effect.succeed(issue(1)), expected: { tag: "Current", holds: true } },
  {
    case: "is canceled",
    read: Effect.succeed(issue(1, { stateType: "canceled" })),
    expected: { tag: "Ended", reason: "ENG-1 is closed" },
  },
  {
    case: "is blocked",
    read: Effect.succeed(issue(1, { openBlockerIds: ["ENG-9"] })),
    expected: { tag: "Current", holds: false },
  },
  {
    case: "no longer exists",
    read: Effect.succeed(null),
    expected: { tag: "Ended", reason: "ENG-1 no longer exists" },
  },
])("reads a Linear issue that $case", ({ read, expected }) =>
  Effect.gen(function* () {
    const client = yield* LinearClient;
    const source = linearTrackerInstance(client);
    const selected = subscription("linear.issue-has-label", "unblocked", { filters: [issueNotBlockedKey] });
    const event = {
      key: { _tag: "Issue" as const, workspace: workspaceId, id: firstIssueId },
      revision: "label:needs-triage:1",
      cause: { _tag: "Unknown" as const },
      atMillis: 1,
      entry: issueHasLabelKey,
      workspace: workspaceId,
    };
    const result = yield* source.readItem?.(event, selected) ?? Effect.die("missing readItem");

    assert.deepStrictEqual(
      ItemRead.$match(result, {
        Ended: ({ reason }) => ({ tag: "Ended", reason }),
        Current: ({ filters }) => ({ tag: "Current", holds: filters.every(({ holds }) => holds) }),
      }),
      expected,
    );
  }).pipe(
    Effect.provide(
      Layer.mock(LinearClient, {
        readTriggerIssue: () => read,
        readTriggerProse: () => Effect.succeed({ body: "Body", comments: [] }),
      }),
    ),
  ),
);

const failedReadLayer = () =>
  Layer.mock(LinearClient, {
    observeOpenIssuesSince: vi
      .fn<LinearClientService["observeOpenIssuesSince"]>(() => Effect.succeed([]))
      .mockReturnValueOnce(Effect.succeed([issue(1), issue(2)])),
    labelledIssuePage: labelledPage([issue(1), issue(2)]),
    issuesChangedSince: () => Effect.succeed([]),
    labelAppliedAt: vi
      .fn<LinearClientService["labelAppliedAt"]>((_target, id) =>
        Effect.succeed(id === "ENG-1" ? 1_000 : 2_000),
      )
      .mockReturnValueOnce(
        Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "issue read failed" })),
      ),
  });

it.effect("reads a failed Linear issue again and admits the unchanged issue on the next poll", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(100_000);
    const client = yield* LinearClient;
    const admitted = yield* Ref.make<ReadonlyArray<TriggerEvent["key"]>>([]);
    const observing = yield* linearTrackerInstance(client)
      .observe([subscription("linear.issue-has-label", "label")])
      .pipe(
        Stream.runForEach(({ key }) => Ref.update(admitted, (keys) => [...keys, key])),
        Effect.forkChild({ startImmediately: true }),
      );
    yield* Effect.yieldNow;
    yield* TestClock.adjust("60 seconds");
    yield* Effect.yieldNow;
    yield* Fiber.interrupt(observing);

    assert.deepStrictEqual(yield* Ref.get(admitted), [
      WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: secondIssueId }),
      WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }),
    ]);
  }).pipe(Effect.provide(failedReadLayer())),
);

const pullRequest = (
  number: number,
  headBranch: string,
  closingIssueNumbers: ReadonlyArray<number>,
  stack: OpenPullRequest["stack"],
): OpenPullRequest => ({
  number,
  headBranch,
  baseBranch: "main",
  draft: false,
  author: "maintainer",
  closingIssueNumbers,
  sameRepositoryHead: true,
  stack,
});

const listed =
  (...pulls: ReadonlyArray<OpenPullRequest>) =>
  (_github: GitHubClientService): OpenPullRequestsRead =>
  () =>
    Effect.succeed([...pulls]);

it.effect.each([
  {
    case: "passes on the top of the one stack that holds each blocker's pull request by branch slug",
    openPullRequests: listed(
      pullRequest(20, "eng-5-first", [], { number: 3, position: 1, size: 2 }),
      pullRequest(21, "eng-6-second", [], { number: 3, position: 2, size: 2 }),
    ),
    verdict: { holds: true, reason: null },
    stackSelection: StackSelection.cases.StackedOn.make({
      pullRequest: 21,
      headBranch: "eng-6-second",
      stack: 3,
    }),
  },
  {
    case: "waits with the reason when a blocker has no open pull request",
    openPullRequests: listed(pullRequest(20, "eng-5-first", [], null)),
    verdict: { holds: false, reason: "No open pull request for these blockers: ENG-6." },
    stackSelection: StackSelection.cases.Wait.make({
      reason: "No open pull request for these blockers: ENG-6.",
    }),
  },
  {
    case: "waits when the only pull request for a blocker closes an issue with its number",
    openPullRequests: listed(pullRequest(20, "eng-5-first", [], null), pullRequest(22, "6-work", [6], null)),
    verdict: { holds: false, reason: "No open pull request for these blockers: ENG-6." },
    stackSelection: StackSelection.cases.Wait.make({
      reason: "No open pull request for these blockers: ENG-6.",
    }),
  },
  {
    case: "waits with the reason when the Workspace has no source control provider",
    openPullRequests: openPullRequestsOf,
    verdict: {
      holds: false,
      reason: "The open pull requests could not be read: GitHub source control target is not configured",
    },
    stackSelection: StackSelection.cases.Wait.make({
      reason: "The open pull requests could not be read: GitHub source control target is not configured",
    }),
  },
])("Blockers have open pull requests $case", ({ openPullRequests, verdict, stackSelection }) =>
  Effect.gen(function* () {
    const source = linearTrackerInstance(yield* LinearClient, openPullRequests(yield* GitHubClient));
    const filtered = subscription("linear.issue-has-label", "stacked", {
      catchUp: null,
      filters: [stackFilterKey],
    });
    const reports = yield* source.observe([filtered]).pipe(Stream.take(1), Stream.runCollect);
    const [state] = [...reports].filter(isConditionState);

    assert.deepStrictEqual(
      {
        verdict: state?.filters.find(({ filter }) => filter === stackFilterKey),
        stackSelection: state?.stackSelection,
      },
      { verdict: { filter: stackFilterKey, ...verdict }, stackSelection },
    );
  }).pipe(
    Effect.provide([
      Layer.mock(LinearClient, {
        labelledIssuePage: labelledPage([issue(1, { openBlockerIds: ["ENG-5", "ENG-6"] })]),
        labelAppliedAt: () => Effect.succeed(3_000),
      }),
      Layer.mock(GitHubClient, {}),
    ]),
  ),
);
