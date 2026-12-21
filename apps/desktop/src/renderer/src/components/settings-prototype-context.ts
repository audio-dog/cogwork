// PROTOTYPE — throwaway (#1739).
import { createContext, use } from "react";

import type { SettingsNotice } from "../store/settings-prototype";
import type { FixtureProblem, PrototypeProject } from "./settings-prototype-data";
import type { SettingsPageId, SettingValue } from "./settings-prototype-definitions";
import {
  resolveSetting,
  type SettingsFileRef,
  type SettingsFiles,
  type SettingsProblem,
} from "./settings-prototype-resolve";

export interface SettingsPrototypeContextValue {
  readonly state: {
    readonly page: SettingsPageId;
    readonly selectedProjectId: string | null;
    readonly levelProjectId: string | null;
    readonly jumpTargetId: string | null;
    readonly jumps: ReadonlyArray<string>;
    readonly notice: SettingsNotice | null;
  };
  readonly actions: {
    readonly openPage: (page: SettingsPageId) => void;
    readonly selectProject: (projectId: string | null) => void;
    readonly jumpTo: (page: SettingsPageId, targetId: string) => void;
    readonly clearJump: () => void;
    readonly setSetting: (key: string, value: SettingValue) => void;
    readonly resetSetting: (key: string) => void;
    readonly restorePageDefaults: () => void;
    readonly openFile: (ref: SettingsFileRef) => void;
    readonly dismissNotice: () => void;
    readonly toggleFixtureProblem: (problem: FixtureProblem) => void;
  };
  readonly meta: {
    readonly files: SettingsFiles;
    readonly projects: ReadonlyArray<PrototypeProject>;
    readonly selectedProject: PrototypeProject | null;
    readonly problems: ReadonlyArray<SettingsProblem>;
    readonly pageSettingKeysSetOnMachine: ReadonlyArray<string>;
  };
}

export const SettingsPrototypeContext = createContext<SettingsPrototypeContextValue | null>(null);

export function useSettingsPrototype() {
  const value = use(SettingsPrototypeContext);
  if (!value) throw new Error("useSettingsPrototype needs a SettingsPrototypeProvider");
  return value;
}

export function useSetting(key: string) {
  const { state, actions, meta } = useSettingsPrototype();
  const resolved = resolveSetting(meta.files, key, state.levelProjectId);
  return {
    definition: resolved.definition,
    value: resolved.value,
    source: resolved.source,
    problems: resolved.problems,
    set: (value: SettingValue) => actions.setSetting(key, value),
    reset: () => actions.resetSetting(key),
  };
}
