import * as Predicate from "effect/Predicate";
import type { ComponentType } from "react";

import { aboutDefinitions } from "./settings-prototype-page-about-data";
import { appearanceDefinitions } from "./settings-prototype-page-appearance-data";
import { archiveDefinitions } from "./settings-prototype-page-archive-data";
import { chatDefinitions } from "./settings-prototype-page-chat-data";
import { diffsDefinitions } from "./settings-prototype-page-diffs-data";
// PROTOTYPE — throwaway (#1739).
import { generalDefinitions } from "./settings-prototype-page-general-data";
import { harnessesDefinitions } from "./settings-prototype-page-harnesses-data";
import { keybindingsDefinitions } from "./settings-prototype-page-keybindings-data";
import { projectsDefinitions } from "./settings-prototype-page-projects-data";
import { sourceControlDefinitions } from "./settings-prototype-page-source-control-data";
import { threadsDefinitions } from "./settings-prototype-page-threads-data";
import { toolsDefinitions } from "./settings-prototype-page-tools-data";
import { worktreesDefinitions } from "./settings-prototype-page-worktrees-data";

export type SettingValue = boolean | number | string | null;

export interface SettingOption {
  readonly value: string;
  readonly label: string;
  readonly description?: string;
  readonly icon?: ComponentType<{ className?: string }>;
}

export type SettingControl =
  | { readonly kind: "switch" }
  | {
      readonly kind: "select";
      readonly options: ReadonlyArray<SettingOption>;
      readonly triggerClassName?: string;
    }
  | {
      readonly kind: "number";
      readonly unit: string;
      readonly minimum: number;
      readonly maximum: number;
      readonly valueWhenTurnedOn: number;
    }
  | { readonly kind: "text"; readonly placeholder: string };

export type SettingsPageId =
  | "general"
  | "appearance"
  | "chat"
  | "diffs"
  | "keybindings"
  | "harnesses"
  | "tools"
  | "threads"
  | "projects"
  | "source-control"
  | "worktrees"
  | "secrets"
  | "about"
  | "archive";

export interface SettingDefinition {
  readonly key: string;
  readonly title: string;
  readonly description: string;
  readonly descriptionByValue?: Readonly<Record<string, string>>;
  readonly statusByValue?: Readonly<Record<string, string>>;
  readonly ariaLabel?: string;
  readonly control: SettingControl;
  readonly default: SettingValue;
  readonly projectCanOverride: boolean;
  readonly projectFileCannotHold?: true;
  readonly page: SettingsPageId;
  readonly section: string;
  readonly searchTerms?: string;
  readonly searchTargetId?: string;
}

export const settingDefinitions: ReadonlyArray<SettingDefinition> = [
  ...generalDefinitions,
  ...worktreesDefinitions,
  ...appearanceDefinitions,
  ...chatDefinitions,
  ...diffsDefinitions,
  ...keybindingsDefinitions,
  ...harnessesDefinitions,
  ...toolsDefinitions,
  ...threadsDefinitions,
  ...projectsDefinitions,
  ...sourceControlDefinitions,
  ...aboutDefinitions,
  ...archiveDefinitions,
];

const definitionsByKey = new Map(settingDefinitions.map((definition) => [definition.key, definition]));

export const findDefinition = (key: string) => definitionsByKey.get(key);

export function definitionOf(key: string) {
  const definition = definitionsByKey.get(key);
  if (!definition) throw new Error(`No Setting definition has the key ${key}`);
  return definition;
}

export const settingRowId = (key: string) => `setting-${key}`;

export const isNumberSettingValue = (value: SettingValue): value is number => Predicate.isNumber(value);

const kindChecks: Record<SettingControl["kind"], (control: SettingControl, value: SettingValue) => boolean> =
  {
    switch: (_control, value) => Predicate.isBoolean(value),
    select: (control, value) =>
      control.kind === "select" && control.options.some((option) => option.value === value),
    number: (control, value) =>
      value === null ||
      (control.kind === "number" &&
        isNumberSettingValue(value) &&
        Number.isInteger(value) &&
        value >= control.minimum &&
        value <= control.maximum),
    text: (_control, value) => Predicate.isString(value),
  };

const kindExpectations: Record<SettingControl["kind"], (control: SettingControl) => string> = {
  switch: () => "true or false",
  select: (control) =>
    control.kind === "select" ? control.options.map((option) => `"${option.value}"`).join(", ") : "",
  number: (control) =>
    control.kind === "number" ? `null or a number from ${control.minimum} to ${control.maximum}` : "",
  text: () => "a text",
};

export const isValidSettingValue = (definition: SettingDefinition, value: SettingValue) =>
  kindChecks[definition.control.kind](definition.control, value);

export const expectedSettingValue = (definition: SettingDefinition) =>
  kindExpectations[definition.control.kind](definition.control);

const valueFormatters: Record<
  SettingControl["kind"],
  (control: SettingControl, value: SettingValue) => string
> = {
  switch: (_control, value) => (value ? "On" : "Off"),
  select: (control, value) =>
    (control.kind === "select"
      ? control.options.find((option) => option.value === value)?.label
      : undefined) ?? String(value),
  number: (control, value) =>
    value === null || control.kind !== "number" ? "Off" : `${value} ${value === 1 ? "day" : control.unit}`,
  text: (_control, value) => (value === "" ? "Empty" : String(value)),
};

export const formatSettingValue = (definition: SettingDefinition, value: SettingValue) =>
  valueFormatters[definition.control.kind](definition.control, value);
