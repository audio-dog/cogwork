import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as Console from "effect/Console";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";

import { runWatchProof, watchProofs } from "./watch-proofs";

/**
 * Runs each proof of the watch with no test runner, so that one bundled file can run on a second
 * operating system. `README.md` has the commands.
 */
class ProofsFailed extends Data.TaggedError("ProofsFailed")<{ readonly names: ReadonlyArray<string> }> {}

const report = (name: string, result: string) =>
  Effect.as(Console.log(`${result.padEnd(8)} ${name}`), result);

const program = Effect.gen(function* () {
  yield* Console.log(`${process.platform} ${process.arch}, Node ${process.version}`);
  const results = yield* Effect.forEach(
    watchProofs,
    (proof) =>
      runWatchProof(proof).pipe(
        Effect.catch((error) => Effect.as(Console.log(`         ${error.message}`), "FAILED")),
        Effect.flatMap((result) => report(proof.name, result)),
      ),
    { concurrency: 1 },
  );
  const failed = watchProofs.filter((_, index) => results[index] === "FAILED").map((proof) => proof.name);
  if (failed.length > 0) return yield* new ProofsFailed({ names: failed });
});

NodeRuntime.runMain(program);
