import {
  type ControlStore,
  DefaultSettingLevel,
  ModelOptionSelections,
  type OperationSettingContext,
  OperationSettingName,
  type OperationSettingRefused,
  OperationSettingScope,
  OperationSettingUpdate,
  operationSettingNames,
  PrivateWorkspaceOverlayScope,
  resolveOperationSetting,
  RuntimeHostScope,
  SettingsProfileScope,
  TrimmedNonEmptyString,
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

import { controlStoreFlag, currentControlStore, overSocket, socketFlag } from "./commands";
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

const operationSettingInputError = (message: string, cause: unknown) =>
  new CliError.UserError({ cause, userMessage: terminalLine(message) });

const decodeInput =
  <A, I>(schema: Schema.Codec<A, I>) =>
  (input: I) =>
    Schema.decodeEffect(schema)(input).pipe(
      Effect.mapError((error) => operationSettingInputError(error.message, error)),
    );

const decodeWorkspaceId = decodeInput(WorkspaceId);
const decodeSettingValue = decodeInput(TrimmedNonEmptyString);
const decodeModelOptionSelections = decodeInput(Schema.fromJsonString(ModelOptionSelections));

interface OperationSettingOptions {
  readonly setting: OperationSettingName;
  readonly scope: "profile" | "host" | "overlay";
  readonly workspace: Option.Option<string>;
}

const operationSettingScopes = {
  profile: () => Effect.succeed(SettingsProfileScope.make({})),
  host: () => Effect.succeed(RuntimeHostScope.make({})),
  overlay: (workspace: Option.Option<string>) =>
    decodeWorkspaceId(Option.getOrElse(workspace, () => "")).pipe(
      Effect.map((id) => PrivateWorkspaceOverlayScope.make({ workspace: id })),
    ),
};

const level = DefaultSettingLevel.make({});

const principalScope = (setting: OperationSettingName, scope: OperationSettingScope) =>
  OperationSettingScope.match(scope, {
    SettingsProfile: (profile) => Effect.succeed(profile),
    PrivateWorkspaceOverlay: (overlay) => Effect.succeed(overlay),
    RuntimeHost: () =>
      Effect.fail(operationSettingInputError(`The ${setting} setting has no host scope`, scope)),
  });

const operationSettingCells = {
  harness: (scope: OperationSettingScope) => Effect.succeed({ setting: "harness" as const, scope, level }),
  model: (scope: OperationSettingScope) =>
    principalScope("model", scope).pipe(
      Effect.map((principal) => ({ setting: "model" as const, scope: principal, level })),
    ),
  "model-options": (scope: OperationSettingScope) =>
    principalScope("model-options", scope).pipe(
      Effect.map((principal) => ({ setting: "model-options" as const, scope: principal, level })),
    ),
};

const withValue = <Cell, Value, CellError, ValueError>(
  cell: Effect.Effect<Cell, CellError>,
  value: Effect.Effect<Value, ValueError>,
) => Effect.zipWith(cell, value, (fields, decoded) => ({ ...fields, value: decoded }));

const operationSettingRows = {
  harness: (scope: OperationSettingScope, value: string) =>
    withValue(operationSettingCells.harness(scope), decodeSettingValue(value)),
  model: (scope: OperationSettingScope, value: string) =>
    withValue(operationSettingCells.model(scope), decodeSettingValue(value)),
  "model-options": (scope: OperationSettingScope, value: string) =>
    withValue(operationSettingCells["model-options"](scope), decodeModelOptionSelections(value)),
};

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
  const scope = yield* operationSettingScopes[options.scope](options.workspace);
  if (Option.isNone(value)) {
    return OperationSettingUpdate.cases.Clear.make({
      cell: yield* operationSettingCells[options.setting](scope),
    });
  }
  return OperationSettingUpdate.cases.Set.make({
    row: yield* operationSettingRows[options.setting](scope, value.value),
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
  socket: socketFlag,
  controlStore: controlStoreFlag,
  workspace: operationSettingWorkspaceFlag,
}).pipe(
  Command.withHandler(({ socket, controlStore, workspace }) =>
    showOperationSettings({
      socketPath: socket,
      controlStorePath: controlStore,
      workspace,
    }),
  ),
);

const operationSettingOptions = {
  socket: socketFlag,
  setting: operationSettingArgument,
  scope: operationSettingScopeFlag,
  workspace: operationSettingWorkspaceFlag,
};

const operationSettingsSetCommand = Command.make("set", {
  ...operationSettingOptions,
  value: operationSettingValueArgument,
}).pipe(
  Command.withHandler(({ socket, value, ...options }) =>
    changeOperationSetting({ socketPath: socket, ...options, value: Option.some(value) }),
  ),
);

const operationSettingsClearCommand = Command.make("clear", operationSettingOptions).pipe(
  Command.withHandler(({ socket, ...options }) =>
    changeOperationSetting({ socketPath: socket, ...options, value: Option.none() }),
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
