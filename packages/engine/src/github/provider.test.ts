import {
  ConnectionId,
  IssueTrackerType,
  LineageId,
  RunId,
  WorkflowActionOrigin,
  WorkflowId,
  WorkItemKey,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";

import type { RegisteredWorkspace } from "../projects/projector";
import { readOnlyRegistry, WorkspaceRegistry } from "../projects/registry-service";
import { SourceControlProvider } from "../source-control";
import { runCriticalCaller } from "../testing/request-caller";
import { GitHubClient, type RawIssueComment, type RawPull } from "./client";
import { wireCodec } from "./markers";
import { layer } from "./provider";

const actor = "cogwork-bot";
const reviewer = "maintainer";
const summary = "Pushed the review fixes.";

const workspace: RegisteredWorkspace = {
  source: "control-store:cogwork",
  repository: "colonylabs/cogwork",
  contributions: [],
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("cogwork"),
    displayName: "cogwork",
    checkoutPath: "/repos/cogwork",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    linearHistory: false,
  }),
};

const openPull = (number: number, overrides: Partial<RawPull>): RawPull => ({
  number,
  url: `https://github.com/colonylabs/cogwork/pull/${number}`,
  authorLogin: actor,
  authorAssociation: "OWNER",
  draft: false,
  headSha: `sha-${number}`,
  baseRef: "main",
  headRef: `${number}-work-item`,
  headRepository: "colonylabs/cogwork",
  closingIssueNumbers: [],
  updatedAtMillis: 0,
  ...overrides,
});

const pullRequest = {
  number: 943,
  url: "https://github.com/colonylabs/cogwork/pull/943",
  headBranch: "903-follow-up",
  baseBranch: "main",
};

const origin = (writeKey: string) =>
  WorkflowActionOrigin.make({
    item: WorkItemKey.make("pull-request:cogwork:943"),
    workflow: WorkflowId.make("follow-up"),
    attempt: RunId.make("run-1"),
    writeKey,
    lineage: { root: LineageId.make("pull-request:cogwork:943"), parent: null, hop: 0 },
  });

const visibleText = (body: string) =>
  wireCodec
    .scan(body)
    .reduceRight((text, { start, end }) => text.slice(0, start) + text.slice(end), body)
    .trim();

class GitHubWriteProbe extends Context.Service<
  GitHubWriteProbe,
  {
    readonly comments: Ref.Ref<ReadonlyArray<RawIssueComment>>;
    readonly requested: Ref.Ref<Array<string>>;
    readonly closed: Ref.Ref<ReadonlyArray<number>>;
    readonly stackWrites: Ref.Ref<ReadonlyArray<string>>;
  }
>()("@cogwork/engine/github/provider.test/GitHubWriteProbe") {
  static readonly layer = Layer.effect(
    GitHubWriteProbe,
    Effect.all(
      {
        comments: Ref.make<ReadonlyArray<RawIssueComment>>([]),
        requested: Ref.make<Array<string>>([]),
        closed: Ref.make<ReadonlyArray<number>>([]),
        stackWrites: Ref.make<ReadonlyArray<string>>([]),
      },
      { concurrency: 1 },
    ),
  );
}

const clientLayer = Layer.unwrap(
  Effect.map(GitHubWriteProbe, ({ comments, requested, closed, stackWrites }) =>
    Layer.mock(GitHubClient, {
      authenticatedLogin: () => Effect.succeed("cogwork-bot"),
      listPulls: () =>
        Effect.succeed([
          openPull(1440, { closingIssueNumbers: [1430], stack: { number: 3, position: 1, size: 2 } }),
          openPull(1441, {
            baseRef: "1440-work-item",
            authorAssociation: "NONE",
            draft: true,
            stack: { number: 3, position: 2, size: 2 },
          }),
          openPull(1442, { authorLogin: "a-person", authorAssociation: "NONE" }),
          openPull(1443, {
            authorLogin: "a-member",
            authorAssociation: "MEMBER",
            headRepository: "a-person/cogwork",
          }),
          openPull(1445, { authorLogin: "an-org-reader", authorAssociation: "MEMBER" }),
        ]),
      collaboratorPermission: (_target, login) => Effect.succeed(login === "a-member" ? "write" : "read"),
      listAllComments: () => Ref.get(comments),
      createComment: (_target, _number, body) =>
        Ref.update(comments, (current) => [
          ...current,
          { id: current.length, authorLogin: actor, authorAssociation: "OWNER", body, createdAtMillis: 0 },
        ]),
      listRequestedReviewers: () => Ref.get(requested),
      requestReview: (_target, _number, login) => Ref.update(requested, (current) => [...current, login]),
      closeIssue: (_target, number) => Ref.update(closed, (current) => [...current, number]),
      createStack: (_target, pullRequests) =>
        Ref.update(stackWrites, (current) => [...current, `create ${pullRequests.join(",")}`]).pipe(
          Effect.as(7),
        ),
      addToStack: (_target, stack, pullRequests) =>
        Ref.update(stackWrites, (current) => [...current, `add ${stack} ${pullRequests.join(",")}`]).pipe(
          Effect.as(stack),
        ),
    }),
  ),
);

