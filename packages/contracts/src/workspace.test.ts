import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Schema from "effect/Schema";

import { WorkspaceState } from "./daemon-event";
import { assertRejected } from "./schema-rejection-fixtures";
import {
  IssueTrackerConfig,
  linearTeams,
  SourceControlConfig,
  WorkspaceUpdate,
  type WorkspaceUpdateInput,
} from "./workspace";

const WorkspaceStateInput = Data.taggedEnum<typeof WorkspaceState.Encoded>();

const tracker = (over: Partial<typeof IssueTrackerConfig.Encoded>) =>
  Schema.decodeEffect(IssueTrackerConfig)({ type: "linear", ...over });

describe("linearTeams", () => {
  it.effect("reads a single configured team", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual([...linearTeams(yield* tracker({ teams: ["GRO"] }))], ["GRO"]);
    }),
  );

  it.effect("reads the multi-team list in order", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual([...linearTeams(yield* tracker({ teams: ["GRO", "BIL"] }))], ["GRO", "BIL"]);
    }),
  );

  it.effect("drops duplicate teams, keeping first-seen order", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(
        [...linearTeams(yield* tracker({ teams: ["GRO", "BIL", "GRO"] }))],
        ["GRO", "BIL"],
      );
    }),
  );

  it.effect("is empty when a Linear tracker names no team", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual([...linearTeams(yield* tracker({}))], []);
    }),
  );

  it.effect("is empty for a non-Linear tracker", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual([...linearTeams(yield* tracker({ type: "github", teams: ["GRO"] }))], []);
    }),
  );
});

describe("workspace account bindings", () => {
  it.effect("drops legacy tracker actor selectors", () =>
    Effect.gen(function* () {
      const decoded = yield* Schema.decodeUnknownEffect(IssueTrackerConfig)({
        type: "github",
        actorLogin: "legacy-login",
        actorUserId: "legacy-user-id",
      });
      const encoded = yield* Schema.encodeEffect(IssueTrackerConfig)(decoded);

      assert.isFalse("actorLogin" in encoded);
      assert.isFalse("actorUserId" in encoded);
    }),
  );

  it.effect("drops the legacy source-control actor selector", () =>
    Effect.gen(function* () {
      const decoded = yield* Schema.decodeUnknownEffect(SourceControlConfig)({
        type: "github",
        actorLogin: "legacy-login",
      });
      const encoded = yield* Schema.encodeEffect(SourceControlConfig)(decoded);

      assert.isFalse("actorLogin" in encoded);
    }),
  );
});

describe("GitHub priority source", () => {
  it.effect("stores the stable organization issue field ID", () =>
    Effect.gen(function* () {
      const configured = yield* Schema.decodeEffect(IssueTrackerConfig)({
        type: "github",
        priority: { field: 42 },
      });

      assert.deepStrictEqual(configured.priority, { field: 42 });
    }),
  );

  it.effect("rejects typed project coordinates", () =>
    assertRejected(
      Schema.decodeUnknownEffect(IssueTrackerConfig)({
        type: "github",
        priority: { project: 1, field: "Priority" },
      }),
      '["priority"]["field"]',
    ),
  );
});

describe("assignee allowlist identities", () => {
  const linearUserId = "5f8c1a2e-3b4d-4e6f-8a9b-0c1d2e3f4a5b";
  const update = (type: string, assigneeAllowlist: ReadonlyArray<string>): WorkspaceUpdateInput => ({
    displayName: "cogwork",
    issueTracker: { type, connectionId: `${type}/acme`, assigneeAllowlist },
  });
  const refusal = (input: WorkspaceUpdateInput) => {
    const exit = Schema.decodeExit(WorkspaceUpdate)(input);
    return Exit.isFailure(exit) ? String(exit.cause) : null;
  };

  it.each([
    ["linear", [linearUserId]],
    ["github", ["taylorfsteele", "cogwork-bot"]],
  ] as const)("decodes a %s update with %j without a refusal", (type, entries) => {
    assert.isNull(refusal(update(type, entries)));
  });

  it.each([
    ["linear", ["taylor.steele"], "a Linear user id, got taylor.steele"],
    ["github", ["a b"], "a GitHub login, got a b"],
  ] as const)("decodes a %s update with %j to refusal %s", (type, entries, expected) => {
    assert.include(refusal(update(type, entries)) ?? "accepted", expected);
  });

  it.effect("still publishes a stored workspace whose allowlist holds a username", () =>
    Effect.gen(function* () {
      const usernameUpdate = update("linear", ["taylor.steele"]);
      const state = yield* Schema.decodeEffect(WorkspaceState)(
        WorkspaceStateInput.Registered({
          id: "cogwork",
          displayName: "cogwork",
          checkoutPath: "/repos/cogwork",
          issueTracker: "linear",
          record: {
            ...usernameUpdate,
            checkoutPath: "/repos/cogwork",
            linearHistory: false,
          },
          contributions: [],
        }),
      );

      assert.deepStrictEqual(
        WorkspaceState.guards.Registered(state) ? state.record.issueTracker.assigneeAllowlist : null,
        ["taylor.steele"],
      );
    }),
  );
});
