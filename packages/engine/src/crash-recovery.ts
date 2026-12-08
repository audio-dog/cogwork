import { keyOf, ParkReason, type RunRecord, refOfKey } from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";

import { type ActiveClaim, Coordination, type CoordinationError } from "./coordination";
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

const freeClaim = Effect.fn("CrashRecovery.freeClaim")(function* ({ item, claim }: ActiveClaim) {
  yield* (yield* Coordination).release(item, claim);
  yield* Effect.logInfo("freed a Claim an earlier daemon process held", {
    claimedAtMillis: claim.claimedAtMillis,
  });
});

const logCoordinationError = <A, R>(effect: Effect.Effect<A, CoordinationError, R>, message: string) =>
  Effect.catchTag(effect, "CoordinationError", (error) =>
    Effect.logWarning(message, { message: error.message }),
  );

export const recoverCrashedRuns = Effect.fn("CrashRecovery.recoverCrashedRuns")(function* () {
  const ledger = yield* RunLedger;
  const running = yield* ledger.runningRuns;
  const byItem = new Map(running.map((run) => [`${run.workspace}\u0000${run.workItem}`, run] as const));
  yield* Effect.forEach(
    byItem.values(),
    (run) =>
      logCoordinationError(crashRun(run), "crashed Run recovery failed").pipe(
        Effect.annotateLogs({ run: run.id }),
      ),
    { concurrency: 1, discard: true },
  );
  yield* Effect.forEach(
    yield* (yield* Coordination).activeClaimsByUs,
    (active) =>
      logCoordinationError(freeClaim(active), "Claim release at boot failed").pipe(
        Effect.annotateLogs({ item: keyOf(active.item) }),
      ),
    { concurrency: 1, discard: true },
  );
});
