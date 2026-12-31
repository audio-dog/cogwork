import {
  IssueTrackerType,
  SourceControlType,
  WorkItemId,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import type { WorkspaceIssueTrackerBinding } from "../projects/projector";
import { runCriticalCaller } from "../testing/request-caller";
import { GitHubClient, type GitHubClientService, type RawIssue, type RawIssueComment } from "./client";
import { issueActionsOf, issueReadsOf } from "./host";
import { wireCodec } from "./markers";

const workspace: WorkspaceIssueTrackerBinding = {
  repository: "acme/example",
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("github-workspace"),
    displayName: "Test workspace",
    checkoutPath: "/repos/example",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    linearHistory: false,
  }),
};
const allowlistedWorkspace: WorkspaceIssueTrackerBinding = {
  repository: "acme/example",
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("github-workspace"),
    displayName: "Test workspace",
    checkoutPath: "/repos/example",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    sourceControl: {
      type: SourceControlType.make("github"),
      connectionId: "unbound",
      botAllowlist: ["release-bot"],
    },
    linearHistory: false,
  }),
};
const issueId = WorkItemId.make("#7");

const issue = (labels: ReadonlyArray<string>, isPullRequest = false): RawIssue => ({
  nodeId: "issue-7",
  number: 7,
  title: "Fix login",
  url: "https://github.com/acme/example/issues/7",
  labels,
  assignees: [],
  isPullRequest,
  openBlockers: 0,
  body: "",
  state: "open",
  createdAtMillis: 0,
});

class GitHubCalls extends Context.Service<
  GitHubCalls,
  {
    readonly labels: Ref.Ref<ReadonlyArray<string>>;
    readonly comments: Ref.Ref<ReadonlyArray<string>>;
    readonly issueQueries: Ref.Ref<ReadonlyArray<unknown>>;
    readonly deletedComments: Ref.Ref<ReadonlyArray<number>>;
    readonly permissionReads: Ref.Ref<ReadonlyArray<string>>;
  }
>()("@cogwork/engine/github/host.test/GitHubCalls") {}

const clientLayer = (
  client: (calls: GitHubCalls["Service"]) => Layer.PartialEffectful<GitHubClientService>,
  initialLabels: ReadonlyArray<string> = [],
) =>
  Layer.unwrap(Effect.map(GitHubCalls, (calls) => Layer.mock(GitHubClient, client(calls)))).pipe(
    Layer.provideMerge(
      Layer.effect(
        GitHubCalls,
        Effect.all(
          {
            labels: Ref.make(initialLabels),
            comments: Ref.make<ReadonlyArray<string>>([]),
            issueQueries: Ref.make<ReadonlyArray<unknown>>([]),
            deletedComments: Ref.make<ReadonlyArray<number>>([]),
            permissionReads: Ref.make<ReadonlyArray<string>>([]),
          },
          { concurrency: 1 },
        ),
      ),
    ),
    Layer.merge(runCriticalCaller),
  );

const trackerLayer = (initial: ReadonlyArray<string>, options: { readonly dropLabelWrites?: boolean } = {}) =>
  clientLayer(
    ({ labels, comments }) => ({
      readIssue: () => Effect.map(Ref.get(labels), issue),
      addLabel: (_repo, _number, label) =>
        options.dropLabelWrites ? Effect.void : Ref.update(labels, (current) => [...current, label]),
      removeLabel: (_repo, _number, label) =>
        Ref.update(labels, (current) => current.filter((candidate) => candidate !== label)),
      createComment: (_repo, _number, body) =>
        Ref.update(comments, (current) => [...current, body]).pipe(Effect.map(() => ({ id: 1 }))),
    }),
    initial,
  );

describe("GitHub Workflow label writes", () => {
  it.effect("changes the labels and posts no comment", () =>
    Effect.gen(function* () {
      const actions = issueActionsOf(yield* GitHubClient);
      const { labels, comments } = yield* GitHubCalls;

      yield* actions.addLabels(workspace, issueId, ["wontfix"]);
      yield* actions.removeLabel(workspace, issueId, "needs-triage");
      yield* actions.removeLabel(workspace, issueId, "needs-info");

      assert.deepStrictEqual(yield* Ref.get(labels), ["wontfix"]);
      assert.deepStrictEqual(yield* Ref.get(comments), []);
    }).pipe(Effect.provide(trackerLayer(["needs-triage"]))),
  );

  it.effect("fails when the read-back does not show the label", () =>
    Effect.gen(function* () {
      const actions = issueActionsOf(yield* GitHubClient);

      const error = yield* Effect.flip(actions.addLabels(workspace, issueId, ["wontfix"]));

      assert.strictEqual(error.reason, "unavailable");
      assert.include(error.message, "not confirmed by read-back");
    }).pipe(Effect.provide(trackerLayer([], { dropLabelWrites: true }))),
  );
});

const comment = (
  id: number,
  authorLogin: string,
  authorAssociation: string,
  authorType: string,
  body = "",
): RawIssueComment => ({
  id,
  authorLogin,
  authorAssociation,
  authorType,
  body,
  createdAtMillis: id,
});

const collaboratorPermissions = new Map([
  ["maintainer", "write"],
  ["administrator", "admin"],
  ["org-reader", "read"],
  ["triager", "read"],
]);

