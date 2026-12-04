import { WorkflowTouchpointFailure, WorkItemId, WorkItemRef, WorkspaceId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { formatHandBackResult, handBackError, makeHandBackRequest } from "./hand-back-command";

describe("hand-back command", () => {
  it.effect("builds the daemon request for the item a tracker URL names, with the note", () =>
    Effect.gen(function* () {
      const request = yield* makeHandBackRequest({
        workspace: "cogwork",
        item: "https://github.com/audio-dog/cogwork/issues/284",
        note: "worktree setup repaired",
      });

      assert.deepStrictEqual(request, {
        item: WorkItemRef.cases.Issue.make({
          workspace: WorkspaceId.make("cogwork"),
          id: WorkItemId.make("#284"),
        }),
        note: "worktree setup repaired",
      });
      assert.strictEqual(formatHandBackResult(request), "Handed back issue:cogwork:%23284");
    }),
  );

  it.effect("omits the note when none is given", () =>
    Effect.gen(function* () {
      const request = yield* makeHandBackRequest({
        workspace: "cogwork",
        item: "AUD-284",
      });

      assert.deepStrictEqual(request, {
        item: WorkItemRef.cases.Issue.make({
          workspace: WorkspaceId.make("cogwork"),
          id: WorkItemId.make("AUD-284"),
        }),
      });
    }),
  );

  it.effect.each([
    {
      case: "an empty workspace",
      options: { workspace: "", item: "#284" },
      label: "Invalid hand-back input",
    },
    {
      case: "text that is not a work item reference",
      options: { workspace: "cogwork", item: "284" },
      label: '"284" is not a work item reference',
    },
  ])("rejects $case as a clear CLI error", ({ options, label }) =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(makeHandBackRequest(options));

      assert.strictEqual(error._tag, "UserError");
      assert.include(error.message, label);
    }),
  );

  it.each([
    {
      case: "a touchpoint failure",
      error: new WorkflowTouchpointFailure({ reason: "not-found", message: "No pending Workflow item" }),
      message: "Could not hand back the work item: No pending Workflow item",
    },
    {
      case: "a daemon error with terminal controls",
      error: new WorkflowTouchpointFailure({
        reason: "unavailable",
        message: "safe\u001b[2Jmessage\nINJECTED",
      }),
      message: "Could not hand back the work item: safe[2Jmessage INJECTED",
    },
  ])("turns $case into a clear CLI error", ({ error, message }) => {
    const failure = handBackError(error);

    assert.strictEqual(failure._tag, "UserError");
    assert.strictEqual(failure.message, message);
  });
});
