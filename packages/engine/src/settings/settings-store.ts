import {
  type DataFolder,
  type KeybindingsFileState,
  layersOf,
  type ResolvedSetting,
  resolveSetting,
  type SettingDefinition,
  settingDefinitions,
  type SettingsFile,
  settingsFileProblems,
  type SettingsFileState,
  type SettingsState,
  type SettingValues,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import type * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";

import { readSettingsFile } from "./settings-files";

type MachineSettingsFile = Extract<SettingsFile, { readonly kind: "machine" | "keybindings" }>;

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

const problemsOf = (values: SettingValues, lines: ReadonlyMap<string, number>) =>
  settingsFileProblems(settingDefinitions, "machine", values)
    .map((problem) => ({ ...problem, line: lines.get(problem.key) ?? null }))
    // An object gives a key such as "1" before its other keys, so its order is not the order of the file.
    .toSorted((a, b) => (a.line ?? 0) - (b.line ?? 0));

const settingValuesOf = (values: SettingValues): SettingValues =>
  Object.fromEntries(Object.entries(values).filter(([key]) => key !== "$schema"));

const readMachine = Effect.fn("SettingsStore.readMachine")(function* (last: SettingsFileState) {
  const { exists, fault, values, lines } = yield* readSettingsFile(last.path, "object");
  if (fault !== null) return { ...last, exists, fault };
  return { ...last, exists, fault, values: settingValuesOf(values), problems: problemsOf(values, lines) };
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
    get: (definition) =>
      Effect.map(SubscriptionRef.get(state), (current) => resolveSetting(definition, layersOf(current))),
    reload: ({ kind }) =>
      SubscriptionRef.updateEffect(state, readers[kind]).pipe(
        Effect.provideService(FileSystem.FileSystem, fs),
      ),
  });
});

export const layer = (dataFolder: Pick<DataFolder, "settings" | "keybindings">) =>
  Layer.effect(SettingsStore, make(dataFolder));
