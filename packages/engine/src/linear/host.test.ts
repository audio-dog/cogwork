import {
  IssueTrackerError,
  IssueTrackerType,
  LineageId,
  RunId,
  WorkflowActionOrigin,
  WorkflowId,
  WorkItemId,
  WorkItemKey,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";

import { CredentialStore } from "../connections/credential-store";
import type { WorkspaceIssueTrackerBinding } from "../projects/projector";
import * as RequestBudget from "../request-budget";
import { RequestCaller } from "../request-budget";
import { LinearClient, layer } from "./client";
import type { LabelledIssue } from "./client-issue-mapping";
import type { LinearTeamRef } from "./client-transport";
import { issueActionsOf, issueReadsOf } from "./host";
import { wireCodec } from "./markers";

const workspace: WorkspaceIssueTrackerBinding = {
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("linear-workspace"),
    displayName: "linear-workspace",
    checkoutPath: "/repos/linear",
    issueTracker: { type: IssueTrackerType.make("linear"), connectionId: "unbound", teams: ["AUD"] },
    linearHistory: false,
  }),
};

const issueId = WorkItemId.make("AUD-7");

describe("Linear trigger prose", () => {
  it.effect("marks a comment with no steering association as not a person's", () =>
    Effect.gen(function* () {
      const prose = yield* issueReadsOf(yield* LinearClient).readTriggerProse(workspace, issueId);

      assert.deepStrictEqual(
        prose.comments.map(({ author, authoredByPerson }) => ({ author, authoredByPerson })),
        [
          { author: "owner", authoredByPerson: true },
          { author: "member", authoredByPerson: true },
          { author: "guest", authoredByPerson: false },
          { author: "member", authoredByPerson: false },
        ],
      );
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(
        Layer.mock(LinearClient, {
          readTriggerProse: () =>
            Effect.succeed({
              body: "",
              comments: [
                { id: "a", authorId: "owner", authorAssociation: "OWNER", body: "", createdAtMillis: 1 },
                { id: "b", authorId: "member", authorAssociation: "MEMBER", body: "", createdAtMillis: 2 },
                { id: "c", authorId: "guest", authorAssociation: "NONE", body: "", createdAtMillis: 3 },
                {
                  id: "d",
                  authorId: "member",
                  authorAssociation: "MEMBER",
                  body: wireCodec.encode({ name: "agent-note", pairs: "" }),
                  createdAtMillis: 4,
                },
              ],
            }),
        }),
      ),
    ),
  );
});

const allowlistedWorkspace: WorkspaceIssueTrackerBinding = {
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("linear-workspace"),
    displayName: "linear-workspace",
    checkoutPath: "/repos/linear",
    issueTracker: {
      type: IssueTrackerType.make("linear"),
      connectionId: "unbound",
      teams: ["AUD"],
      assigneeAllowlist: ["owner-id"],
    },
    linearHistory: false,
  }),
};

const emptyIssuePage = {
  data: { teams: { nodes: [{ issues: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } } }] } },
};

const decodeFilterRequest = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ variables: Schema.Struct({ filter: Schema.Unknown }) })),
);

const recordSentFilters = () => {
  const filters: Array<unknown> = [];
  const recordFilter = (_input: RequestInfo | URL, init?: RequestInit) => {
    filters.push(Option.getOrThrow(decodeFilterRequest(init?.body)).variables.filter);
    return Promise.resolve(Response.json(emptyIssuePage));
  };
  vi.stubGlobal("fetch", recordFilter);
  return filters;
};

const envCredentials = Layer.merge(
  Layer.mock(CredentialStore, {
    bearerToken: () => Effect.succeed({ source: "env", token: Redacted.make("token"), identity: null }),
  }),
  RequestBudget.layer,
);

describe("Linear issue listing", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.effect("asks Linear for open issues the allowlist owns on Trigger reads, and leaves observe wide", () =>
    Effect.gen(function* () {
      const filters = recordSentFilters();
      const reads = issueReadsOf(yield* LinearClient);
      const openOwned = {
        state: { type: { nin: ["completed", "canceled"] } },
        assignee: { id: { in: ["owner-id"] } },
      };

      yield* reads.openItemsChangedSince(allowlistedWorkspace, () => Date.UTC(2026, 10, 17));
      yield* reads.openItemsWithLabel(allowlistedWorkspace, "needs-triage");
      yield* reads.openItemsChangedSince(workspace, () => 0);
      yield* reads.observe(allowlistedWorkspace);

      assert.deepStrictEqual(filters, [
        { ...openOwned, updatedAt: { gte: "2026-11-17T00:00:00.000Z" } },
        { ...openOwned, labels: { name: { eq: "needs-triage" } } },
        {
          state: { type: { nin: ["completed", "canceled"] } },
          updatedAt: { gte: "1970-01-01T00:00:00.000Z" },
        },
        { state: { type: { nin: ["completed"] } } },
      ]);
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(Layer.provide(layer, envCredentials)),
    ),
  );
});

