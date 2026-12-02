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

import { CredentialStore } from "../credential-store";
import type { WorkspaceIssueTrackerBinding } from "../projector";
import { LinearClient, layer } from "./client";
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
  const recordFilter = (_input: unknown, init?: RequestInit) => {
    filters.push(Option.getOrThrow(decodeFilterRequest(init?.body)).variables.filter);
    return Promise.resolve(Response.json(emptyIssuePage));
  };
  vi.stubGlobal("fetch", recordFilter);
  return filters;
};

const envCredentials = Layer.mock(CredentialStore, {
  bearerToken: () => Effect.succeed({ source: "env", token: Redacted.make("token"), identity: null }),
});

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
    }).pipe(Effect.provide(Layer.provide(layer, envCredentials))),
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
      Effect.provide(Layer.mock(LinearClient, { observeIssues: failForTeam("PLAT", Effect.succeed([])) })),
    ),
  );

  it.effect("fails a Trigger read when every team fails", () =>
    Effect.gen(function* () {
      const reads = issueReadsOf(yield* LinearClient);

      const error = yield* Effect.flip(reads.openItemsWithLabel(twoTeamWorkspace, "needs-triage"));

      assert.strictEqual(error.message, "Linear team not found: AUD");
    }).pipe(
      Effect.provide(
        Layer.mock(LinearClient, { observeLabelledIssues: (ref) => Effect.fail(teamNotFound(ref.team)) }),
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

describe("Linear park notices", () => {
  it.effect("deletes only Cogwork's comments that carry a park notice marker", () =>
    Effect.gen(function* () {
      yield* issueActionsOf(yield* LinearClient).deleteParkNotices(workspace, issueId);

      assert.deepStrictEqual(yield* Ref.get(yield* DeletedComments), ["a", "e"]);
    }).pipe(Effect.provide(parkNoticeClient)),
  );
});
