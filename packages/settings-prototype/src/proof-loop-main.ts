// Runs one proof of the watch many times, with the debug log, to count the changes that the watch does not see.
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as References from "effect/References";

import { runWatchProof, watchProofs } from "./watch-proofs";

const name = process.argv[2] ?? "a deleted file, and then a new file";
const rounds = Number(process.argv[3] ?? 100);
const verbose = process.argv[4] === "verbose";
const proof = watchProofs.find((candidate) => candidate.name === name);

const program = Effect.gen(function* () {
  if (proof === undefined) return yield* Effect.die(`no proof ${name}`);
  const results = yield* Effect.forEach(
    Array.from({ length: rounds }),
    (_, round) =>
      runWatchProof(proof).pipe(
        Effect.as("proved"),
        Effect.catch((error) => Effect.as(Console.log(`round ${round}: ${error.message}`), "FAILED")),
      ),
    { concurrency: 1 },
  );
  yield* Console.log(
    `${name}: ${results.filter((result) => result === "FAILED").length} of ${rounds} failed`,
  );
}).pipe(Effect.provide(verbose ? Layer.succeed(References.MinimumLogLevel, "Debug") : Layer.empty));

NodeRuntime.runMain(program);