const twoTeamWorkspace: WorkspaceIssueTrackerBinding = {
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("colony"),
    displayName: "colony",
    checkoutPath: "/repos/colony",
    issueTracker: { type: IssueTrackerType.make("linear"), connectionId: "unbound", teams: ["AUD", "PLAT"] },
    linearHistory: false,
  }),
};

const teamNotFound = (team: string) =>
  new IssueTrackerError({ reason: "unavailable", message: `Linear team not found: ${team}` });

const failForTeam =
  <A>(failing: string, read: Effect.Effect<A>) =>
  (ref: LinearTeamRef) =>
    ref.team === failing ? Effect.fail(teamNotFound(failing)) : read;

describe("Linear reads over several teams", () => {
  it.effect("lists the labels of the teams that read when another team fails", () =>
    Effect.gen(function* () {
      const reads = issueReadsOf(yield* LinearClient);

      assert.deepStrictEqual(yield* reads.listLabels(twoTeamWorkspace), ["needs-triage"]);
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(
        Layer.mock(LinearClient, { listLabels: failForTeam("PLAT", Effect.succeed(["needs-triage"])) }),
      ),
    ),
  );

  it.effect("fails observe when one team fails, so no team's items look inactive", () =>
    Effect.gen(function* () {
      const reads = issueReadsOf(yield* LinearClient);

      const error = yield* Effect.flip(reads.observe(twoTeamWorkspace));

      assert.strictEqual(error.message, "Linear team not found: PLAT");
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(Layer.mock(LinearClient, { observeIssues: failForTeam("PLAT", Effect.succeed([])) })),
    ),
  );

  it.effect("fails a Trigger read when every team fails", () =>
    Effect.gen(function* () {
      const reads = issueReadsOf(yield* LinearClient);

      const error = yield* Effect.flip(reads.openItemsWithLabel(twoTeamWorkspace, "needs-triage"));

      assert.strictEqual(error.message, "Linear team not found: AUD");
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(
        Layer.mock(LinearClient, { labelledIssuePage: (ref) => Effect.fail(teamNotFound(ref.team)) }),
      ),
    ),
  );
});

describe("Linear workflow issue creation", () => {
  it.effect("targets the team that owns the origin item when it replays a created issue", () =>
    Effect.gen(function* () {
      const artifact = yield* issueActionsOf(yield* LinearClient).createIssue(twoTeamWorkspace, {
        title: "Follow-up",
        body: "Follow-up body",
        labels: [],
        origin: WorkflowActionOrigin.make({
          item: WorkItemKey.make("issue:colony:PLAT-3"),
          workflow: WorkflowId.make("triage"),
          attempt: RunId.make("run-1"),
          writeKey: "issue:colony:PLAT-3:triage:1:0",
          lineage: { root: LineageId.make("issue:colony:PLAT-3"), parent: null, hop: 0 },
        }),
      });

      assert.strictEqual(artifact.issue, "PLAT-9");
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(
        Layer.mock(LinearClient, {
          findActionIssue: (ref) =>
            Effect.succeed({
              id: `${ref.team}-issue`,
              identifier: `${ref.team}-9`,
              url: `https://linear.app/acme/issue/${ref.team}-9`,
              body: "",
              labels: [],
              stateType: "unstarted",
            }),
        }),
      ),
    ),
  );
});

class DeletedComments extends Context.Service<DeletedComments, Ref.Ref<ReadonlyArray<string>>>()(
  "@cogwork/engine/linear/host.test/DeletedComments",
) {
  static readonly layer = Layer.effect(DeletedComments, Ref.make<ReadonlyArray<string>>([]));
}

const parkComment = (id: string, body: string, authorId = "cogwork-app") => ({
  id,
  authorId,
  authorAssociation: "NONE" as const,
  body,
  createdAtMillis: 1,
});

const parkNoticeClient = Layer.provideMerge(
  Layer.unwrap(
    Effect.map(DeletedComments, (deleted) =>
      Layer.mock(LinearClient, {
        authenticatedUserId: () => Effect.succeed("cogwork-app"),
        readTriggerProse: () =>
          Effect.succeed({
            body: "",
            comments: [
              parkComment(
                "a",
                "Cogwork stopped work.\n\ncogwork:write key=park%3Aissue%3Alin%3AAUD-7%3A1000",
              ),
              parkComment("b", "Plan posted.\n\ncogwork:write key=issue%3Alin%3AAUD-7%3Aimplement%3A1%3A0"),
              parkComment("c", "cogwork:agent-note park: noted"),
              parkComment("d", "Please park this one."),
              parkComment(
                "e",
                "Cogwork stopped work.\n\ncogwork:write key=park%3Aissue%3Alin%3AAUD-7%3A2000",
              ),
              parkComment(
                "f",
                "Quoting it:\n\ncogwork:write key=park%3Aissue%3Alin%3AAUD-7%3A1000",
                "maintainer",
              ),
            ],
          }),
        deleteComment: (_ref, commentId) => Ref.update(deleted, (ids) => [...ids, commentId]),
      }),
    ),
  ),
  DeletedComments.layer,
);

interface StoredIssue extends Omit<LabelledIssue, "openBlockerIds"> {}

const storedIssue = (
  identifier: string,
  labels: ReadonlyArray<string> = ["ready-for-agent"],
  blockerIds: ReadonlyArray<string> = [],
): StoredIssue => ({
  id: `uuid-${identifier}`,
  identifier,
  title: identifier,
  url: `https://linear.app/acme/issue/${identifier}`,
  labels,
  assignees: [],
  stateName: "Todo",
  stateType: "unstarted",
  priority: "medium",
  updatedAtMillis: -86_400_000,
  blockerIds,
});

const fillerIssues = (count: number) =>
  Array.from({ length: count }, (_, index) => storedIssue(`AUD-${index + 1000}`));

class FakeLinear extends Context.Service<
  FakeLinear,
  {
    readonly requests: { readonly count: number };
    readonly change: (identifier: string, patch: Partial<StoredIssue>) => Effect.Effect<void>;
  }
>()("@cogwork/engine/linear/host.test/FakeLinear") {}

const fakeLinear = (issues: ReadonlyArray<StoredIssue>) => {
  const store = new Map(issues.map((issue) => [issue.identifier, issue]));
  const requests = { count: 0 };
  const isOpen = (issue: StoredIssue) => issue.stateType !== "completed" && issue.stateType !== "canceled";
  const isOpenIssueId = (id: string) => {
    const issue = store.get(id);
    return issue !== undefined && isOpen(issue);
  };
  const view = (issue: StoredIssue): LabelledIssue => ({
    ...issue,
    openBlockerIds: issue.blockerIds.filter(isOpenIssueId),
  });
  const countRequests = (count: number) =>
    Effect.sync(() => {
      requests.count += count;
    });
  const read = <A>(value: () => A) => countRequests(1).pipe(Effect.map(value));
  const readAll = <A>(value: () => Array<A>) =>
    Effect.sync(value).pipe(Effect.tap((all) => countRequests(Math.max(1, Math.ceil(all.length / 100)))));
  const ofTeam = (ref: LinearTeamRef) =>
    [...store.values()].filter(({ identifier }) => identifier.startsWith(`${ref.team}-`));
  const blocking = (identifier: string) =>
    [...store.values()].some(({ blockerIds }) => blockerIds.includes(identifier));
  const labelledPage = (ref: LinearTeamRef, label: string, after: string | null) => {
    const labelled = ofTeam(ref).filter((issue) => isOpen(issue) && issue.labels.includes(label));
    const start = Number(after ?? 0);
    const end = start + 100;
    return {
      issues: labelled.slice(start, end).map(view),
      after: end < labelled.length ? String(end) : null,
    };
  };
  const client = Layer.mock(LinearClient, {
    labelledIssuePage: (ref, label, _assigneeIds, after) => read(() => labelledPage(ref, label, after)),
    issuesChangedSince: (ref, sinceMillis) =>
      readAll(() =>
        ofTeam(ref)
          .filter(({ updatedAtMillis }) => updatedAtMillis >= sinceMillis)
          .map(view),
      ),
    issuesById: (ref, ids) =>
      readAll(() =>
        ofTeam(ref)
          .filter(({ id }) => ids.includes(id))
          .map(view),
      ),
    blockersChangedSince: (_ref, sinceMillis) =>
      readAll(() =>
        [...store.values()].flatMap(({ identifier, updatedAtMillis }) =>
          updatedAtMillis >= sinceMillis && blocking(identifier) ? [identifier] : [],
        ),
      ),
  });
  const change = (identifier: string, patch: Partial<StoredIssue>) =>
    Effect.sync(() => {
      const current = store.get(identifier);
      if (current) store.set(identifier, { ...current, ...patch });
    });
  return Layer.merge(client, Layer.succeed(FakeLinear, { requests, change }));
};

const nextPoll = TestClock.adjust("60 seconds");

const pollOnce = (reads: ReturnType<typeof issueReadsOf>) =>
  Effect.map(reads.openItemsWithLabel(workspace, "ready-for-agent"), ({ targets }) =>
    targets.flatMap(({ items }) => items),
  );

const quietPollRequests = (count: number) =>
  Effect.gen(function* () {
    const linear = yield* FakeLinear;
    const reads = issueReadsOf(yield* LinearClient);
    yield* pollOnce(reads);
    yield* nextPoll;
    const before = linear.requests.count;
    yield* pollOnce(reads);
    return linear.requests.count - before;
  }).pipe(
    Effect.provide(
      fakeLinear([
        ...fillerIssues(count - 2),
        storedIssue("AUD-1", undefined, ["AUD-2"]),
        storedIssue("AUD-2"),
      ]),
    ),
  );

describe("Linear labelled reads", () => {
  it.effect(
    "makes one request on a quiet poll of a one-page team, and the same number at 1,000 and 10,000 issues",
    () =>
      Effect.all([quietPollRequests(100), quietPollRequests(1_000), quietPollRequests(10_000)], {
        concurrency: 1,
      }).pipe(
        Effect.provideService(RequestCaller, "run-critical"),
        Effect.map((counts) => assert.deepStrictEqual(counts, [1, 9, 9])),
      ),
  );

  it.effect("shows an issue in the next poll after its label is added", () =>
    Effect.gen(function* () {
      const linear = yield* FakeLinear;
      const reads = issueReadsOf(yield* LinearClient);
      yield* pollOnce(reads);
      yield* nextPoll;
      yield* linear.change("AUD-1", { labels: ["ready-for-agent"], updatedAtMillis: 60_000 });

      const items = yield* pollOnce(reads);

      assert.isTrue(items.some(({ id }) => id === "AUD-1"));
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(fakeLinear([...fillerIssues(1_000), storedIssue("AUD-1", [])])),
    ),
  );

  it.effect(
    "shows a blocked issue with no open blockers in the next poll after its last blocker resolves",
    () =>
      Effect.gen(function* () {
        const linear = yield* FakeLinear;
        const reads = issueReadsOf(yield* LinearClient);
        yield* pollOnce(reads);
        yield* nextPoll;
        yield* linear.change("PLAT-1", { stateType: "completed", updatedAtMillis: 60_000 });

        const items = yield* pollOnce(reads);

        assert.deepStrictEqual(items.find(({ id }) => id === "AUD-1")?.openBlockerIds, []);
      }).pipe(
        Effect.provideService(RequestCaller, "run-critical"),
        Effect.provide(
          fakeLinear([
            ...fillerIssues(1_000),
            storedIssue("AUD-1", undefined, ["PLAT-1"]),
            storedIssue("PLAT-1", []),
          ]),
        ),
      ),
  );

  it.effect("drops an issue that left the label without a change time within 15 polls at 10,000 issues", () =>
    Effect.gen(function* () {
      const linear = yield* FakeLinear;
      const reads = issueReadsOf(yield* LinearClient);
      yield* pollOnce(reads);
      yield* linear.change("AUD-1", { labels: [] });

      const polls = yield* Effect.forEach(
        Array.from({ length: 15 }),
        () => Effect.andThen(nextPoll, pollOnce(reads)),
        { concurrency: 1 },
      );

      assert.isFalse(polls.at(-1)?.some(({ id }) => id === "AUD-1"));
    }).pipe(
      Effect.provideService(RequestCaller, "run-critical"),
      Effect.provide(fakeLinear([...fillerIssues(9_999), storedIssue("AUD-1")])),
    ),
  );
});

describe("Linear park notices", () => {
  it.effect("deletes only Cogwork's comments that carry a park notice marker", () =>
    Effect.gen(function* () {
      yield* issueActionsOf(yield* LinearClient).deleteParkNotices(workspace, issueId);

      assert.deepStrictEqual(yield* Ref.get(yield* DeletedComments), ["a", "e"]);
    }).pipe(Effect.provideService(RequestCaller, "run-critical"), Effect.provide(parkNoticeClient)),
  );
});
