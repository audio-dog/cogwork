import {
  Cause,
  keyOf,
  LineageId,
  WorkItemId,
  type WorkItemKey,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Struct from "effect/Struct";
import * as TestClock from "effect/testing/TestClock";

import { type ActiveClaim, Coordination, type CoordinationError } from "./coordination";
import * as ControlStoreCoordination from "./coordination-control-store";
import { sweepUnheldClaims } from "./crash-recovery";
import { Scheduler } from "./scheduler";
import { temporaryControlStoreLayer } from "./testing/temporary-control-store";
import { WorkflowRun } from "./workflow-run";

const issue = WorkItemRef.cases.Issue.make({
  workspace: WorkspaceId.make("github"),
  id: WorkItemId.make("#1"),
});

const environment = Layer.mergeAll(
  ControlStoreCoordination.layer.pipe(Layer.provide(temporaryControlStoreLayer)),
  Layer.mock(Scheduler, { draining: Effect.succeed(false) }),
);

const takeClaim = Effect.fn("CrashRecoveryTest.takeClaim")(function* () {
  const coordination = yield* Coordination;
  yield* TestClock.adjust("1 second");
  yield* coordination.observe(issue, "label:needs-triage:1", Cause.cases.Unknown.make({}));
  return yield* coordination.claim(issue, {
    operation: { workflow: "coding", operation: "triage" },
    lineage: { root: LineageId.make(keyOf(issue)), parent: null, hop: 0 },
  });
});

const sweepTwice = Effect.fn("CrashRecoveryTest.sweepTwice")(function* (
  duringFirstRead: Effect.Effect<unknown, CoordinationError, Coordination>,
  laterReads: ReadonlySet<WorkItemKey>,
) {
  const coordination = yield* Coordination;
  const pending = yield* Ref.make(
    duringFirstRead.pipe(Effect.provideService(Coordination, coordination), Effect.orDie, Effect.asVoid),
  );
  const inFlight = yield* Ref.make<ReadonlySet<WorkItemKey>>(new Set());
  const unheldBefore = yield* Ref.make<ReadonlyArray<ActiveClaim>>([]);
  yield* sweepUnheldClaims(unheldBefore).pipe(
    Effect.andThen(Ref.set(inFlight, laterReads)),
    Effect.andThen(sweepUnheldClaims(unheldBefore)),
    Effect.provideService(
      WorkflowRun,
      Struct.assign(WorkflowRun.defaultValue(), {
        itemsInFlight: Effect.tap(Ref.get(inFlight), () =>
          Effect.flatten(Ref.getAndSet(pending, Effect.void)),
        ),
      }),
    ),
  );
  return (yield* coordination.read(issue)).claim?.claimedAtMillis;
});

describe("Crash recovery heartbeat sweep", () => {
  it.effect("keeps a Claim that its job takes between the two reads of a tick", () =>
    Effect.gen(function* () {
      const claimedAt = yield* sweepTwice(takeClaim(), new Set([keyOf(issue)]));

      assert.strictEqual(claimedAt, 1000);
    }).pipe(Effect.provide(environment)),
  );

  it.effect("keeps the next Claim of an item whose Claim is released between the two reads of a tick", () =>
    Effect.gen(function* () {
      const released = yield* takeClaim();

      const claimedAt = yield* sweepTwice(
        Effect.andThen((yield* Coordination).release(issue, released), takeClaim()),
        new Set(),
      );

      assert.strictEqual(claimedAt, 2000);
    }).pipe(Effect.provide(environment)),
  );
});
