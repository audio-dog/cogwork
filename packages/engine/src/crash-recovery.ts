import { keyOf, ParkReason, type RunRecord, refOfKey } from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";

import { Coordination, type HeldClaim } from "./coordination";
import { RunLedger } from "./run-ledger";

const maxConsecutiveCrashes = 3;

const crashRun = Effect.fn("CrashRecovery.crashRun")(function* (run: RunRecord) {
  const ledger = yield* RunLedger;
  const coordination = yield* Coordination;
  yield* ledger.crashRunning(run.workspace, run.workItem, yield* Clock.currentTimeMillis);
  const ref = refOfKey(run.workItem);
  if (ref === null) {
    return yield* Effect.logWarning("crashed Run names no coordinated item", {
      run: run.id,
      item: run.workItem,
    });
  }
  const view = yield* coordination.read(ref);
  const crashes = yield* ledger.consecutiveCrashes(run.workspace, run.workItem, view.barrierAtMillis);
  if (crashes < maxConsecutiveCrashes) return;
  yield* coordination.park(
    ref,
    ParkReason.cases.Exhausted.make({ reason: `The daemon stopped during ${crashes} Runs in a row.` }),
    view.claimedByUs ? view.claim?.operation : undefined,
  );
});

const freeClaim = Effect.fn("CrashRecovery.freeClaim")(function* ({ item, claim }: HeldClaim) {
  yield* (yield* Coordination).release(item, claim);
  yield* Effect.logInfo("freed a Claim an earlier daemon process held", {
    item: keyOf(item),
    claimedAtMillis: claim.claimedAtMillis,
  });
});

export const recoverCrashedRuns = Effect.fn("CrashRecovery.recoverCrashedRuns")(function* () {
  const running = yield* (yield* RunLedger).runningRuns;
  const byItem = new Map(running.map((run) => [`${run.workspace}\u0000${run.workItem}`, run] as const));
  yield* Effect.forEach(
    byItem.values(),
    (run) =>
      crashRun(run).pipe(
        Effect.catchTag("CoordinationError", (error) =>
          Effect.logWarning("crashed Run recovery failed", { run: run.id, message: error.message }),
        ),
      ),
    { concurrency: 1, discard: true },
  );
  yield* Effect.forEach(
    yield* (yield* Coordination).claimsHeldByUs,
    (held) =>
      freeClaim(held).pipe(
        Effect.catchTag("CoordinationError", (error) =>
          Effect.logWarning("Claim release at boot failed", {
            item: keyOf(held.item),
            message: error.message,
          }),
        ),
      ),
    { concurrency: 1, discard: true },
  );
});
