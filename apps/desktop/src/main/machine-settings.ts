import {
  type DataFolder,
  resolveSetting,
  settingDefinitionOf,
  settingDefinitions,
  type SettingValues,
} from "@cogwork/contracts";
import {
  Cause,
  Context,
  Deferred,
  Effect,
  FileSystem,
  Layer,
  Option,
  Path,
  Predicate,
  Schema,
  Stream,
  SubscriptionRef,
} from "effect";
import * as Jsonc from "jsonc-parser";

export interface MachineSettingsService {
  readonly get: (key: string, fallback: boolean) => boolean;
  readonly changes: (key: string, fallback: boolean) => Stream.Stream<boolean>;
}

export class MachineSettings extends Context.Service<MachineSettings, MachineSettingsService>()(
  "@cogwork/desktop/main/machine-settings/MachineSettings",
) {}

interface SettingsLocations extends Pick<DataFolder, "root" | "settings"> {
  readonly cache: Pick<DataFolder["cache"], "settings">;
}

const decodeValues = Schema.decodeUnknownOption(Schema.Record(Schema.String, Schema.Json));

const parseValues = (text: string) => {
  const errors: Array<Jsonc.ParseError> = [];
  const parsed: unknown = Jsonc.parse(text, errors, { allowTrailingComma: true, allowEmptyContent: true });
  return errors.length === 0 ? decodeValues(parsed === undefined ? {} : parsed) : Option.none();
};

// The parser calls itself for each level, so a file with thousands of levels overflows the stack.
const parseValuesOrNone = (text: string) => Option.flatten(Option.liftThrowable(parseValues)(text));

const readValues = Effect.fn("MachineSettings.readValues")(function* (file: string) {
  const fs = yield* FileSystem.FileSystem;
  return yield* fs.readFileString(file).pipe(
    Effect.map(parseValuesOrNone),
    Effect.catchReason("PlatformError", "NotFound", () => Effect.succeedSome<SettingValues>({})),
    Effect.tapError((error) => Effect.logWarning("Cogwork cannot read a Settings file", { file, error })),
    Effect.orElseSucceed(() => Option.none<SettingValues>()),
  );
});

export const make = Effect.fn("MachineSettings.make")(function* (
  dataFolder: SettingsLocations,
  definitions: typeof settingDefinitions,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const lastGoodCopy = yield* readValues(path.join(dataFolder.cache.settings, "machine.json"));
  const values = yield* SubscriptionRef.make(Option.getOrElse(lastGoodCopy, (): SettingValues => ({})));
  const reload = SubscriptionRef.updateSomeEffect(values, () => readValues(dataFolder.settings));

  const settingsFileName = path.basename(dataFolder.settings);
  const watchStarted = yield* Deferred.make<void>();
  yield* fs.watch(dataFolder.root, { onReady: () => Deferred.doneUnsafe(watchStarted, Effect.void) }).pipe(
    Stream.filter((event) => event.path === settingsFileName),
    Stream.debounce("100 millis"),
    Stream.runForEach(() => reload),
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterruptsOnly(cause),
      (cause) => Effect.logWarning("Cogwork cannot watch the Settings file", { cause }),
    ),
    Effect.ensuring(Deferred.succeed(watchStarted, undefined)),
    Effect.forkScoped,
  );
  yield* Deferred.await(watchStarted);
  yield* reload;

  const valueIn = (machine: SettingValues, key: string, fallback: boolean) =>
    settingDefinitionOf(key, definitions).pipe(
      Option.map((definition) => resolveSetting(definition, { machine, project: null }).value),
      Option.filter(Predicate.isBoolean),
      Option.getOrElse(() => fallback),
    );

  return MachineSettings.of({
    get: (key, fallback) => valueIn(SubscriptionRef.getUnsafe(values), key, fallback),
    changes: (key, fallback) =>
      SubscriptionRef.changes(values).pipe(
        Stream.map((machine) => valueIn(machine, key, fallback)),
        Stream.changes,
      ),
  });
});

export const layer = (dataFolder: SettingsLocations, definitions = settingDefinitions) =>
  Layer.effect(MachineSettings, make(dataFolder, definitions));
