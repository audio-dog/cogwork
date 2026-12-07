import { BranchName, RunId, WorkItemId, WorkspaceId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Scope from "effect/Scope";

import { BranchLease, type BranchLeaseHolder, layer } from "./branch-lease";

const workspace = WorkspaceId.make("cogwork");
const rec4505 = { workspace, branch: BranchName.make("rec-4505") };
const rec4506 = { workspace, branch: BranchName.make("rec-4506") };

const implementRun: BranchLeaseHolder = {
  run: RunId.make("run-implement"),
  workItem: WorkItemId.make("issue:cogwork:REC-4505"),
};
const followUpRun: BranchLeaseHolder = {
  run: RunId.make("run-follow-up"),
  workItem: WorkItemId.make("pull-request:cogwork:33416"),
};
const restackRun: BranchLeaseHolder = {
  run: RunId.make("run-restack"),
  workItem: WorkItemId.make("issue:cogwork:REC-4507"),
};

const holderOfBusy = (lease: typeof rec4505, holder: BranchLeaseHolder) =>
  Effect.flatMap(BranchLease, ({ take }) => take(lease, holder)).pipe(
    Effect.scoped,
    Effect.match({ onSuccess: () => null, onFailure: (busy) => busy.holder.run }),
  );

const holdInScope = (lease: typeof rec4505, holder: BranchLeaseHolder) =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    yield* Effect.flatMap(BranchLease, ({ take }) => take(lease, holder)).pipe(Scope.provide(scope));
    return scope;
  });

describe("BranchLease", () => {
  it.effect("answers busy with the holder to a second Run and keeps the lease with the holder", () =>
    Effect.gen(function* () {
      yield* holdInScope(rec4505, implementRun);

      const followUp = yield* holderOfBusy(rec4505, followUpRun);
      const restack = yield* holderOfBusy(rec4505, restackRun);

      assert.deepStrictEqual(
        { followUp, restack },
        { followUp: implementRun.run, restack: implementRun.run },
      );
    }).pipe(Effect.provide(layer)),
  );

  it.effect("leases two branches of one Workspace to two Runs at the same time", () =>
    Effect.gen(function* () {
      yield* holdInScope(rec4505, implementRun);

      assert.strictEqual(yield* holderOfBusy(rec4506, followUpRun), null);
    }).pipe(Effect.provide(layer)),
  );

  it.effect.each([
    { name: "fails", end: Effect.fail("gate failed") },
    { name: "is interrupted", end: Effect.interrupt },
  ])("frees the lease when the holding Run $name", ({ end }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.flatMap(BranchLease, ({ take }) => take(rec4505, implementRun)).pipe(
        Effect.andThen(end),
        Effect.scoped,
        Effect.exit,
      );

      assert.deepStrictEqual(
        { ended: Exit.isFailure(exit), busyWith: yield* holderOfBusy(rec4505, followUpRun) },
        { ended: true, busyWith: null },
      );
    }).pipe(Effect.provide(layer)),
  );

  it.effect("keeps the lease of a Run when a narrower take by the same Run ends", () =>
    Effect.gen(function* () {
      yield* holdInScope(rec4505, implementRun);
      yield* Effect.flatMap(BranchLease, ({ take }) => take(rec4505, implementRun)).pipe(Effect.scoped);

      assert.strictEqual(yield* holderOfBusy(rec4505, followUpRun), implementRun.run);
    }).pipe(Effect.provide(layer)),
  );
});
