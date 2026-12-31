import { GitHubIssueFieldId, WorkItemId, WorkspaceConfig } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import { GitHubClient, type RawIssue } from "../github/client";
import { LinearClient } from "../linear/client";
import type { RegisteredWorkspace } from "../projector";
import { runCriticalCaller } from "../testing/request-caller";
import { IssueTracker } from "./issue-tracker";
import { routedLayer } from "./issue-tracker-router";

const id = (value: string) => WorkItemId.make(value);

const workspaceOf = (
  workspaceId: string,
  issueTracker: (typeof WorkspaceConfig.Encoded)["issueTracker"],
  repository?: string,
) =>
  Schema.decodeEffect(WorkspaceConfig)({
    id: workspaceId,
    displayName: workspaceId,
    checkoutPath: `/repos/${workspaceId}`,
    issueTracker,
  }).pipe(
    Effect.map((config): RegisteredWorkspace => ({
      source: `${workspaceId}.workspace.ts`,
      contributions: [],
      repository,
      config,
    })),
  );

const githubWorkspaceOf = () =>
  workspaceOf("gh", { type: "github", priority: { field: 42 } }, "acme/example");
const linearWorkspaceOf = () => workspaceOf("lin", { type: "linear", teams: ["AUD"] });

const githubIssue = (number: number, isPullRequest = false): RawIssue => ({
  nodeId: `node-${number}`,
  number,
  title: `Login bug ${number}`,
  url: `https://github.com/acme/example/issues/${number}`,
  labels: ["needs-triage"],
  assignees: ["maintainer"],
  isPullRequest,
  openBlockers: 0,
  body: `Body ${number}`,
  state: "open",
  createdAtMillis: 1_000,
  updatedAtMillis: 2_000,
});

const githubClient = Layer.mock(GitHubClient, {
  authenticatedLogin: () => Effect.succeed("cogwork-bot"),
  collaboratorPermission: () => Effect.succeed("write"),
  listIssues: (_repo, query) =>
    Effect.succeed(query?.since === 5_000 ? [githubIssue(3)] : [githubIssue(1), githubIssue(2, true)]),
  listIssueEvents: () =>
    Effect.succeed([
      {
        id: 1,
        event: "labeled",
        labelName: "needs-triage",
        actorLogin: "maintainer",
        createdAtMillis: 1_100,
      },
      {
        id: 2,
        event: "labeled",
        labelName: "ready-for-agent",
        actorLogin: "maintainer",
        createdAtMillis: 1_200,
      },
      {
        id: 3,
        event: "labeled",
        labelName: "needs-triage",
        actorLogin: "maintainer",
        createdAtMillis: 1_300,
      },
    ]),
  listTriggerComments: () =>
    Effect.succeed([
      {
        id: 10,
        authorLogin: "person",
        authorAssociation: "MEMBER",
        authorType: "User",
        body: "Over the limit",
        createdAtMillis: 1_600,
      },
    ]),
  listLabels: () => Effect.succeed(["needs-triage", "ready-for-agent"]),
  readIssue: (_repo, number) => Effect.succeed(githubIssue(number)),
  readIssueIfPresent: (_repo, number) => Effect.succeedSome(githubIssue(number)),
  listAllComments: () =>
    Effect.succeed([
      {
        id: 9,
        authorLogin: "person",
        authorAssociation: "MEMBER",
        body: "Same as #4",
        createdAtMillis: 1_500,
      },
    ]),
  listPriorityFields: () => Effect.succeed([{ id: GitHubIssueFieldId.make(42), name: "Priority" }]),
  listIssueFieldValues: () => Effect.succeed(new Map([[1, new Map([[42, "Urgent"]])]])),
});

const linearIssue = (createdAtMillis: number) => ({
  id: "linear-id",
  identifier: "AUD-7",
  title: "Audit export",
  url: "https://linear.app/acme/issue/AUD-7",
  labels: ["needs-triage"],
  assignees: ["owner"],
  stateName: "Todo",
  stateType: "unstarted",
  openBlockerIds: ["AUD-3"],
  priority: "high" as const,
  updatedAtMillis: 3_000,
  changedAtMillis: 3_500,
  createdAtMillis,
  coordinationComments: [],
});