const providerLayer = layer.pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      clientLayer,
      Layer.succeed(WorkspaceRegistry, readOnlyRegistry({ workspaces: [workspace], failures: [] })),
      runCriticalCaller,
    ),
  ),
  Layer.provideMerge(GitHubWriteProbe.layer),
);

it.effect(
  "a pushing follow-up round writes one visible comment and one review request, even when repeated",
  () =>
    Effect.gen(function* () {
      const provider = yield* SourceControlProvider;
      const probe = yield* GitHubWriteProbe;

      yield* Effect.forEach(
        ["first", "repeat"],
        () =>
          Effect.all(
            [
              provider.recordPullRequestPush(workspace, pullRequest, origin("write-0")),
              provider.requestReview(workspace, pullRequest, reviewer, origin("write-1")),
              provider.commentPullRequest(workspace, pullRequest, summary, origin("write-2")),
            ],
            { concurrency: 1, discard: true },
          ),
        { concurrency: 1 },
      );

      assert.deepStrictEqual(
        (yield* Ref.get(probe.comments)).map(({ body }) => visibleText(body)),
        [summary],
      );
      assert.deepStrictEqual(yield* Ref.get(probe.requested), [reviewer]);
    }).pipe(Effect.provide(providerLayer)),
);

it.effect("posts a comment on a pull request, then closes it", () =>
  Effect.gen(function* () {
    const provider = yield* SourceControlProvider;
    const probe = yield* GitHubWriteProbe;

    yield* provider.closePullRequest(workspace, pullRequest, summary);

    assert.deepStrictEqual(
      (yield* Ref.get(probe.comments)).map(({ body }) => body),
      [summary],
    );
    assert.deepStrictEqual(yield* Ref.get(probe.closed), [pullRequest.number]);
  }).pipe(Effect.provide(providerLayer)),
);

it.effect(
  "fails the open pull request read of a Workspace with no source control target, and lists no branch",
  () =>
    Effect.gen(function* () {
      const provider = yield* SourceControlProvider;
      const noTarget = { ...workspace, repository: undefined };

      assert.strictEqual(
        (yield* Effect.flip(provider.openPullRequests(noTarget))).message,
        "GitHub source control target is not configured",
      );
      assert.deepStrictEqual(yield* provider.openPullRequestBranches(noTarget, "fresh"), []);
    }).pipe(Effect.provide(providerLayer)),
);

it.effect(
  "lists each open pull request with its link key facts, author trust, connected account, and stack, no filter",
  () =>
    Effect.gen(function* () {
      const provider = yield* SourceControlProvider;

      assert.deepStrictEqual(yield* provider.openPullRequests(workspace), [
        {
          number: 1440,
          headBranch: "1440-work-item",
          baseBranch: "main",
          draft: false,
          author: actor,
          byConnectedAccount: true,
          trustedAuthor: true,
          closingIssueNumbers: [1430],
          sameRepositoryHead: true,
          stack: { number: 3, position: 1, size: 2 },
        },
        {
          number: 1441,
          headBranch: "1441-work-item",
          baseBranch: "1440-work-item",
          draft: true,
          author: actor,
          byConnectedAccount: true,
          trustedAuthor: true,
          closingIssueNumbers: [],
          sameRepositoryHead: true,
          stack: { number: 3, position: 2, size: 2 },
        },
        {
          number: 1442,
          headBranch: "1442-work-item",
          baseBranch: "main",
          draft: false,
          author: "a-person",
          byConnectedAccount: false,
          trustedAuthor: false,
          closingIssueNumbers: [],
          sameRepositoryHead: true,
          stack: null,
        },
        {
          number: 1443,
          headBranch: "1443-work-item",
          baseBranch: "main",
          draft: false,
          author: "a-member",
          byConnectedAccount: false,
          trustedAuthor: true,
          closingIssueNumbers: [],
          sameRepositoryHead: false,
          stack: null,
        },
        {
          number: 1445,
          headBranch: "1445-work-item",
          baseBranch: "main",
          draft: false,
          author: "an-org-reader",
          byConnectedAccount: false,
          trustedAuthor: false,
          closingIssueNumbers: [],
          sameRepositoryHead: true,
          stack: null,
        },
      ]);
    }).pipe(Effect.provide(providerLayer)),
);

