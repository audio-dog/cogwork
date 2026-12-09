import type { PluginMutationResult } from "@cogwork/contracts";
import * as Argument from "effect/cli/Argument";
import * as Command from "effect/cli/Command";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";

import { withDataFolder } from "./commands";
import { clientLayer, DaemonClient } from "./rpc";

const pluginIdArgument = Argument.String("plugin-id");

export const formatPluginMutation = (verb: "Installed" | "Uninstalled", result: PluginMutationResult) =>
  [`${verb} Plugin.`, ...result.notices.map((notice) => `Notice: ${notice}`)].join("\n");

const mutatePlugin = Effect.fn("plugin.mutate")(
  function* (options: {
    readonly socket: string;
    readonly pluginId: string;
    readonly operation: "install" | "uninstall";
  }) {
    const client = yield* DaemonClient;
    const result =
      options.operation === "install"
        ? yield* client.InstallPlugin({ pluginId: options.pluginId })
        : yield* client.UninstallPlugin({ pluginId: options.pluginId });
    yield* Console.log(
      formatPluginMutation(options.operation === "install" ? "Installed" : "Uninstalled", result),
    );
  },
  (effect, options) => effect.pipe(Effect.provide(clientLayer(options.socket))),
);

const pluginMutationCommand = (operation: "install" | "uninstall") =>
  Command.make(operation, {
    pluginId: pluginIdArgument,
  }).pipe(
    Command.withHandler(
      withDataFolder(({ pluginId }, folder) => mutatePlugin({ socket: folder.socket, pluginId, operation })),
    ),
  );

export const pluginCommand = Command.make("plugin").pipe(
  Command.withSubcommands([pluginMutationCommand("install"), pluginMutationCommand("uninstall")]),
);
