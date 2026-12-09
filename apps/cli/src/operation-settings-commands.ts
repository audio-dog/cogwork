import {
  type ControlStore,
  DefaultSettingLevel,
  ModelOptionSelections,
  type OperationSettingContext,
  OperationSettingCell,
  OperationSettingName,
  type OperationSettingRefused,
  OperationSettingRow,
  OperationSettingUpdate,
  operationSettingNames,
  PrivateWorkspaceOverlayScope,
  resolveOperationSetting,
  RuntimeHostScope,
  SettingsProfileScope,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Argument from "effect/cli/Argument";
import * as CliError from "effect/cli/CliError";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { currentControlStore, overSocket, withDataFolder } from "./commands";
import { DaemonClient } from "./rpc";
import { terminalLine } from "./terminal-text";

const operationSettingArgument = Argument.Literals("setting", OperationSettingName.literals);
const operationSettingValueArgument = Argument.String("value");
const operationSettingScopeFlag = Flag.Literals("scope", ["profile", "host", "overlay"]).pipe(
  Flag.withDefault("profile"),
);
const operationSettingWorkspaceFlag = Flag.String("workspace").pipe(Flag.optional);

type ResolvedOperationSettingValue = ReturnType<typeof resolveOperationSetting>;

const isEmptyArray = (value: ResolvedOperationSettingValue) =>
  Array.isArray(value) ? value.length === 0 : false;

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

const operationSettingFormatRules: ReadonlyArray<{
  readonly when: (value: ResolvedOperationSettingValue) => boolean;
  readonly format: (value: ResolvedOperationSettingValue) => string;
}> = [
  { when: (value) => value === null, format: () => "unset" },
  { when: isEmptyArray, format: () => "unset" },
  {
    when: Predicate.isObjectOrArray,
    format: (value) => Option.getOrElse(encodeJson(value), () => "unreadable"),
  },
  { when: () => true, format: String },
];

const formatOperationSettingValue = (value: ResolvedOperationSettingValue) =>
  operationSettingFormatRules.find(({ when }) => when(value))?.format(value) ?? "unset";

export const formatOperationSettings = (controlStore: ControlStore, context: OperationSettingContext) =>
  operationSettingNames
    .map((setting) =>
      [
        setting,
        formatOperationSettingValue(
          resolveOperationSetting(controlStore.operationSettings, setting, context),
        ),
      ].join(": "),
    )
    .join("\n");

const decodeModelOptionSelections = Schema.decodeUnknownEffect(Schema.fromJsonString(ModelOptionSelections));
const decodeOperationSettingCell = Schema.decodeUnknownEffect(OperationSettingCell);
const decodeOperationSettingRow = Schema.decodeUnknownEffect(OperationSettingRow);
const operationSettingInputError = (message: string, cause: unknown) =>
  new CliError.UserError({ cause, userMessage: terminalLine(message) });
const schemaInputError = (error: Schema.SchemaError) => operationSettingInputError(error.message, error);

interface OperationSettingOptions {
  readonly setting: OperationSettingName;
  readonly scope: "profile" | "host" | "overlay";
  readonly workspace: Option.Option<string>;
}

const operationSettingScopes = {
  profile: () => Effect.succeed(SettingsProfileScope.make({})),
  host: () => Effect.succeed(RuntimeHostScope.make({})),
  overlay: (workspace: Option.Option<string>) =>
    Schema.decodeEffect(WorkspaceId)(Option.getOrElse(workspace, () => "")).pipe(
      Effect.map((id) => PrivateWorkspaceOverlayScope.make({ workspace: id })),
      Effect.mapError((error) => operationSettingInputError(`Invalid workspace: ${error.message}`, error)),
    ),
};

const operationSettingValueParsers: Record<
  OperationSettingName,
  (value: string) => Effect.Effect<unknown, CliError.UserError>
> = {
  harness: Effect.succeed,
  model: Effect.succeed,
  "model-options": (value: string) =>
    decodeModelOptionSelections(value).pipe(Effect.mapError(schemaInputError)),
};

const operationSettingValue = (setting: OperationSettingName, value: string) =>
  operationSettingValueParsers[setting](value);

const operationSettingContext = Effect.fn("commands.operationSettingContext")(function* (options: {
  readonly workspace: Option.Option<string>;
}) {
  const workspace = Option.isSome(options.workspace)
    ? yield* Schema.decodeEffect(WorkspaceId)(options.workspace.value)
    : null;
  return { workspace };
});

export const formatOperationSettingRefusal = (refusal: OperationSettingRefused) =>
  `${terminalLine(refusal.source)} refused ${refusal.setting}: ${terminalLine(refusal.reason)}`;

export const operationSettingError = (refusal: OperationSettingRefused) =>
  operationSettingInputError(formatOperationSettingRefusal(refusal), refusal);

export const makeOperationSettingUpdate = Effect.fn("commands.makeOperationSettingUpdate")(function* (
  options: OperationSettingOptions,
  value: Option.Option<string>,
) {
  const cell = {
    setting: options.setting,
    scope: yield* operationSettingScopes[options.scope](options.workspace),
    level: DefaultSettingLevel.make({}),
  };
  if (Option.isNone(value)) {
    return OperationSettingUpdate.cases.Clear.make({
      cell: yield* decodeOperationSettingCell(cell).pipe(Effect.mapError(schemaInputError)),
    });
  }
  const settingValue = yield* operationSettingValue(options.setting, value.value);
  return OperationSettingUpdate.cases.Set.make({
    row: yield* decodeOperationSettingRow({ ...cell, value: settingValue }).pipe(
      Effect.mapError(schemaInputError),
    ),
  });
});

const showOperationSettings = Effect.fn("commands.showOperationSettings")(function* (options: {
  readonly socketPath: string;
  readonly controlStorePath: string;
  readonly workspace: Option.Option<string>;
}) {
  const context = yield* operationSettingContext(options);
  yield* currentControlStore(options).pipe(
    Effect.map((controlStore) => formatOperationSettings(controlStore, context)),
    Effect.flatMap(Console.log),
  );
});

const changeOperationSetting = Effect.fn("commands.changeOperationSetting")(
  function* (
    options: OperationSettingOptions & {
      readonly socketPath: string;
      readonly value: Option.Option<string>;
    },
  ) {
    const client = yield* DaemonClient;
    const update = yield* makeOperationSettingUpdate(options, options.value);
    const context = yield* operationSettingContext(options);
    yield* client.SetOperationSetting({ updates: [update] }).pipe(
      Effect.catchTag("OperationSettingRefused", (refusal) => Effect.fail(operationSettingError(refusal))),
      Effect.flatMap((controlStore) => Console.log(formatOperationSettings(controlStore, context))),
    );
  },
  (effect, options) => overSocket(effect, options.socketPath),
);

const operationSettingsShowCommand = Command.make("show", {
  workspace: operationSettingWorkspaceFlag,
}).pipe(
  Command.withHandler(
    withDataFolder(({ workspace }, folder) =>
      showOperationSettings({
        socketPath: folder.socket,
        controlStorePath: folder.controlStore,
        workspace,
      }),
    ),
  ),
);

const operationSettingOptions = {
  setting: operationSettingArgument,
  scope: operationSettingScopeFlag,
  workspace: operationSettingWorkspaceFlag,
};

const operationSettingsSetCommand = Command.make("set", {
  ...operationSettingOptions,
  value: operationSettingValueArgument,
}).pipe(
  Command.withHandler(
    withDataFolder(({ value, ...options }, folder) =>
      changeOperationSetting({ socketPath: folder.socket, ...options, value: Option.some(value) }),
    ),
  ),
);

const operationSettingsClearCommand = Command.make("clear", operationSettingOptions).pipe(
  Command.withHandler(
    withDataFolder((options, folder) =>
      changeOperationSetting({ socketPath: folder.socket, ...options, value: Option.none() }),
    ),
  ),
);

export const operationSettingsCommand = Command.make("operation-settings").pipe(
  Command.withDescription("Show, set, or clear Operation settings"),
  Command.withSubcommands([
    operationSettingsShowCommand,
    operationSettingsSetCommand,
    operationSettingsClearCommand,
  ]),
);
