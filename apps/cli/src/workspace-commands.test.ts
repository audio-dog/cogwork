import { WorkspaceId, WorkspaceState } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { formatRebindResult, formatRegistrationResult } from "./workspace-commands";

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
