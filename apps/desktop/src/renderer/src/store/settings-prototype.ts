// PROTOTYPE — throwaway (#1739).
import * as Atom from "effect/reactivity/Atom";

import { initialSettingsFiles } from "../components/settings-prototype-data";
import type { SettingsFiles } from "../components/settings-prototype-resolve";

export interface SettingsNotice {
  readonly id: number;
  readonly text: string;
}

export const settingsPrototypeAtoms = {
  files: Atom.make<SettingsFiles>(initialSettingsFiles),
  notice: Atom.make<SettingsNotice | null>(null),
};
