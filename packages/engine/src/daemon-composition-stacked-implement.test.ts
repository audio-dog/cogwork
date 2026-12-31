import { BranchName, keyOf, WorkItemId, WorkItemRef, type WorkspaceId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { Coordination } from "./coordination";
import { enableGithubWorkflow, resultEvent, runner, testLayer } from "./daemon-composition-fixtures";
import { PullRequestReadiness, type EnsureOptions, WorktreeManager } from "./git/worktree";
import { numberAliases } from "./github/request-count-fixtures";
import type { HarnessRunner } from "./harness";
import { RunLedger } from "./run-ledger";
import { Scheduler } from "./scheduler";

const repository = "https://api.github.com/repos/owner/repo";
const blockerPullRequest = { number: 10, head: "1-blocker", closes: 1 };
const blockerOf = new Map([
  [2, blockerPullRequest.closes],
  [3, 4],
  [5, blockerPullRequest.closes],
]);
const stackedOnBlocker = [...blockerOf.values()].filter((blocker) => blocker === blockerPullRequest.closes);

const issue = (number: number) => ({
  node_id: `I_issue_${number}`,
  number,
  title: `Issue ${number}`,
  html_url: `https://github.com/owner/repo/issues/${number}`,
  labels: ["ready-for-agent"],
  assignees: [],
  issue_dependencies_summary: { blocked_by: 1 },
  body: "Build on the blocker.",
  state: "open",
  created_at: "2026-11-01T12:00:00Z",
});

const issues = [...blockerOf.keys()].map(issue);

interface PullRow {
  readonly number: number;
  readonly head: string;
  readonly base: string;
  readonly author: string;
  readonly closes: number;
  stack: { readonly number: number; readonly position: number; readonly size: number } | null;
}

const pullJson = ({ number, head, base, author, stack }: PullRow) => ({
  number,
  title: `Pull request ${number}`,
  html_url: `https://github.com/owner/repo/pull/${number}`,
  user: { login: author },
  author_association: "MEMBER",
  draft: false,
  head: { sha: `sha-${number}`, ref: head, repo: { full_name: "owner/repo" } },
  base: { sha: "sha-base", ref: base },
  stack,
  body: "",
  state: "open",
  merged: false,
});

const json = (body: Schema.Json, status = 200) => Promise.resolve(Response.json(body, { status }));

const decodeCreatePull = Schema.decodeUnknownPromise(
  Schema.Struct({ head: Schema.String, base: Schema.String }),
);
const GraphqlRequest = Schema.Struct({
  query: Schema.String,
  variables: Schema.Record(Schema.String, Schema.Json),
});
const decodeGraphqlRequest = Schema.decodeUnknownPromise(GraphqlRequest);
const decodeCreateStack = Schema.decodeUnknownPromise(
  Schema.Struct({ pull_requests: Schema.Array(Schema.Finite) }),
);

interface Route {
  readonly method: string;
  readonly path: RegExp;
  readonly respond: (request: Request, number: number) => Promise<Response>;
}

const githubRepository = () => {
  const pullRequests: Array<PullRow> = [
    { ...blockerPullRequest, base: "main", author: "maintainer", stack: null },
  ];
  const created: Array<{ readonly head: string; readonly base: string }> = [];
  const stacks: Array<ReadonlyArray<number>> = [];

  const closingReferencesOf = ({ number, closes }: PullRow) => ({
    number,
    closingIssuesReferences: {
      nodes: [{ number: closes, repository: { nameWithOwner: "owner/repo" } }],
    },
  });

  const closingReferencesOfNumber = (number: Schema.Json) => {
    const pull = pullRequests.find((row) => row.number === number);
    return pull === undefined ? null : closingReferencesOf(pull);
  };

  const namedClosingReferences = ({ query, variables }: typeof GraphqlRequest.Type) =>
    Object.fromEntries(
      numberAliases(query, variables).map(([alias, number]) => [alias, closingReferencesOfNumber(number)]),
    );

  const closingReferences = (graphql: typeof GraphqlRequest.Type) => ({
    data: {
      repository: graphql.query.includes("query PullClosingReferences(")
        ? namedClosingReferences(graphql)
        : {
            pullRequests: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: pullRequests.map(closingReferencesOf),
            },
          },
    },
  });

  function recordPullRequest({ head, base }: { readonly head: string; readonly base: string }) {
    created.push({ head, base });
    const number = 10 + created.length;
    pullRequests.push({ number, head, base, author: "owner", closes: Number(head), stack: null });
    return json({ number, html_url: `https://github.com/owner/repo/pull/${number}` }, 201);
  }

  function recordStack({ pull_requests }: { readonly pull_requests: ReadonlyArray<number> }) {
    stacks.push(pull_requests);
    const stacked = pullRequests.filter(({ stack }) => stack !== null).length;
    pull_requests.forEach((number, index) => {
      const pull = pullRequests.find((candidate) => candidate.number === number);
      if (pull)
        pull.stack = { number: 4, position: stacked + index + 1, size: stacked + pull_requests.length };
    });
    return json({ number: 4 }, 201);
  }

  const pullRequestNumbered = (number: number) => {
    const pull = pullRequests.find((candidate) => candidate.number === number);
    return pull ? json(pullJson(pull)) : json({ message: "Not Found" }, 404);
  };

  const routes: ReadonlyArray<Route> = [
    { method: "GET", path: /^\/user$/, respond: () => json({ login: "owner" }) },
    {
      method: "GET",
      path: /\/collaborators\/maintainer\/permission$/,
      respond: () => json({ permission: "write" }),
    },
    {
      method: "POST",
      path: /^\/graphql$/,
      respond: (request) =>
        request
          .json()
          .then(decodeGraphqlRequest)
          .then((graphql) => json(closingReferences(graphql))),
    },
    {
      method: "GET",
      path: /\/issues\/(\d+)\/dependencies\/blocked_by$/,
      respond: (_request, number) =>
        json([{ number: blockerOf.get(number) ?? 0, state: "open", repository_url: repository }]),
    },
    {
      method: "GET",
      path: /\/issues\/(\d+)\/events$/,
      respond: () =>
        json([
          {
            id: 1,
            event: "labeled",
            label: { name: "ready-for-agent" },
            actor: { login: "maintainer" },
            created_at: "2026-11-01T12:00:00Z",
          },
        ]),
    },
    {
      method: "GET",
      path: /\/issues\/(\d+)$/,
      respond: (_request, number) => json(issue(number)),
    },
    { method: "GET", path: /\/issues$/, respond: () => json(issues) },
    { method: "GET", path: /\/pulls\/(\d+)$/, respond: (_request, number) => pullRequestNumbered(number) },
    { method: "GET", path: /\/pulls$/, respond: () => json(pullRequests.map(pullJson)) },
    {
      method: "POST",
      path: /\/pulls$/,
      respond: (request) => request.json().then(decodeCreatePull).then(recordPullRequest),
    },
    {
      method: "POST",
      path: /\/stacks\/4\/add$/,
      respond: (request) => request.json().then(decodeCreateStack).then(recordStack),
    },
    {
      method: "POST",
      path: /\/stacks$/,
      respond: (request) => request.json().then(decodeCreateStack).then(recordStack),
    },
  ];

  const fetch: typeof globalThis.fetch = (input, init) => {
    const request = new Request(input, init);
    const { pathname } = new URL(request.url);
    const route = routes.find(({ method, path }) => method === request.method && path.test(pathname));
    const number = Number(route?.path.exec(pathname)?.[1]);
    return route ? route.respond(request, number) : json([]);
  };

  return { fetch, created, stacks };
};

