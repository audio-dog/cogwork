import { NodeRuntime, NodeServices } from "@effect/platform-node";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import { check, probeRoot, type Check, type ProbeCase } from "./case-kit.ts";
import { captureCases } from "./cases-capture.ts";
import { cleanupCases } from "./cases-cleanup.ts";
import { diffCases } from "./cases-diff.ts";
import { restoreCases } from "./cases-restore.ts";
import { timingCases } from "./cases-timing.ts";

const cases: ReadonlyArray<ProbeCase> = [
  ...captureCases,
  ...timingCases,
  ...diffCases,
  ...restoreCases,
  ...cleanupCases,
];

const line = (item: Check) => {
  const mark = item.claim.startsWith("FACT ") ? "    " : item.ok ? "PASS" : "FAIL";
  return `${mark} ${item.claim}${item.detail === "" ? "" : `\n       ${item.detail}`}`;
};

const runCase = Effect.fnUntraced(function* (probe: ProbeCase) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const checks = yield* probe.body.pipe(
    Effect.catchCause((cause) =>
      Effect.succeed([check("the case runs to its end", false, Cause.pretty(cause))]),
    ),
  );
  const text = [`Case ${probe.id}: ${probe.title}`, ...checks.map(line), ""].join("\n");
  yield* fs.writeFileString(path.join(import.meta.dirname, "out", `${probe.id}.log`), text);
  yield* Effect.sync(() => process.stdout.write(`${text}\n`));
  return checks.every((item) => item.ok);
});

const selected = process.argv.slice(2);

const program = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.makeDirectory(probeRoot, { recursive: true });
  yield* fs.makeDirectory(path.join(import.meta.dirname, "out"), { recursive: true });
  const chosen = cases.filter((probe) => selected.length === 0 || selected.includes(probe.id));
  const passed = yield* Effect.forEach(chosen, runCase);
  yield* Effect.sync(() =>
    process.stdout.write(`${passed.filter(Boolean).length} of ${passed.length} cases passed\n`),
  );
});

NodeRuntime.runMain(program.pipe(Effect.provide(NodeServices.layer)));