const linearClient = Layer.mock(LinearClient, {
  observeIssues: () => Effect.succeed([linearIssue(2_500)]),
  observeOpenIssuesSince: (_ref, updatedSince) => Effect.succeed([linearIssue(updatedSince)]),
  readProse: () =>
    Effect.succeed({
      body: "Linear body",
      comments: [
        { id: "c", authorId: "owner", authorAssociation: "MEMBER", body: "note", createdAtMillis: 4 },
      ],
    }),
  issueAssignees: () => Effect.succeed(["owner"]),
  labelAppliedAt: (_ref, _issue, label) => Effect.succeed(label === "needs-triage" ? 3_500 : null),
  readTriggerProse: () =>
    Effect.succeed({
      body: "Linear body",
      comments: [
        { id: "c", authorId: "owner", authorAssociation: "MEMBER", body: "note", createdAtMillis: 4 },
        { id: "d", authorId: "guest", authorAssociation: "NONE", body: "hi", createdAtMillis: 5 },
      ],
    }),
  listLabels: () => Effect.succeed(["needs-triage"]),
});

const trackerLayer = routedLayer.pipe(
  Layer.provide([githubClient, linearClient]),
  Layer.merge(runCriticalCaller),
);

describe("routed issue tracker reads", () => {
  it.effect("observes open GitHub issues with the configured priority field", () =>
    Effect.gen(function* () {
      const githubWorkspace = yield* githubWorkspaceOf();
      const tracker = yield* IssueTracker;
      const items = yield* tracker.observe(githubWorkspace);
      assert.deepStrictEqual(
        items.map(({ id, title, assignees, priority, states }) => ({
          id,
          title,
          assignees,
          priority,
          states,
        })),
        [
          {
            id: id("#1"),
            title: "Login bug 1",
            assignees: ["maintainer"],
            priority: "urgent",
            states: ["needs-triage"],
          },
        ],
      );
    }).pipe(Effect.provide(trackerLayer)),
  );

  it.effect("reads GitHub prose and assignees for one issue", () =>
    Effect.gen(function* () {
      const githubWorkspace = yield* githubWorkspaceOf();
      const tracker = yield* IssueTracker;
      const prose = yield* tracker.readProse(githubWorkspace, id("#1"));
      const assignees = yield* tracker.assignees(githubWorkspace, id("#1"));
      assert.strictEqual(prose.body, "Body 1");
      assert.deepStrictEqual(
        prose.comments.map(({ author, body }) => ({ author, body })),
        [{ author: "person", body: "Same as #4" }],
      );
      assert.deepStrictEqual(assignees, ["maintainer"]);
    }).pipe(Effect.provide(trackerLayer)),
  );

  it.effect("observes Linear issues and reads their prose and assignees", () =>
    Effect.gen(function* () {
      const linearWorkspace = yield* linearWorkspaceOf();
      const tracker = yield* IssueTracker;
      const items = yield* tracker.observe(linearWorkspace);
      const prose = yield* tracker.readProse(linearWorkspace, id("AUD-7"));
      const assignees = yield* tracker.assignees(linearWorkspace, id("AUD-7"));
      assert.deepStrictEqual(
        items.map(({ id, priority, openBlockers, states }) => ({ id, priority, openBlockers, states })),
        [{ id: id("AUD-7"), priority: "high", openBlockers: 1, states: ["needs-triage", "Todo"] }],
      );
      assert.strictEqual(prose.body, "Linear body");
      assert.deepStrictEqual(assignees, ["owner"]);
    }).pipe(Effect.provide(trackerLayer)),
  );

  it.effect("lists GitHub issues changed since a cursor through the observe listing", () =>
    Effect.gen(function* () {
      const githubWorkspace = yield* githubWorkspaceOf();
      const tracker = yield* IssueTracker;
      const observed = yield* tracker.observe(githubWorkspace);
      const changed = yield* tracker.openItemsChangedSince(githubWorkspace, () => 5_000);
      assert.deepStrictEqual(
        observed.map(({ id, lastTouchedAtMillis }) => ({ id, lastTouchedAtMillis })),
        [{ id: id("#1"), lastTouchedAtMillis: 2_000 }],
      );
      assert.deepStrictEqual(changed, {
        targets: [
          {
            target: "acme/example",
            items: [
              {
                id: id("#3"),
                title: "Login bug 3",
                url: "https://github.com/acme/example/issues/3",
                assignees: ["maintainer"],
                openBlockers: 0,
                priority: "medium",
                states: ["needs-triage"],
                open: true,
                labels: ["needs-triage"],
                createdAtMillis: 1_000,
                lastTouchedAtMillis: 2_000,
                changedAtMillis: 2_000,
              },
            ],
          },
        ],
        failures: [],
      });
    }).pipe(Effect.provide(trackerLayer)),
  );

  it.effect("reads GitHub label history, trigger prose, and labels", () =>
    Effect.gen(function* () {
      const githubWorkspace = yield* githubWorkspaceOf();
      const tracker = yield* IssueTracker;
      const appliedAt = yield* tracker.labelAppliedAt(githubWorkspace, id("#1"), "needs-triage");
      const neverApplied = yield* tracker.labelAppliedAt(githubWorkspace, id("#1"), "wontfix");
      const prose = yield* tracker.readTriggerProse(githubWorkspace, id("#1"));
      const labels = yield* tracker.listLabels(githubWorkspace);
      assert.strictEqual(appliedAt, 1_300);
      assert.isNull(neverApplied);
      assert.deepStrictEqual(prose, {
        body: "Body 1",
        comments: [
          {
            id: "10",
            author: "person",
            authorAssociation: "MEMBER",
            authoredByPerson: true,
            body: "Over the limit",
            createdAtMillis: 1_600,
          },
        ],
      });
      assert.deepStrictEqual(labels, ["needs-triage", "ready-for-agent"]);
    }).pipe(Effect.provide(trackerLayer)),
  );

  it.effect("lists Linear issues changed since a cursor and reads label history, prose, and labels", () =>
    Effect.gen(function* () {
      const linearWorkspace = yield* linearWorkspaceOf();
      const tracker = yield* IssueTracker;
      const changed = yield* tracker.openItemsChangedSince(linearWorkspace, () => 3_000);
      const appliedAt = yield* tracker.labelAppliedAt(linearWorkspace, id("AUD-7"), "needs-triage");
      const prose = yield* tracker.readTriggerProse(linearWorkspace, id("AUD-7"));
      const labels = yield* tracker.listLabels(linearWorkspace);
      assert.deepStrictEqual(changed, {
        targets: [
          {
            target: "AUD",
            items: [
              {
                id: id("AUD-7"),
                title: "Audit export",
                url: "https://linear.app/acme/issue/AUD-7",
                assignees: ["owner"],
                openBlockers: 1,
                openBlockerIds: ["AUD-3"],
                priority: "high",
                states: ["needs-triage", "Todo"],
                open: true,
                labels: ["needs-triage"],
                createdAtMillis: 3_000,
                lastTouchedAtMillis: 3_000,
                changedAtMillis: 3_500,
              },
            ],
          },
        ],
        failures: [],
      });
      assert.strictEqual(appliedAt, 3_500);
      assert.deepStrictEqual(
        prose.comments.map(({ id, authoredByPerson }) => ({ id, authoredByPerson })),
        [
          { id: "c", authoredByPerson: true },
          { id: "d", authoredByPerson: false },
        ],
      );
      assert.deepStrictEqual(labels, ["needs-triage"]);
    }).pipe(Effect.provide(trackerLayer)),
  );
});