const publishingRunner = (afterPublish: Effect.Effect<void>): HarnessRunner => ({
  ...runner,
  projectedMembers: ["Tools"],
  run: (request) => {
    const execute = request.engineTools?.find(({ name }) => name === "publish-pull-request")?.execute;
    return Stream.fromEffect(
      Effect.promise(() =>
        Promise.resolve(execute?.({ title: "Build on the blocker", body: "Closes the issue" })),
      ).pipe(
        Effect.andThen(afterPublish),
        Effect.andThen(resultEvent({ summary: "Published", stuck: false, answers: {}, inputs: {} })),
      ),
    );
  },
});

const stackedScenario = () => {
  const github = githubRepository();
  const published = Deferred.makeUnsafe<void>();
  const ensured: Array<EnsureOptions | undefined> = [];
  const worktrees = Layer.mock(WorktreeManager, {
    withRunOwnershipLock: (effect) => effect,
    tryWithMaintenanceLock: Effect.asSome,
    ensure: (_workspace, _item, options) => {
      ensured.push(options);
      return Effect.succeed({
        branch: options?.branch ?? BranchName.make("unnamed"),
        path: "/worktrees/2",
        created: true,
        shared: false,
        operationInProgress: null,
      });
    },
    pullRequestReadiness: (_workspace, _item, branch = "", base = "") =>
      Effect.succeed(PullRequestReadiness.Ready({ headBranch: branch, baseBranch: base })),
    pushBranch: () => Effect.void,
    branchPosition: () => Effect.succeed({ cutFrom: null, behind: [] }),
    itemBranch: () => Effect.succeed(null),
    list: () => Effect.succeed([]),
    remove: () => Effect.void,
    removeItemWorktree: () => Effect.void,
    reconcile: () => Effect.succeed({ tornDown: [], reaped: [] }),
  });
  return {
    github,
    ensured,
    published,
    layer: testLayer({
      github: github.fetch,
      harnessRunner: publishingRunner(
        Effect.suspend(() =>
          github.created.length === stackedOnBlocker.length
            ? Deferred.succeed(published, undefined)
            : Effect.void,
        ),
      ),
      worktrees,
    }),
  };
};

