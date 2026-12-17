import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";

import { claudeCases } from "./claude-cases";
import { codexCases } from "./codex-cases";
import { cursorCases } from "./cursor-cases";
import { setUpScratch } from "./scratch";

const cases: Record<string, Effect.Effect<unknown, unknown, NodeServices.NodeServices>> = {
  setup: setUpScratch(),
  ...claudeCases,
  ...codexCases,
  ...cursorCases,
};

const caseName = process.argv[2] ?? "";
const selected = cases[caseName];

const program =
  selected === undefined
    ? Console.error(`Give one case: ${Object.keys(cases).join(", ")}`)
    : selected.pipe(
        Effect.flatMap((result) => Console.log(JSON.stringify({ case: caseName, result }, null, 2))),
      );

NodeRuntime.runMain(program.pipe(Effect.provide(NodeServices.layer)));