it.effect.each([
  {
    case: "creates a stack when the pull request below is in no stack",
    below: 1442,
    writes: ["create 1442,1444"],
    outcome: Result.succeed(7),
  },
  {
    case: "adds to the stack when the pull request below is its top",
    below: 1441,
    writes: ["add 3 1444"],
    outcome: Result.succeed(3),
  },
  {
    case: "adds a line to the stack in one write, bottom to top",
    below: 1441,
    pullRequests: [1444, 1446],
    writes: ["add 3 1444,1446"],
    outcome: Result.succeed(3),
  },
  {
    case: "creates a stack of the line when no pull request is below it",
    below: null,
    pullRequests: [1444, 1446],
    writes: ["create 1444,1446"],
    outcome: Result.succeed(7),
  },
  {
    case: "sends no write when the pull request is already directly above",
    below: 1440,
    pullRequests: [1441],
    writes: [],
    outcome: Result.succeed(3),
  },
  {
    case: "fails with the reason when the pull request is already in a different place in a stack",
    below: 1442,
    pullRequests: [1441],
    writes: [],
    outcome: Result.fail("Pull request #1441 is already in stack 3"),
  },
  {
    case: "fails with the reason when the pull request below is not the top of its stack",
    below: 1440,
    writes: [],
    outcome: Result.fail(
      "Pull request #1440 is not the top of its stack, and GitHub adds only above the top",
    ),
  },
])("$case", ({ below, pullRequests = [1444], writes, outcome }) =>
  Effect.gen(function* () {
    const provider = yield* SourceControlProvider;
    const probe = yield* GitHubWriteProbe;

    const result = yield* Effect.result(provider.placeInStack(workspace, below, pullRequests));

    assert.deepStrictEqual(yield* Ref.get(probe.stackWrites), writes);
    assert.deepStrictEqual(
      Result.mapError(result, ({ message }) => message),
      outcome,
    );
  }).pipe(Effect.provide(providerLayer)),
);

const targetNamingClient = Layer.mock(GitHubClient, {
  listPulls: ({ name, connectionId }) =>
    Effect.succeed([openPull(1, { headRef: `${name} ${connectionId}` })]),
});

const targetNamingProvider = layer.pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      targetNamingClient,
      Layer.succeed(WorkspaceRegistry, readOnlyRegistry({ workspaces: [workspace], failures: [] })),
      runCriticalCaller,
    ),
  ),
);

const connectedTo = (repository: string, connectionId: string): RegisteredWorkspace => ({
  ...workspace,
  repository,
  config: WorkspaceConfig.make({
    ...workspace.config,
    issueTracker: {
      type: IssueTrackerType.make("github"),
      connectionId: ConnectionId.make(connectionId),
    },
  }),
});

it.effect(
  "the shared pull request list of a Workspace is not used after its repository or Connection changes",
  () =>
    Effect.gen(function* () {
      const provider = yield* SourceControlProvider;
      const branches = yield* Effect.forEach(
        [
          connectedTo("acme/first", "github/one"),
          connectedTo("acme/second", "github/one"),
          connectedTo("acme/second", "github/two"),
        ],
        (rebound) => provider.openPullRequestBranches(rebound, "shared"),
        { concurrency: 1 },
      );

      assert.deepStrictEqual(branches.flat(), ["first github/one", "second github/one", "second github/two"]);
    }).pipe(Effect.provide(targetNamingProvider)),
);
