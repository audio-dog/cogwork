import * as Argument from "effect/cli/Argument";
import * as Command from "effect/cli/Command";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";

import { type ControlStoreReadOptions, currentControlStore, overSocket, withDataFolder } from "./commands";
import { DaemonClient } from "./rpc";
import { formatDaemonLimits } from "./status";

const daemonLimitKeyArgument = Argument.Literals("limit", [
  "global-concurrency",
  "per-workspace-concurrency",
  "daily-budget",
]);

const daemonLimitValueArgument = Argument.Int("value");

const showLimits = Effect.fn("commands.showLimits")(function* (options: ControlStoreReadOptions) {
  yield* currentControlStore(options).pipe(Effect.map(formatDaemonLimits), Effect.flatMap(Console.log));
});

const setLimit = Effect.fn("commands.setLimit")(
  function* (options: {
    readonly socketPath: string;
    readonly limit: "global-concurrency" | "per-workspace-concurrency" | "daily-budget";
    readonly value: number;
  }) {
    const client = yield* DaemonClient;
    const current = yield* client.GetControlStore();
    const controlStore = yield* client.SetDaemonLimit({
      update: {
        key: options.limit,
        value: options.value,
        expectedRevision: current.daemonLimits.revision,
      },
    });
    yield* Console.log(formatDaemonLimits(controlStore));
  },
  (effect, options) => overSocket(effect, options.socketPath),
);

const limitsShowCommand = Command.make("show").pipe(
  Command.withHandler(
    withDataFolder((_input, folder) =>
      showLimits({ socketPath: folder.socket, controlStorePath: folder.controlStore }),
    ),
  ),
);

const limitsSetCommand = Command.make("set", {
  limit: daemonLimitKeyArgument,
  value: daemonLimitValueArgument,
}).pipe(
  Command.withHandler(
    withDataFolder(({ limit, value }, folder) => setLimit({ socketPath: folder.socket, limit, value })),
  ),
);

export const limitsCommand = Command.make("limits").pipe(
  Command.withSubcommands([limitsShowCommand, limitsSetCommand]),
);
