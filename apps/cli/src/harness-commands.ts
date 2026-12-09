import { type ControlStore, HarnessName, type HarnessReadiness } from "@cogwork/contracts";
import { readControlStore } from "@cogwork/engine";
import * as Argument from "effect/cli/Argument";
import * as Command from "effect/cli/Command";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { daemonOrStore, withDataFolder } from "./commands";
import { clientLayer, DaemonClient } from "./rpc";

const harnessArgument = Argument.String("harness");
const decodeHarness = Schema.decodeUnknownEffect(HarnessName);
const enablementLabel = (enabled: boolean) => (enabled ? "enabled" : "disabled");
const provideClient = (socket: string) => Effect.provide(clientLayer(socket));

export const formatHarnesses = (readiness: HarnessReadiness) =>
  readiness.harnesses
    .map((item) => `${item.harness}\t${enablementLabel(item.enabled)}\t${item.state._tag}`)
    .join("\n");

export const formatOfflineHarnesses = (controlStore: ControlStore) => {
  const settings = controlStore.harnessSettings.map(
    (item) => `${item.harness}\t${enablementLabel(item.enabled)}\tneeds a daemon`,
  );
  return ["readiness\tneeds a daemon", "unlisted Harnesses\tenabled", ...settings].join("\n");
};

const listHarnesses = Effect.fn("harness.list")(function* (options: {
  readonly socket: string;
  readonly controlStore: string;
}) {
  const output = yield* daemonOrStore(
    Effect.gen(function* () {
      const client = yield* DaemonClient;
      return formatHarnesses(yield* client.GetHarnessReadiness());
    }).pipe(provideClient(options.socket)),
    readControlStore(options.controlStore).pipe(Effect.map(formatOfflineHarnesses)),
  );
  yield* Console.log(output);
});

const setHarnessEnabled = Effect.fn("harness.setEnabled")(
  function* (options: { readonly socket: string; readonly harness: string; readonly enabled: boolean }) {
    const harness = yield* decodeHarness(options.harness);
    const client = yield* DaemonClient;
    yield* client.SetHarnessEnabled({ harness, enabled: options.enabled });
    yield* Console.log(`${harness} Harness ${enablementLabel(options.enabled)}.`);
  },
  (effect, options) => effect.pipe(provideClient(options.socket)),
);

const enableCommand = (enabled: boolean) =>
  Command.make(enabled ? "enable" : "disable", {
    harness: harnessArgument,
  }).pipe(
    Command.withHandler(
      withDataFolder(({ harness }, folder) => setHarnessEnabled({ socket: folder.socket, harness, enabled })),
    ),
  );

const listCommand = Command.make("list").pipe(
  Command.withHandler(
    withDataFolder((_input, folder) =>
      listHarnesses({ socket: folder.socket, controlStore: folder.controlStore }),
    ),
  ),
);

export const harnessCommand = Command.make("harness").pipe(
  Command.withSubcommands([listCommand, enableCommand(true), enableCommand(false)]),
);
