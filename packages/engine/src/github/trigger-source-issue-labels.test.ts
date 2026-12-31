import { Cause, keyOf, LineageId, RunId, WorkflowActionOrigin, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { IssueTrackerError } from "../issue-tracker/issue-tracker";
import { triggerEventsOf } from "../triggers/tracker-trigger-source-fixtures";
import { matchTriggerEvent } from "../triggers/trigger-observation-subscriptions";
import { ItemRead, type TriggerSubscription } from "../triggers/trigger-source";
import { workflowOptionsOf } from "../triggers/workflow-options";
import type { WorkflowArtifactStoreService } from "../workflow-artifact-store";
import { GitHubClient, type GitHubClientService, type RawIssue } from "./client";
import {
  firstIssueId,
  githubTrackerInstance,
  issue,
  issueHasLabelKey,
  issueNotBlockedKey,
  issueReads,
  labelEvents,
  newIssueCommentKey,
  prioritizedWorkspace,
  priorityFieldId,
  reviewTrigger,
  secondIssueId,
  registryState,
  subscription,
  thirdIssueId,
  workflow,
  workspaceId,
} from "./trigger-source-fixtures";

const issueWith = (number: number, changes: Partial<RawIssue>) => Object.assign(issue(number), changes);

describe("GitHub Trigger sources", () => {
  const listLabels = vi.fn<GitHubClientService["listLabels"]>(() =>
    Effect.succeed(["needs-triage", "unused-yet"]),
  );

  it.effect("lists the repository's labels without reading its issues", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const entry = source.entries.find(({ key }) => key === issueHasLabelKey);
      if (!entry) return assert.fail("missing issue-has-label entry");
      const options = yield* workflowOptionsOf(source.options ?? []).list(entry, "label", [workspaceId]);

      assert.deepStrictEqual(options, [
        { value: "needs-triage", name: "needs-triage", listedIn: [workspaceId] },
        { value: "unused-yet", name: "unused-yet", listedIn: [workspaceId] },
      ]);
      assert.strictEqual(listLabels.mock.calls.length, 1);
    }).pipe(Effect.provide(Layer.mock(GitHubClient, { listLabels }))),
  );

  it.effect("emits current labels and keeps person-comment revisions distinct by label", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const events = yield* source
        .observe([
          subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }]),
          subscription("github.new-comment-from-person", "comment", [
            { id: "label", value: "needs-triage" },
            { id: "catch-up-at-most", value: "7" },
          ]),
          subscription("github.new-comment-from-person", "ready-comment", [
            { id: "label", value: "ready-for-human" },
            { id: "catch-up-at-most", value: "7" },
          ]),
        ])
        .pipe(Stream.take(3), Stream.runCollect);

      assert.deepStrictEqual(
        triggerEventsOf(events).map(({ entry, revision, cause }) => [entry, revision, cause._tag]),
        [
          [issueHasLabelKey, "label:needs-triage:1500", "Unknown"],
          [newIssueCommentKey, "comment:2:label:needs-triage", "Person"],
          [newIssueCommentKey, "comment:2:label:ready-for-human", "Person"],
        ],
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: () =>
            Effect.succeed([issue(2, true), issueWith(1, { labels: ["needs-triage", "ready-for-human"] })]),
          listIssueEvents: (_target, number) =>
            Effect.succeed([
              {
                id: number,
                event: "labeled",
                labelName: "needs-triage",
                actorLogin: "maintainer",
                createdAtMillis: number === 2 ? 1_200 : 1_500,
              },
            ]),
          listTriggerComments: (_target, number) =>
            Effect.succeed(
              number === 2
                ? []
                : [
                    {
                      id: 1,
                      authorLogin: "maintainer",
                      authorAssociation: "MEMBER",
                      body: "old",
                      createdAtMillis: 900,
                    },
                    {
                      id: 2,
                      authorLogin: "maintainer",
                      authorAssociation: "MEMBER",
                      body: "new",
                      createdAtMillis: 2_000,
                    },
                    {
                      id: 5,
                      authorLogin: "outside-user",
                      authorAssociation: "NONE",
                      body: "outside",
                      createdAtMillis: 1_600,
                    },
                    {
                      id: 3,
                      authorLogin: "maintainer",
                      authorAssociation: "MEMBER",
                      body: "written by Cogwork\n<!-- cogwork:agent-note -->",
                      createdAtMillis: 1_900,
                    },
                    {
                      id: 4,
                      authorLogin: "review-bot",
                      authorAssociation: "NONE",
                      authorType: "Bot",
                      body: "automated",
                      createdAtMillis: 1_800,
                    },
                  ],
            ),
        }),
      ),
    ),
  );

  it.effect("matches open issues only, and a not-blocked filter only unblocked issues", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const label = [{ id: "label", value: "needs-triage" }];
      const labelled = Object.assign(subscription("github.issue-has-label", "labelled", label), {
        catchUp: null,
      });
      const unblocked = { ...labelled, trigger: reviewTrigger, filters: [issueNotBlockedKey] };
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
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: () =>
            Effect.succeed([
              issueWith(3, { state: "closed", createdAtMillis: 0 }),
              issue(1),
              issueWith(2, { openBlockers: 1 }),
            ]),
          listIssueEvents: labelEvents,
        }),
      ),
    ),
  );

  const listOpenBlockers = vi.fn<GitHubClientService["listOpenBlockers"]>((_target, number) =>
    number === 2
      ? Effect.succeed([
          { number: 1050, repository: "acme/example" },
          { number: 1051, repository: "acme/example" },
        ])
      : Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "GitHub request failed (500)" })),
  );

  it.effect("reads the open blockers only of a blocked issue, and names them when the read succeeds", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const labelled = Object.assign(
        subscription("github.issue-has-label", "labelled", [{ id: "label", value: "needs-triage" }]),
        { catchUp: null },
      );
      const events = yield* source.observe([labelled]).pipe(Stream.take(3), Stream.runCollect);

      assert.deepStrictEqual(
        triggerEventsOf(events).map(({ key, failureReasons }) => [key, failureReasons]),
        [
          [WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }), []],
          [
            WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: secondIssueId }),
            [{ filter: issueNotBlockedKey, reason: "blocked by #1050, #1051" }],
          ],
          [WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: thirdIssueId }), []],
        ],
      );
      assert.deepStrictEqual(
        listOpenBlockers.mock.calls.map(([, number]) => number),
        [2, 3],
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listOpenBlockers,
          listIssues: () =>
            Effect.succeed([issue(1), issueWith(2, { openBlockers: 2 }), issueWith(3, { openBlockers: 1 })]),
          listIssueEvents: labelEvents,
        }),
      ),
    ),
  );

  const listIssues = vi.fn<GitHubClientService["listIssues"]>((_target, query) =>
    Effect.succeed(query?.label === "needs-triage" ? [issue(1)] : []),
  );

  it.effect("reads every open issue with a filtered Trigger's label, so an unblocked issue is seen", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const filtered = Object.assign(
        subscription("github.issue-has-label", "unblocked", [{ id: "label", value: "needs-triage" }]),
        { catchUp: null, filters: [issueNotBlockedKey] },
      );
      const events = yield* source.observe([filtered]).pipe(Stream.take(1), Stream.runCollect);

      assert.deepStrictEqual(
        [...events].map(({ key }) => key),
        [WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId })],
      );
      assert.deepStrictEqual(listIssues.mock.calls.at(-1)?.[1], { state: "open", label: "needs-triage" });
    }).pipe(
      Effect.provide(Layer.mock(GitHubClient, { ...issueReads, listIssues, listIssueEvents: labelEvents })),
    ),
  );

  it.effect.each([
    { case: "still matches", read: Effect.succeed(issue(1)), expected: { tag: "Current", holds: true } },
    {
      case: "is closed",
      read: Effect.succeed(issueWith(1, { state: "closed" })),
      expected: { tag: "Ended", reason: "#1 is closed" },
    },
    {
      case: "lost its label",
      read: Effect.succeed(issueWith(1, { labels: [] })),
      expected: { tag: "Ended", reason: "#1 no longer has label needs-triage" },
    },
    {
      case: "is blocked",
      read: Effect.succeed(issueWith(1, { openBlockers: 2 })),
      expected: { tag: "Current", holds: false },
    },
  ])("reads an issue that $case", ({ read, expected }) =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const labelled = subscription("github.issue-has-label", "label", [
        { id: "label", value: "needs-triage" },
      ]);
      const event = {
        key: { _tag: "Issue" as const, workspace: workspaceId, id: firstIssueId },
        revision: "label:needs-triage:1",
        cause: { _tag: "Unknown" as const },
        atMillis: 1,
        entry: issueHasLabelKey,
        workspace: workspaceId,
      };
      const result = yield* source.readItem?.(event, labelled) ?? Effect.die("missing readItem");

      assert.deepStrictEqual(
        ItemRead.$match(result, {
          Ended: ({ reason }) => ({ tag: "Ended", reason }),
          Current: ({ filters }) => ({ tag: "Current", holds: filters.every(({ holds }) => holds) }),
        }),
        expected,
      );
    }).pipe(Effect.provide(Layer.mock(GitHubClient, { ...issueReads, readIssue: () => read }))),
  );

  it.effect.each([
    { case: "a person with write access", actorLogin: "maintainer", starts: true },
    { case: "the account that Cogwork uses", actorLogin: "cogwork[bot]", starts: true },
    { case: "a person with no write access", actorLogin: "outside-user", starts: false },
    { case: "a person whose permission GitHub does not give", actorLogin: "unreadable", starts: false },
    { case: "a person that GitHub does not name", actorLogin: null, starts: false },
  ])("starts a Run only for a permitted label: $case added it", ({ actorLogin, starts }) =>
    Effect.gen(function* () {
      yield* TestClock.setTime(100_000);
      const source = githubTrackerInstance(yield* GitHubClient, Effect.succeed({ ...registryState }));
      const reported = yield* Ref.make(0);
      yield* source
        .observe([subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }])])
        .pipe(
          Stream.runForEach(() => Ref.update(reported, (count) => count + 1)),
          Effect.forkScoped({ startImmediately: true }),
        );
      yield* TestClock.adjust("1 second");

      assert.strictEqual(yield* Ref.get(reported), starts ? 1 : 0);
    }).pipe(
      Effect.scoped,
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          collaboratorPermission: (target, login) =>
            login === "unreadable"
              ? Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "GitHub returned 502" }))
              : issueReads.collaboratorPermission(target, login),
          listIssues: () => Effect.succeed([issue(1)]),
          listIssueEvents: () =>
            Effect.succeed([
              {
                id: 1,
                event: "labeled",
                labelName: "needs-triage",
                actorLogin: "maintainer",
                createdAtMillis: 1_000,
              },
              { id: 2, event: "labeled", labelName: "needs-triage", actorLogin, createdAtMillis: 1_500 },
            ]),
        }),
      ),
    ),
  );

  it.effect("carries the trimmed issue title and its link on a label event", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubTrackerInstance(client, Effect.succeed({ ...registryState }));
      const events = yield* source
        .observe([subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }])])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.deepStrictEqual(
        [...events].map(({ subject }) => subject),
        [{ title: "Fix login", url: "https://github.com/acme/example/issues/1" }],
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: () => Effect.succeed([issueWith(1, { title: "  Fix login " })]),
          listIssueEvents: labelEvents,
        }),
      ),
    ),
  );

  it.effect("carries the creating Workflow lineage into issue label events", () =>
    Effect.gen(function* () {
      const inherited = { root: LineageId.make("issue:root"), parent: null, hop: 4 } as const;
      const item = keyOf(WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }));
      const artifacts = {
        record: () => Effect.die("unused"),
        all: Effect.die("unused"),
        byLineage: () => Effect.die("unused"),
        origin: () =>
          Effect.succeed(
            WorkflowActionOrigin.make({
              item,
              workflow,
              attempt: RunId.make("creating-run"),
              writeKey: "create-issue",
              lineage: inherited,
            }),
          ),
        removePublications: () => Effect.die("unused"),
      } satisfies WorkflowArtifactStoreService;
      const client = yield* GitHubClient;
      const [event] = triggerEventsOf(
        yield* githubTrackerInstance(client, Effect.succeed({ ...registryState }), artifacts)
          .observe([
            subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }]),
          ])
          .pipe(Stream.take(1), Stream.runCollect),
      );

      assert.deepStrictEqual(
        event?.cause,
        Cause.cases.Cogwork.make({
          origin: item,
          lineage: inherited,
        }),
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: () => Effect.succeed([issue(1)]),
          listIssueEvents: () =>
            Effect.succeed([
              {
                id: 1,
                event: "labeled",
                labelName: "needs-triage",
                actorLogin: "maintainer",
                createdAtMillis: 1_500,
              },
            ]),
          listTriggerComments: () => Effect.succeed([]),
        }),
      ),
    ),
  );

  it.effect("ranks issue events by the configured priority field", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const events = yield* githubTrackerInstance(
        client,
        Effect.succeed({ workspaces: [prioritizedWorkspace], failures: [] }),
      )
        .observe([subscription("github.issue-has-label", "label", [{ id: "label", value: "needs-triage" }])])
        .pipe(Stream.take(2), Stream.runCollect);

      assert.deepStrictEqual(
        Array.from(events, (event) => [event.key, event.priority]),
        [
          [WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: firstIssueId }), "urgent"],
          [WorkItemRef.cases.Issue.make({ workspace: workspaceId, id: secondIssueId }), "medium"],
        ],
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          ...issueReads,
          listIssues: () => Effect.succeed([issue(1), issue(2)]),
          listIssueEvents: labelEvents,
          listTriggerComments: () => Effect.succeed([]),
          listPriorityFields: () => Effect.succeed([{ id: priorityFieldId, name: "Priority" }]),
          listIssueFieldValues: () => Effect.succeed(new Map([[1, new Map([[42, "Urgent"]])]])),
        }),
      ),
    ),
  );
});
