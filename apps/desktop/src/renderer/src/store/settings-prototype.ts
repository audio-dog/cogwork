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
  // An arrival writes only the entry of the page that opens. The page that closes stays mounted
  // until the router changes the address, and it reads its own entry until then.
  jumpsByPage: Atom.make<Readonly<Record<string, ReadonlyArray<string>>>>({}),
  notice: Atom.make<SettingsNotice | null>(null),
};