const githubIssueTitled = (title: string) => Object.assign(githubIssue(1), { title });
const linearIssueTitled = (title: string) => Object.assign(linearIssue(2_500), { title });

const targetNamingGitHubClient = Layer.mock(GitHubClient, {
  listIssues: ({ name, connectionId }) => Effect.succeed([githubIssueTitled(`${name} ${connectionId}`)]),
});

const targetNamingLinearClient = Layer.mock(LinearClient, {
  observeIssues: ({ team, account }) =>
    Effect.succeed([linearIssueTitled(`${team} ${account.connectionId}`)]),
});

const targetNamingTracker = routedLayer.pipe(
  Layer.provide([targetNamingGitHubClient, targetNamingLinearClient]),
  Layer.merge(runCriticalCaller),
);

const rebindings = [
  {
    change: "repository",
    before: workspaceOf("same", { type: "github" }, "acme/first"),
    after: workspaceOf("same", { type: "github" }, "acme/second"),
    titles: ["first undefined", "second undefined"],
  },
  {
    change: "teams",
    before: workspaceOf("same", { type: "linear", teams: ["AUD"] }),
    after: workspaceOf("same", { type: "linear", teams: ["FEL"] }),
    titles: ["AUD undefined", "FEL undefined"],
  },
  {
    change: "Connection",
    before: workspaceOf("same", { type: "linear", teams: ["AUD"], connectionId: "linear/first" }),
    after: workspaceOf("same", { type: "linear", teams: ["AUD"], connectionId: "linear/second" }),
    titles: ["AUD linear/first", "AUD linear/second"],
  },
];

