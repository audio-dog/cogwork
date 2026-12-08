import { keyOf, ParkReason, type RunRecord, refOfKey } from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Metric from "effect/Metric";
import * as Ref from "effect/Ref";

import { type ActiveClaim, Coordination, type CoordinationError } from "./coordination";
import { RunLedger } from "./run-ledger";
import { Scheduler } from "./scheduler";
import { WorkflowRun } from "./workflow-run";

const claimsFreed = Metric.counter("cogwork_crash_recovery_claims_freed_total", {
  description:
    "Claims of this daemon's claimant that no in-flight job held, freed at boot or on a heartbeat.",
});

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

type FoundAt = "boot" | "heartbeat";

const freeClaim = Effect.fn("CrashRecovery.freeClaim")(function* (
  { item, claim }: ActiveClaim,
  found: FoundAt,
) {
  yield* (yield* Coordination).release(item, claim);
  yield* Metric.update(Metric.withAttributes(claimsFreed, { found }), 1);
  yield* Effect.logWarning("freed a Claim that no job held", {
    operation: claim.operation,
    claimedAtMillis: claim.claimedAtMillis,
    found,
  });
});

const logCoordinationError = <A, R>(effect: Effect.Effect<A, CoordinationError, R>, message: string) =>
  Effect.catchTag(effect, "CoordinationError", (error) =>
    Effect.logWarning(message, { message: error.message }),
  );

const freeClaims = (claims: ReadonlyArray<ActiveClaim>, found: FoundAt) =>
  Effect.forEach(
    claims,
    (active) =>
      logCoordinationError(freeClaim(active, found), "Claim release failed").pipe(
        Effect.annotateLogs({ item: keyOf(active.item) }),
      ),
    { concurrency: 1, discard: true },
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
  yield* freeClaims(yield* (yield* Coordination).activeClaimsByUs, "boot");
});

const sameClaim = (left: ActiveClaim, right: ActiveClaim) =>
  keyOf(left.item) === keyOf(right.item) && left.claim.claimedAtMillis === right.claim.claimedAtMillis;

export const sweepUnheldClaims = Effect.fn("CrashRecovery.sweepUnheldClaims")(function* (
  unheldBefore: Ref.Ref<ReadonlyArray<ActiveClaim>>,
) {
  if (yield* (yield* Scheduler).draining) return yield* Ref.set(unheldBefore, []);
  const claims = yield* (yield* Coordination).activeClaimsByUs;
  const inFlight = yield* (yield* WorkflowRun).itemsInFlight;
  const unheld = claims.filter(({ item }) => !inFlight.has(keyOf(item)));
  const before = yield* Ref.getAndSet(unheldBefore, unheld);
  yield* freeClaims(
    unheld.filter((active) => before.some((earlier) => sameClaim(earlier, active))),
    "heartbeat",
  );
});
