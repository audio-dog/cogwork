import { CancelRunError, RunId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { cancelError, formatCancelResult, makeCancelRequest } from "./cancel-command";

const runId = RunId.make("run-1304");

describe("cancel command", () => {
  it.effect("builds the CancelRun request from a Run id, with and without a note", () =>
    Effect.gen(function* () {
      const withNote = yield* makeCancelRequest({ run: " run-1304 ", note: " stuck on review " });
      const withoutNote = yield* makeCancelRequest({ run: "run-1304" });

      assert.deepStrictEqual(withNote, { runId, note: "stuck on review" });
      assert.deepStrictEqual(withoutNote, { runId });
      assert.strictEqual(formatCancelResult(withoutNote), "Cancelled run run-1304");
    }),
  );

  it.effect.each([
    { case: "a blank Run id", options: { run: "  " } },
    { case: "a blank note", options: { run: "run-1304", note: "  " } },
  ])("rejects $case before the RPC as a clear CLI error", ({ options }) =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(makeCancelRequest(options));

      assert.strictEqual(error._tag, "UserError");
      assert.include(error.message, "Invalid cancel input");
    }),
  );

  it.each([
    {
      case: "no Run has the id",
      error: new CancelRunError({ reason: "not-found", runId }),
      message: "Could not cancel the run: no Run has the id run-1304",
    },
    {
      case: "the Run already finished",
      error: new CancelRunError({ reason: "already-finished", runId, status: "succeeded" }),
      message: "Could not cancel the run: Run run-1304 already finished as succeeded",
    },
    {
      case: "the Run already finished with no status",
      error: new CancelRunError({ reason: "already-finished", runId }),
      message: "Could not cancel the run: Run run-1304 already finished",
    },
  ])("explains a refusal when $case", ({ error, message }) => {
    const failure = cancelError(error);

    assert.strictEqual(failure._tag, "UserError");
    assert.strictEqual(failure.message, message);
  });

  it("removes terminal controls from the Run id in a refusal", () => {
    const error = cancelError(
      new CancelRunError({ reason: "not-found", runId: RunId.make("run\u001b[2J\nINJECTED") }),
    );

    assert.strictEqual(error.message, "Could not cancel the run: no Run has the id run[2J INJECTED");
  });
});