it.effect.each(rebindings)(
  "the shared item list of a Workspace is not used after its $change changes",
  ({ before, after, titles }) =>
    Effect.gen(function* () {
      const tracker = yield* IssueTracker;
      const lists = yield* Effect.forEach(
        [yield* before, yield* after],
        (workspace) => tracker.observe(workspace, "shared"),
        { concurrency: 1 },
      );

      assert.deepStrictEqual(
        lists.flat().map(({ title }) => title),
        titles,
      );
    }).pipe(Effect.provide(targetNamingTracker)),
);

class DeletedComments extends Context.Service<DeletedComments, Ref.Ref<ReadonlyArray<string>>>()(
  "@cogwork/engine/issue-tracker/issue-tracker-router.test/DeletedComments",
) {
  static readonly layer = Layer.effect(DeletedComments, Ref.make<ReadonlyArray<string>>([]));
}

const parkNotice = (marker: string) => `Cogwork stopped work.\n\n${marker}`;

const parkNoticeGitHubClient = Layer.unwrap(
  Effect.map(DeletedComments, (deleted) =>
    Layer.mock(GitHubClient, {
      authenticatedLogin: () => Effect.succeed("cogwork-bot"),
      listTriggerComments: () =>
        Effect.succeed([
          {
            id: 11,
            authorLogin: "cogwork-bot",
            authorAssociation: "MEMBER",
            body: parkNotice("<!-- cogwork:write key=park%3Aissue%3Agh%3A%25231%3A1 -->"),
            createdAtMillis: 1,
          },
        ]),
      deleteComment: (_repo, commentId) =>
        Ref.update(deleted, (comments) => [...comments, `github ${commentId}`]),
    }),
  ),
);

const parkNoticeLinearClient = Layer.unwrap(
  Effect.map(DeletedComments, (deleted) =>
    Layer.mock(LinearClient, {
      authenticatedUserId: () => Effect.succeed("cogwork-app"),
      readTriggerProse: () =>
        Effect.succeed({
          body: "",
          comments: [
            {
              id: "lin-12",
              authorId: "cogwork-app",
              authorAssociation: "NONE" as const,
              body: parkNotice("cogwork:write key=park%3Aissue%3Alin%3AAUD-7%3A1"),
              createdAtMillis: 1,
            },
          ],
        }),
      deleteComment: (_ref, commentId) =>
        Ref.update(deleted, (comments) => [...comments, `linear ${commentId}`]),
    }),
  ),
);

const parkNoticeTrackerLayer = routedLayer.pipe(
  Layer.provide([parkNoticeGitHubClient, parkNoticeLinearClient]),
  Layer.provideMerge(DeletedComments.layer),
  Layer.merge(runCriticalCaller),
);

describe("routed park notice deletes", () => {
  it.effect("deletes the park notices through the tracker of each workspace", () =>
    Effect.gen(function* () {
      const githubWorkspace = yield* githubWorkspaceOf();
      const linearWorkspace = yield* linearWorkspaceOf();
      const tracker = yield* IssueTracker;

      yield* tracker.deleteParkNotices(githubWorkspace, id("#1"));
      yield* tracker.deleteParkNotices(linearWorkspace, id("AUD-7"));

      assert.deepStrictEqual(yield* Ref.get(yield* DeletedComments), ["github 11", "linear lin-12"]);
    }).pipe(Effect.provide(parkNoticeTrackerLayer)),
  );
});
