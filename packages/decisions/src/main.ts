import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Command from "effect/cli/Command";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { areaCommand, areasCommand, mapCommand, printCommand, reportCommand } from "./commands.ts";
import * as GitHub from "./github.ts";

const decisions = Command.withSubcommands(Command.make("decisions"), [
  reportCommand,
  printCommand,
  areaCommand,
  areasCommand,
  mapCommand,
]);

NodeRuntime.runMain(
  Command.run(decisions, { version: "0.0.0" }).pipe(
    Effect.tapErrorTag("DecisionsError", (error) => Console.error(`decisions: ${error.message}`)),
    Effect.provide(Layer.provideMerge(GitHub.layer, NodeServices.layer)),
  ),
);
