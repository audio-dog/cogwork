import type * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";

import { CheckpointError } from "./checkpoint-git.ts";
import { capture, deleteRefs, hasCheckpoint, restore, type RestoreInput } from "./checkpoint.ts";

/**
 * One checkpoint for each Repository of a working folder (GC-41). A capture that fails, or that
 * is slower than the budget, is data: the turn starts, and that Repository has no turn diff (GC-42).
 */
export const captureFolder = Effect.fn("Checkpoint.captureFolder")(function* (input: {
  readonly repositories: ReadonlyArray<string>;
  readonly ref: string;
  readonly budget: Duration.Input;
}) {
  return yield* Effect.forEach(
    input.repositories,
    (repository) =>
      capture({ repository, ref: input.ref }).pipe(
        Effect.timeoutOrElse({
          duration: input.budget,
          orElse: () =>
            Effect.fail(
              new CheckpointError({
                operation: "capture",
                reason: "timeout",
                repository,
                command: "capture",
                message: `the capture did not end in ${String(input.budget)}`,
              }),
            ),
        }),
        Effect.match({
          onFailure: (error) => ({ repository, checkpoint: null, error }),
          onSuccess: (checkpoint) => ({ repository, checkpoint, error: null }),
        }),
      ),
    { concurrency: "unbounded" },
  );
});

/**
 * Restores each Repository that has the checkpoint, and names those that it skipped (GC-54).
 * Before it changes a Repository, it takes a checkpoint of the files as they are. When one
 * restore fails after the first one started, it puts each changed Repository back from that
 * checkpoint, in the reverse order.
 */
export const restoreFolder = Effect.fn("Checkpoint.restoreFolder")(function* (input: {
  readonly targets: ReadonlyArray<RestoreInput>;
  readonly preRewindRef: string;
}) {
  const present = yield* Effect.forEach(input.targets, (target) =>
    hasCheckpoint(target).pipe(Effect.map((exists) => ({ target, exists }))),
  );
  const available = present.filter((entry) => entry.exists).map((entry) => entry.target);
  const skipped = present.filter((entry) => !entry.exists).map((entry) => entry.target.repository);

  const changed: Array<RestoreInput> = [];
  const notPutBack: Array<string> = [];
  const restoreOne = (target: RestoreInput) =>
    Effect.gen(function* () {
      yield* capture({ repository: target.repository, ref: input.preRewindRef });
      changed.push({ repository: target.repository, ref: input.preRewindRef });
      yield* restore(target);
    });
  const putBack = Effect.suspend(() =>
    Effect.forEach(
      changed.toReversed(),
      (snapshot) =>
        restore(snapshot).pipe(Effect.catch(() => Effect.sync(() => notPutBack.push(snapshot.repository)))),
      { discard: true },
    ),
  );
  // A checkpoint that Cogwork could not put back is the only copy of the files before the rewind.
  const deleteSnapshots = Effect.suspend(() =>
    Effect.forEach(
      changed.filter((snapshot) => !notPutBack.includes(snapshot.repository)),
      (snapshot) => Effect.ignore(deleteRefs({ repository: snapshot.repository, prefix: snapshot.ref })),
      { discard: true },
    ),
  );

  yield* Effect.forEach(available, restoreOne, { discard: true }).pipe(
    Effect.onError(() => putBack),
    Effect.ensuring(deleteSnapshots),
  );
  return { restored: available.map((target) => target.repository), skipped };
});