const runsOf = Effect.fn("DaemonCompositionTest.runsOf")(function* (workspace: WorkspaceId, id: string) {
  const item = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make(id) });
  return (yield* (yield* RunLedger).runsForItem(workspace, WorkItemId.make(keyOf(item)))).length;
});

const startStackedImplement = (scenario: ReturnType<typeof stackedScenario>) =>
  Effect.gen(function* () {
    const { rpc, workspace } = yield* enableGithubWorkflow("github-stacked-implement");
    yield* rpc.SetScheduling({ desired: "running" });
    const scheduler = yield* Scheduler;
    yield* scheduler.dispatchOnChange(Effect.void).pipe(Effect.forkScoped);
    yield* Deferred.await(scenario.published);
    yield* scheduler.awaitIdle;
    const second = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#5") });

    assert.deepStrictEqual(
      {
        runs: {
          blockedOnPullRequest: yield* runsOf(workspace, "#2"),
          stackedOnTheSamePullRequest: yield* runsOf(workspace, "#5"),
          blockedWithout: yield* runsOf(workspace, "#3"),
        },
        ensured: scenario.ensured.map((options) => ({
          branch: options?.branch,
          startPoint: options?.startPoint,
        })),
        created: scenario.github.created,
        stacks: scenario.github.stacks,
        secondStackedOn: (yield* (yield* Coordination).read(second)).stackedOn?.pullRequest,
      },
      {
        runs: { blockedOnPullRequest: 1, stackedOnTheSamePullRequest: 1, blockedWithout: 0 },
        ensured: [
          { branch: "2", startPoint: blockerPullRequest.head },
          { branch: "5", startPoint: "2" },
        ],
        created: [
          { head: "2", base: blockerPullRequest.head },
          { head: "5", base: "2" },
        ],
        stacks: [[blockerPullRequest.number, 11], [12]],
        secondStackedOn: 11,
      },
    );
  }).pipe(Effect.provide(scenario.layer), Effect.scoped);

describe("daemon composition, Stacked implement", () => {
  it.effect(
    "starts blocked issues one at a time on the top of their blocker's stack, publishes each into it, and holds an issue whose blocker has none",
    () => startStackedImplement(stackedScenario()),
  );
});