const permissionReadingClient = clientLayer(({ permissionReads }) => ({
  authenticatedLogin: () => Effect.succeed("connected-account"),
  collaboratorPermission: (_repo, login) =>
    Ref.update(permissionReads, (current) => [...current, login]).pipe(
      Effect.as(collaboratorPermissions.get(login) ?? "none"),
    ),
  readIssue: () => Effect.succeed(issue([])),
  listTriggerComments: () =>
    Effect.succeed([
      comment(1, "maintainer", "MEMBER", "User"),
      comment(2, "administrator", "OWNER", "User"),
      comment(3, "connected-account", "MEMBER", "User"),
      comment(4, "org-reader", "MEMBER", "User"),
      comment(5, "triager", "COLLABORATOR", "User"),
      comment(6, "dependabot[bot]", "MEMBER", "Bot"),
      comment(7, "release-bot", "MEMBER", "User"),
      comment(8, "stranger", "NONE", "User"),
      comment(9, "contributor", "CONTRIBUTOR", "User"),
      comment(10, "maintainer", "MEMBER", "User", wireCodec.encode({ name: "agent-note", pairs: "" })),
    ]),
}));

describe("GitHub trigger prose", () => {
  it.effect("marks a comment as a person's only when GitHub gives its author write access", () =>
    Effect.gen(function* () {
      const prose = yield* issueReadsOf(yield* GitHubClient).readTriggerProse(allowlistedWorkspace, issueId);
      const { permissionReads } = yield* GitHubCalls;

      assert.deepStrictEqual(
        prose.comments.map(({ author, authoredByPerson }) => ({ author, authoredByPerson })),
        [
          { author: "maintainer", authoredByPerson: true },
          { author: "administrator", authoredByPerson: true },
          { author: "connected-account", authoredByPerson: true },
          { author: "org-reader", authoredByPerson: false },
          { author: "triager", authoredByPerson: false },
          { author: "dependabot[bot]", authoredByPerson: false },
          { author: "release-bot", authoredByPerson: false },
          { author: "stranger", authoredByPerson: false },
          { author: "contributor", authoredByPerson: false },
          { author: "maintainer", authoredByPerson: false },
        ],
      );
      assert.deepStrictEqual(yield* Ref.get(permissionReads), [
        "maintainer",
        "administrator",
        "org-reader",
        "triager",
      ]);
    }).pipe(Effect.provide(permissionReadingClient)),
  );
});

const listingLayer = (issues: ReadonlyArray<RawIssue>) =>
  clientLayer(({ issueQueries }) => ({
    listIssues: (_repo, query) =>
      Ref.update(issueQueries, (current) => [...current, query]).pipe(Effect.as(issues)),
  }));

describe("GitHub issue listing", () => {
  it.effect("asks GitHub for open issues since a cursor, when observing, and by label", () =>
    Effect.gen(function* () {
      const reads = issueReadsOf(yield* GitHubClient);
      const { issueQueries } = yield* GitHubCalls;

      yield* reads.observe(workspace);
      yield* reads.openItemsChangedSince(workspace, () => 1);
      yield* reads.openItemsWithLabel(workspace, "needs-triage");

      assert.deepStrictEqual(yield* Ref.get(issueQueries), [
        { state: "open" },
        { state: "open", since: 1 },
        { state: "open", label: "needs-triage" },
      ]);
    }).pipe(Effect.provide(listingLayer([issue([])]))),
  );

  it.effect.each([
    { name: "an issue", isPullRequest: false, read: [issueId] },
    { name: "a pull request", isPullRequest: true, read: [] },
  ])("reads $name by its number only when the listing would list it", ({ isPullRequest, read }) =>
    Effect.gen(function* () {
      const item = yield* issueReadsOf(yield* GitHubClient).readItem(workspace, issueId);

      assert.deepStrictEqual(item === null ? [] : [item.id], read);
    }).pipe(
      Effect.provide(clientLayer(() => ({ readIssue: () => Effect.succeed(issue([], isPullRequest)) }))),
    ),
  );

  it.effect("omits the lower bound when it lists issues changed since the epoch", () =>
    Effect.gen(function* () {
      const { issueQueries } = yield* GitHubCalls;

      yield* issueReadsOf(yield* GitHubClient).openItemsChangedSince(workspace, () => 0);

      assert.deepStrictEqual(yield* Ref.get(issueQueries), [{ state: "open" }]);
    }).pipe(Effect.provide(listingLayer([]))),
  );
});

const parkNotice = (id: number, body: string, authorLogin = "cogwork-bot") =>
  comment(id, authorLogin, "MEMBER", "User", body);

describe("GitHub park notices", () => {
  it.effect("deletes only Cogwork's comments that carry a park notice marker", () =>
    Effect.gen(function* () {
      const { deletedComments } = yield* GitHubCalls;

      yield* issueActionsOf(yield* GitHubClient).deleteParkNotices(workspace, issueId);

      assert.deepStrictEqual(yield* Ref.get(deletedComments), [1, 5]);
    }).pipe(
      Effect.provide(
        clientLayer(({ deletedComments }) => ({
          authenticatedLogin: () => Effect.succeed("cogwork-bot"),
          listTriggerComments: () =>
            Effect.succeed([
              parkNotice(
                1,
                "Cogwork stopped work.\n\n<!-- cogwork:write key=park%3Aissue%3Agh%3A%25237%3A1000 -->",
              ),
              parkNotice(
                2,
                "Plan posted.\n\n<!-- cogwork:write key=issue%3Agh%3A%25237%3Aimplement%3A1%3A0 -->",
              ),
              parkNotice(3, "<!-- cogwork:agent-note --> park: noted"),
              parkNotice(4, "Please park this one."),
              parkNotice(
                5,
                "Cogwork stopped work.\n\n<!-- cogwork:write key=park%3Aissue%3Agh%3A%25237%3A2000 -->",
              ),
              parkNotice(
                6,
                "Quoting it:\n\n<!-- cogwork:write key=park%3Aissue%3Agh%3A%25237%3A1000 -->",
                "maintainer",
              ),
            ]),
          deleteComment: (_repo, commentId) =>
            Ref.update(deletedComments, (current) => [...current, commentId]),
        })),
      ),
    ),
  );
});
