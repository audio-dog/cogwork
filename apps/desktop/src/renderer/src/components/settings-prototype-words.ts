// PROTOTYPE — throwaway (#1739).
import type { SettingsFileRef, SettingsProblemKind } from "./settings-prototype-resolve";

const fileWords: Readonly<Record<SettingsFileRef["kind"], string>> = {
  machine: "Settings file",
  projectFile: "Project file",
  project: "Project settings",
};

const problemKindWords: Readonly<Record<SettingsProblemKind, string>> = {
  parse: "The file does not parse",
  unknownKey: "Unknown key",
  cannotHold: "Key not permitted in this file",
  value: "Value not valid",
};

export const settingsWords = {
  selector: {
    sentence: "Applying settings for",
    allProjects: "All projects",
    ariaLabel: "Project scope",
  },
  reset: {
    machine: "Reset to default",
    project: "Reset to inherited value",
    ariaLabel: (title: string) => `Reset ${title} to default`,
  },
  restoreDefaults: "Restore machine defaults",
  readOnly: {
    projectCannotOverride: "Saved on this machine. Select All projects to change it.",
    fileDoesNotParse: (path: string) => `${path} does not parse. Repair the file to change this setting.`,
  },
  file: fileWords,
  openFile: (path: string) => `Open ${path}`,
  noFile: "This file does not exist.",
  openedFile: (path: string) => `Opened ${path}`,
  problem: {
    count: (count: number) => `${count} ${count === 1 ? "problem" : "problems"}`,
    kind: problemKindWords,
    parseError: (path: string, line: number | null) => `${path} does not parse (line ${line ?? "?"}).`,
    lastGoodValues:
      "Cogwork uses the last values that it read, and does not write to the file until it is repaired.",
    showRow: "Show the setting",
  },
};
