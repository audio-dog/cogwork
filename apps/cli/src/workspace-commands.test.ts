import { WorkspaceId, WorkspaceState } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import {
  decodeWorkspaceUpdateJson,
  formatRebindResult,
  formatRegistrationResult,
  formatUpdateResult,
} from "./workspace-commands";

const decodeWorkspaceState = Schema.decodeEffect(WorkspaceState);
const WorkspaceStateInput = Data.taggedEnum<typeof WorkspaceState.Encoded>();

describe("formatRegistrationResult", () => {
  it("reports the minted identity when repository input fails", () => {
    const id = WorkspaceId.make("0198f16a-21d7-7000-8000-000000000001");

    assert.strictEqual(
      formatRegistrationResult(
        "missing input",
        WorkspaceState.cases.Failed.make({
          id,
          source: "/repos/missing",
          message: "Workspace input is missing",
        }),
      ),
      `Registered missing input as ${id}, but Workspace input failed: Workspace input is missing`,
    );
  });
});

describe("formatRebindResult", () => {
  it.effect("reports the stable identity and new path", () =>
    Effect.gen(function* () {
      const id = WorkspaceId.make("0198f16a-21d7-7000-8000-000000000001");

      assert.strictEqual(
        formatRebindResult(
          yield* decodeWorkspaceState(
            WorkspaceStateInput.Registered({
              id,
              displayName: "Cogwork",
              checkoutPath: "/repos/moved",
              issueTracker: "github",
              record: {
                displayName: "Cogwork",
                checkoutPath: "/repos/moved",
                issueTracker: { type: "github" },
                linearHistory: false,
              },
              contributions: [],
            }),
          ),
        ),
        `Re-bound Cogwork (${id}) to /repos/moved.`,
      );
    }),
  );
});

describe("formatUpdateResult", () => {
  it.effect("schema-decodes the JSON update input", () =>
    Effect.gen(function* () {
      const update = yield* decodeWorkspaceUpdateJson(
        '{"displayName":"Cogwork","issueTracker":{"type":"github","connectionId":"github/acme"},"linearHistory":false,"concurrency":3}',
      );

      assert.strictEqual(update.displayName, "Cogwork");
      assert.strictEqual(update.concurrency, 3);
    }),
  );

  it.effect("reports the edited workspace name", () =>
    Effect.gen(function* () {
      const id = WorkspaceId.make("0198f16a-21d7-7000-8000-000000000001");

      assert.strictEqual(
        formatUpdateResult(
          yield* decodeWorkspaceState(
            WorkspaceStateInput.Registered({
              id,
              displayName: "Cogwork",
              checkoutPath: "/repos/cogwork",
              issueTracker: "github",
              record: {
                displayName: "Cogwork",
                checkoutPath: "/repos/cogwork",
                issueTracker: { type: "github" },
                linearHistory: false,
              },
              contributions: [],
            }),
          ),
        ),
        "Updated Cogwork.",
      );
    }),
  );
});
