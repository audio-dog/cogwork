import {
  type DataFolder,
  type KeybindingsFileState,
  layersOf,
  type ResolvedSetting,
  resolveSetting,
  type SettingDefinition,
  settingDefinitions,
  settingsFileProblems,
  type SettingsFileState,
  type SettingsState,
  type SettingsStoreFile,
  type SettingValues,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Record from "effect/Record";
import type * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";

import { readSettingsFile } from "./settings-files";

type MachineSettingsFile = Extract<SettingsStoreFile, { readonly kind: "machine" | "keybindings" }>;

export interface SettingsStoreService {
  readonly snapshot: Stream.Stream<SettingsState>;
  readonly get: <A, Offer>(
    definition: SettingDefinition<A, Offer>,
  ) => Effect.Effect<ResolvedSetting<A, Offer>>;
  readonly reload: (file: MachineSettingsFile) => Effect.Effect<void>;
}

export class SettingsStore extends Context.Service<SettingsStore, SettingsStoreService>()(
  "@cogwork/engine/settings/settings-store/SettingsStore",
) {}

const problemsOf = (values: SettingValues, lines: ReadonlyMap<string, number>) => {
  const problems = new Map(
    settingsFileProblems(settingDefinitions, "machine", values).map((problem) => [problem.key, problem]),
  );
  // The lines have the order of the file. An object does not: it gives a key such as "1" before its other keys.
  return [...lines]
    .toSorted(([, a], [, b]) => a - b)
    .flatMap(([key, line]) =>
      Option.fromUndefinedOr(problems.get(key)).pipe(
        Option.map((problem) => ({ ...problem, line })),
        Option.toArray,
      ),
    );
};

const readMachine = Effect.fn("SettingsStore.readMachine")(function* (last: SettingsFileState) {
  const { exists, fault, values, lines } = yield* readSettingsFile(last.path, "object");
  if (fault !== null) return { ...last, exists, fault };
  return {
    ...last,
    exists,
    fault,
    values: Record.remove(values, "$schema"),
    problems: problemsOf(values, lines),
  };
});

const readKeybindings = Effect.fn("SettingsStore.readKeybindings")(function* (last: KeybindingsFileState) {
  const { exists, fault, values } = yield* readSettingsFile(last.path, "list");
  return fault === null ? { ...last, exists, fault, values } : { ...last, exists, fault };
});

const readers = {
  machine: (state: SettingsState) =>
    Effect.map(readMachine(state.machine), (machine) => ({ ...state, machine })),
  keybindings: (state: SettingsState) =>
    Effect.map(readKeybindings(state.keybindings), (keybindings) => ({ ...state, keybindings })),
};

const beforeFirstRead = { exists: false, problems: [], fault: null, watchFailed: false };

export const make = Effect.fn("SettingsStore.make")(function* (
  dataFolder: Pick<DataFolder, "settings" | "keybindings">,
) {
  const fs = yield* FileSystem.FileSystem;
  const state = yield* SubscriptionRef.make<SettingsState>({
    machine: yield* readMachine({ ...beforeFirstRead, path: dataFolder.settings, values: {} }),
    keybindings: yield* readKeybindings({ ...beforeFirstRead, path: dataFolder.keybindings, values: [] }),
    projects: {},
  });

  return SettingsStore.of({
    snapshot: SubscriptionRef.changes(state),
    get: Effect.fn("SettingsStore.get")(function* <A, Offer>(definition: SettingDefinition<A, Offer>) {
      return resolveSetting(definition, layersOf(yield* SubscriptionRef.get(state)));
    }),
    reload: Effect.fn("SettingsStore.reload")(
      ({ kind }: MachineSettingsFile) => SubscriptionRef.updateEffect(state, readers[kind]),
      Effect.provideService(FileSystem.FileSystem, fs),
    ),
  });
});

export const layer = (dataFolder: Pick<DataFolder, "settings" | "keybindings">) =>
  Layer.effect(SettingsStore, make(dataFolder));
