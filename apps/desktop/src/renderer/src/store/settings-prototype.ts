// PROTOTYPE — throwaway (#1739).
import * as Atom from "effect/reactivity/Atom";

import { initialSettingsFiles } from "../components/settings-prototype-data";
import type { SettingsFiles } from "../components/settings-prototype-resolve";

export type ProblemVariant = "A" | "B" | "C";
export type WordsVariant = "A" | "B" | "C";

const variants: ReadonlyArray<"A" | "B" | "C"> = ["A", "B", "C"];

export const variantOf = (value: string | undefined) => variants.find((variant) => variant === value) ?? "A";

export const problemsPageParam = "problems";

export interface SettingsNotice {
  readonly id: number;
  readonly text: string;
}

export const settingsPrototypeAtoms = {
  files: Atom.make<SettingsFiles>(initialSettingsFiles),
  notice: Atom.make<SettingsNotice | null>(null),
};
