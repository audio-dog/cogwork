// PROTOTYPE — throwaway (#1739).
import type { SettingsFileRef, SettingSource, SettingsProblemKind } from "./settings-prototype-resolve";

export type SettingSummary = "project" | "projectFile" | "machineInherited" | "machineSet" | "default";

export interface SettingsWords {
  readonly name: string;
  readonly selector: {
    readonly sentence: string;
    readonly allProjects: string;
    readonly ariaLabel: string;
  };
  readonly machineName: string;
  readonly source: Readonly<Record<SettingSource, string>>;
  readonly summary: Readonly<Record<SettingSummary, string>>;
  readonly inherits: string;
  readonly markAriaLabel: (summary: string) => string;
  readonly overrides: {
    readonly count: (count: number) => string;
    readonly heading: string;
    readonly resetOne: string;
    readonly resetAll: string;
  };
  readonly reset: {
    readonly machine: string;
    readonly project: string;
    readonly ariaLabel: (title: string) => string;
  };
  readonly restoreDefaults: string;
  readonly readOnly: {
    readonly projectCannotOverride: string;
    readonly fileDoesNotParse: (path: string) => string;
  };
  readonly file: Readonly<Record<SettingsFileRef["kind"], string>>;
  readonly openFile: (path: string) => string;
  readonly openedFile: (path: string) => string;
  readonly problem: {
    readonly heading: string;
    readonly count: (count: number) => string;
    readonly kind: Readonly<Record<SettingsProblemKind, string>>;
    readonly parseError: (path: string, line: number | null) => string;
    readonly lastGoodValues: string;
    readonly showRow: string;
    readonly none: string;
  };
}

const plural = (count: number, one: string, other: string) => `${count} ${count === 1 ? one : other}`;

const sharedProblemWords: SettingsWords["problem"] = {
  heading: "Problems",
  count: (count) => plural(count, "problem", "problems"),
  kind: {
    parse: "The file does not parse",
    unknownKey: "Unknown key",
    cannotHold: "Key not permitted in this file",
    value: "Value not valid",
  },
  parseError: (path, line) => `${path} does not parse (line ${line ?? "?"}).`,
  lastGoodValues: "Cogwork uses the last values that it read, and does not write to the file until it is repaired.",
  showRow: "Show the setting",
  none: "No problems",
};

const sharedFileWords = {
  openFile: (path: string) => `Open ${path}`,
  openedFile: (path: string) => `Opened ${path}`,
};

export const settingsWords: Readonly<Record<"A" | "B" | "C", SettingsWords>> = {
  A: {
    name: "t3code words",
    selector: {
      sentence: "Applying settings for",
      allProjects: "All projects",
      ariaLabel: "Project scope",
    },
    machineName: "This machine",
    source: { project: "Project", projectFile: "Project file", machine: "Machine", default: "Default" },
    summary: {
      project: "Overridden for this project",
      projectFile: "Inherited from the Project file",
      machineInherited: "Inherited from machine",
      machineSet: "Set on the machine",
      default: "Built-in default",
    },
    inherits: "Inherits",
    markAriaLabel: (summary) => `${summary}. Show where this value comes from`,
    overrides: {
      count: (count) => plural(count, "project override", "project overrides"),
      heading: "Overridden by",
      resetOne: "Reset it",
      resetAll: "Reset all",
    },
    reset: {
      machine: "Reset to default",
      project: "Reset to inherited value",
      ariaLabel: (title) => `Reset ${title} to default`,
    },
    restoreDefaults: "Restore machine defaults",
    readOnly: {
      projectCannotOverride: "Saved on this machine. Select All projects to change it.",
      fileDoesNotParse: (path) => `${path} does not parse. Repair the file to change this setting.`,
    },
    file: { machine: "Settings file", projectFile: "Project file", project: "Project settings" },
    ...sharedFileWords,
    problem: sharedProblemWords,
  },
  B: {
    name: "This machine, this Project",
    selector: {
      sentence: "Settings for",
      allProjects: "This machine",
      ariaLabel: "Level of the settings",
    },
    machineName: "This machine",
    source: { project: "This Project", projectFile: "Project file", machine: "This machine", default: "Default" },
    summary: {
      project: "Set for this Project",
      projectFile: "From the Project file",
      machineInherited: "From this machine",
      machineSet: "Set for this machine",
      default: "Default",
    },
    inherits: "Not set",
    markAriaLabel: (summary) => `${summary}. Show the sources of this value`,
    overrides: {
      count: (count) => plural(count, "Project has its own value", "Projects have their own value"),
      heading: "Projects with their own value",
      resetOne: "Reset it",
      resetAll: "Reset all",
    },
    reset: {
      machine: "Reset to default",
      project: "Reset to inherited",
      ariaLabel: (title) => `Reset ${title}`,
    },
    restoreDefaults: "Reset this machine to defaults",
    readOnly: {
      projectCannotOverride: "A Project cannot change this setting. Select This machine to change it.",
      fileDoesNotParse: (path) => `${path} does not parse. Repair the file to change this setting.`,
    },
    file: {
      machine: "Settings file of this machine",
      projectFile: "Project file",
      project: "Settings file of this Project",
    },
    ...sharedFileWords,
    problem: sharedProblemWords,
  },
  C: {
    name: "Settings file, Project file",
    selector: {
      sentence: "Showing the settings of",
      allProjects: "Every Project",
      ariaLabel: "Project",
    },
    machineName: "Every Project",
    source: {
      project: "Your value for this Project",
      projectFile: "Project file",
      machine: "Your Settings file",
      default: "Default",
    },
    summary: {
      project: "You set this for this Project",
      projectFile: "The Project file sets this",
      machineInherited: "Your Settings file sets this",
      machineSet: "Your Settings file sets this",
      default: "No source sets this. The default applies.",
    },
    inherits: "—",
    markAriaLabel: (summary) => `${summary} Show the sources of this value`,
    overrides: {
      count: (count) => plural(count, "Project uses a different value", "Projects use a different value"),
      heading: "Projects that use a different value",
      resetOne: "Remove it",
      resetAll: "Remove all",
    },
    reset: {
      machine: "Remove from your Settings file",
      project: "Remove your value for this Project",
      ariaLabel: (title) => `Remove your value of ${title}`,
    },
    restoreDefaults: "Remove all values of this page",
    readOnly: {
      projectCannotOverride: "This setting has one value for every Project. Select Every Project to change it.",
      fileDoesNotParse: (path) => `${path} does not parse. Repair the file to change this setting.`,
    },
    file: { machine: "Settings file", projectFile: "Project file", project: "Settings file of the Project" },
    ...sharedFileWords,
    problem: sharedProblemWords,
  },
};

const summaryBySource: Readonly<Record<SettingSource, SettingSummary>> = {
  project: "project",
  projectFile: "projectFile",
  machine: "machineInherited",
  default: "default",
};

export const summaryOf = (source: SettingSource, projectId: string | null): SettingSummary =>
  source === "machine" && projectId === null ? "machineSet" : summaryBySource[source];
