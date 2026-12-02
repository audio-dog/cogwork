import { RunId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";

import * as RunControl from "./run-control";

const runId = (id: string) => RunId.make(id);

const signalThenHold = (started: Deferred.Deferred<void>) =>
  Effect.flatMap(Deferred.make<void>(), (held) =>
    Effect.andThen(Deferred.succeed(started, undefined), Deferred.await(held)),
  );

describe("RunControl", () => {
  it.effect("forgets a registered fiber after ordinary completion without releasing its claim", () =>
    Effect.gen(function* () {
      const control = yield* RunControl.RunControl;
      const released = yield* Ref.make(false);

      yield* control.run(runId("run-1"), Effect.void, () => Ref.set(released, true));

      assert.isFalse(yield* Ref.get(released));
      assert.strictEqual((yield* control.cancel(runId("run-1")))._tag, "NotFound");
    }).pipe(Effect.provide(RunControl.layer), Effect.scoped),
  );

  it.effect("interrupts registered fibers when its layer closes without releasing their claims", () =>
    Effect.gen(function* () {
      const scope = yield* Scope.make();
      const context = yield* Layer.buildWithScope(RunControl.layer, scope);
      const control = Context.get(context, RunControl.RunControl);
      const started = yield* Deferred.make<void>();
      const released = yield* Ref.make(false);
      const fiber = yield* Effect.forkChild(
        control.run(runId("run-1"), signalThenHold(started), () => Ref.set(released, true)),
      );
      yield* Deferred.await(started);

      yield* Scope.close(scope, Exit.void);

      const exit = yield* Fiber.await(fiber);
      assert.isTrue(Exit.isFailure(exit) && Cause.hasInterrupts(exit.cause));
      assert.isFalse(yield* Ref.get(released));
    }),
  );

  it.effect("interrupts a registered fiber and releases its claim on manual cancellation", () =>
    Effect.gen(function* () {
      const control = yield* RunControl.RunControl;
      const started = yield* Deferred.make<void>();
      const released = yield* Deferred.make<RunControl.ManualCancellation>();
      const fiber = yield* Effect.forkChild(
        control.run(runId("run-1"), signalThenHold(started), (cancellation) =>
          Deferred.succeed(released, cancellation),
        ),
      );
      yield* Deferred.await(started);

      const cancellation = yield* control.cancel(runId("run-1"), { note: "Wrong approach" });
      assert.strictEqual(cancellation._tag, "Interrupting");
      if (!RunControl.RunCancellation.$is("Interrupting")(cancellation)) return;

      yield* cancellation.awaitTermination;
      assert.deepStrictEqual(yield* Deferred.await(released), { note: "Wrong approach" });
      const exit = yield* Fiber.await(fiber);
      assert.isTrue(Exit.isFailure(exit) && Cause.hasInterrupts(exit.cause));
      assert.strictEqual((yield* control.cancel(runId("run-1")))._tag, "NotFound");
      assert.strictEqual((yield* control.cancel(runId("unknown")))._tag, "NotFound");
    }).pipe(Effect.provide(RunControl.layer), Effect.scoped),
  );

  it.effect("propagates caller interruption without releasing the claim", () =>
    Effect.gen(function* () {
      const control = yield* RunControl.RunControl;
      const started = yield* Deferred.make<void>();
      const released = yield* Ref.make(false);
      const caller = yield* Effect.forkChild(
        control.run(runId("run-1"), signalThenHold(started), () => Ref.set(released, true)),
      );
      yield* Deferred.await(started);

      yield* Fiber.interrupt(caller);

      assert.isFalse(yield* Ref.get(released));
      assert.strictEqual((yield* control.cancel(runId("run-1")))._tag, "NotFound");
    }).pipe(Effect.provide(RunControl.layer), Effect.scoped),
  );

  it.effect("keeps a replacement registered after cancellation starts", () =>
    Effect.gen(function* () {
      const control = yield* RunControl.RunControl;
      const replacementCancelled = yield* Deferred.make<void>();
      const firstStarted = yield* Deferred.make<void>();
      const finishFirstTeardown = yield* Deferred.make<void>();
      const first = yield* Effect.forkChild(
        control.run(
          runId("run-1"),
          signalThenHold(firstStarted).pipe(Effect.ensuring(Deferred.await(finishFirstTeardown))),
        ),
      );
      yield* Deferred.await(firstStarted);

      const cancellation = yield* control.cancel(runId("run-1"));
      assert.strictEqual(cancellation._tag, "Interrupting");

      const replacementStarted = yield* Deferred.make<void>();
      const replacement = yield* Effect.forkChild(
        control.run(runId("run-1"), signalThenHold(replacementStarted), () =>
          Deferred.succeed(replacementCancelled, undefined),
        ),
      );
      yield* Deferred.await(replacementStarted);
      yield* Deferred.succeed(finishFirstTeardown, undefined);
      if (RunControl.RunCancellation.$is("Interrupting")(cancellation)) yield* cancellation.awaitTermination;

      assert.isUndefined(replacement.pollUnsafe());
      const replacementCancellation = yield* control.cancel(runId("run-1"));
      assert.strictEqual(replacementCancellation._tag, "Interrupting");
      if (RunControl.RunCancellation.$is("Interrupting")(replacementCancellation)) {
        yield* replacementCancellation.awaitTermination;
        assert.isTrue(yield* Deferred.isDone(replacementCancelled));
      }
      yield* Fiber.await(first);
    }).pipe(Effect.provide(RunControl.layer), Effect.scoped),
  );
});
