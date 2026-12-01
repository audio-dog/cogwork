import {
  IssueTrackerError,
  IssueTrackerType,
  WorkItemId,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import { afterEach, vi } from "vitest";

import { CredentialStore } from "../credential-store";
import type { WorkspaceIssueTrackerBinding } from "../projector";
import { LinearClient, layer } from "./client";
import type { LinearTeamRef } from "./client-transport";
import { makeIssueActions, makeIssueReads } from "./host";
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
      const client = yield* LinearClient.pipe(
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
      );

      const prose = yield* makeIssueReads(client).readTriggerProse(workspace, issueId);

      assert.deepStrictEqual(
        prose.comments.map(({ author, authoredByPerson }) => ({ author, authoredByPerson })),
        [
          { author: "owner", authoredByPerson: true },
          { author: "member", authoredByPerson: true },
          { author: "guest", authoredByPerson: false },
          { author: "member", authoredByPerson: false },
        ],
      );
    }),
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
  vi.stubGlobal("fetch", (_input: unknown, init?: RequestInit) => {
    filters.push(Option.getOrThrow(decodeFilterRequest(String(init?.body))).variables.filter);
    return Promise.resolve(Response.json(emptyIssuePage));
  });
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
      const reads = makeIssueReads(yield* LinearClient);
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
  <A>(failing: string, value: A) =>
  (ref: LinearTeamRef) =>
    ref.team === failing ? Effect.fail(teamNotFound(failing)) : Effect.succeed(value);

describe("Linear reads over several teams", () => {
  it.effect("lists the labels of the teams that read when another team fails", () =>
    Effect.gen(function* () {
      const reads = makeIssueReads(yield* LinearClient);

      assert.deepStrictEqual(yield* reads.listLabels(twoTeamWorkspace), ["needs-triage"]);
    }).pipe(Effect.provide(Layer.mock(LinearClient, { listLabels: failForTeam("PLAT", ["needs-triage"]) }))),
  );

  it.effect("fails observe when one team fails, so no team's items look inactive", () =>
    Effect.gen(function* () {
      const reads = makeIssueReads(yield* LinearClient);

      const error = yield* Effect.flip(reads.observe(twoTeamWorkspace));

      assert.strictEqual(error.message, "Linear team not found: PLAT");
    }).pipe(Effect.provide(Layer.mock(LinearClient, { observeIssues: failForTeam("PLAT", []) }))),
  );

  it.effect("fails a Trigger read when every team fails", () =>
    Effect.gen(function* () {
      const reads = makeIssueReads(yield* LinearClient);

      const error = yield* Effect.flip(reads.openItemsWithLabel(twoTeamWorkspace, "needs-triage"));

      assert.strictEqual(error.message, "Linear team not found: AUD");
    }).pipe(
      Effect.provide(
        Layer.mock(LinearClient, { observeLabelledIssues: (ref) => Effect.fail(teamNotFound(ref.team)) }),
      ),
    ),
  );
});

describe("Linear park notices", () => {
  it.effect("deletes only Cogwork's comments that carry a park notice marker", () =>
    Effect.gen(function* () {
      const deleted: Array<string> = [];
      const comment = (id: string, body: string, authorId = "cogwork-app") => ({
        id,
        authorId,
        authorAssociation: "NONE" as const,
        body,
        createdAtMillis: 1,
      });
      const client = yield* LinearClient.pipe(
        Effect.provide(
          Layer.mock(LinearClient, {
            authenticatedUserId: () => Effect.succeed("cogwork-app"),
            readTriggerProse: () =>
              Effect.succeed({
                body: "",
                comments: [
                  comment(
                    "a",
                    "Cogwork stopped work.\n\ncogwork:write key=park%3Aissue%3Alin%3AAUD-7%3A1000",
                  ),
                  comment("b", "Plan posted.\n\ncogwork:write key=issue%3Alin%3AAUD-7%3Aimplement%3A1%3A0"),
                  comment("c", "cogwork:agent-note park: noted"),
                  comment("d", "Please park this one."),
                  comment(
                    "e",
                    "Cogwork stopped work.\n\ncogwork:write key=park%3Aissue%3Alin%3AAUD-7%3A2000",
                  ),
                  comment(
                    "f",
                    "Quoting it:\n\ncogwork:write key=park%3Aissue%3Alin%3AAUD-7%3A1000",
                    "maintainer",
                  ),
                ],
              }),
            deleteComment: (_ref, commentId) => Effect.sync(() => deleted.push(commentId)),
          }),
        ),
      );

      yield* makeIssueActions(client).deleteParkNotices(workspace, issueId);

      assert.deepStrictEqual(deleted, ["a", "e"]);
    }),
  );
});
