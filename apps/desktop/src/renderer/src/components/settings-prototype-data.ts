// PROTOTYPE — throwaway (#1739).
import {
  readSettingsFile,
  replaceSettingsFile,
  type SettingsFile,
  type SettingsFileRef,
  type SettingsFiles,
} from "./settings-prototype-resolve";

export interface PrototypeProject {
  readonly id: string;
  readonly name: string;
  readonly folder: string;
}

export const prototypeProjects: ReadonlyArray<PrototypeProject> = [
  { id: "prj_cogwork", name: "cogwork", folder: "~/sites/cogwork" },
  { id: "prj_docs", name: "docs-site", folder: "~/sites/docs-site" },
  { id: "prj_billing", name: "billing-api", folder: "~/work/billing-api" },
];

const projectWithFile = "prj_cogwork";
const projectWithProblem = "prj_billing";

export const settingsFilePaths: Record<SettingsFileRef["kind"], (projectId: string) => string> = {
  machine: () => "settings.jsonc",
  projectFile: () => ".cogwork/settings.jsonc",
  project: (projectId) => `projects/${projectId}/settings.jsonc`,
};

export const settingsFilePath = (ref: SettingsFileRef) =>
  settingsFilePaths[ref.kind](ref.kind === "machine" ? "" : ref.projectId);

const badProjectFileEntries = {
  "worktrees.submodules": "all",
  "worktrees.branchNamingMode": "semantic",
  "worktrees.cleanup.onMerge": true,
  "confirmations.threadDelete": false,
};

const badMachineEntries = {
  "display.timestampFormat": "military",
  "sidebar.projectSort": "manual",
  "worktrees.cleanup.afterDays": "30",
};

export const initialSettingsFiles: SettingsFiles = {
  machine: {
    parseError: null,
    entries: {
      "notifications.threads": "notifications",
      "worktrees.submodules": "recursive",
      "worktrees.branchPrefix": "ts",
      "worktrees.cleanup.onMerge": false,
    },
  },
  projectFiles: {
    [projectWithFile]: {
      parseError: null,
      entries: {
        "worktrees.startFromRemote": false,
        "worktrees.submodules": "none",
        "worktrees.branchNaming": "semantic",
      },
    },
    prj_docs: null,
    [projectWithProblem]: {
      parseError: null,
      entries: { "worktrees.branchNaming": "custom", ...badProjectFileEntries },
    },
  },
  projectValues: {
    [projectWithFile]: { parseError: null, entries: { "worktrees.submodules": "top-level" } },
    prj_docs: {
      parseError: null,
      entries: { "worktrees.cleanup.afterDays": 14, "harnesses.accounts.cursor.enabled": false },
    },
    [projectWithProblem]: { parseError: null, entries: {} },
  },
};

const withoutKeys = (file: SettingsFile, keys: ReadonlyArray<string>): SettingsFile => ({
  ...file,
  entries: Object.fromEntries(Object.entries(file.entries).filter(([key]) => !keys.includes(key))),
});

export interface FixtureProblem {
  readonly id: string;
  readonly label: string;
  readonly isOn: (files: SettingsFiles) => boolean;
  readonly toggle: (files: SettingsFiles) => SettingsFiles;
}

function parseErrorProblem(
  id: string,
  label: string,
  ref: SettingsFileRef,
  parseError: SettingsFile["parseError"],
): FixtureProblem {
  const isOn = (files: SettingsFiles) => readSettingsFile(files, ref)?.parseError != null;
  return {
    id,
    label,
    isOn,
    toggle: (files) => {
      const file = readSettingsFile(files, ref);
      if (file === null) return files;
      return replaceSettingsFile(files, ref, { ...file, parseError: isOn(files) ? null : parseError });
    },
  };
}

function badEntriesProblem(
  id: string,
  label: string,
  ref: SettingsFileRef,
  entries: Readonly<Record<string, unknown>>,
): FixtureProblem {
  const keys = Object.keys(entries);
  const isOn = (files: SettingsFiles) =>
    keys.every((key) => readSettingsFile(files, ref)?.entries[key] === entries[key]);
  return {
    id,
    label,
    isOn,
    toggle: (files) => {
      const file = readSettingsFile(files, ref);
      if (file === null) return files;
      const cleared = withoutKeys(file, keys);
      const next = isOn(files) ? cleared : { ...cleared, entries: { ...cleared.entries, ...entries } };
      return replaceSettingsFile(files, ref, next);
    },
  };
}

const problemProjectFile: SettingsFileRef = { kind: "projectFile", projectId: projectWithProblem };

export const fixtureProblems: ReadonlyArray<FixtureProblem> = [
  parseErrorProblem(
    "machine-parse",
    "settings.jsonc does not parse",
    { kind: "machine" },
    { line: 14, message: "Comma expected" },
  ),
  badEntriesProblem(
    "machine-entries",
    "settings.jsonc has bad values and an unknown key",
    { kind: "machine" },
    badMachineEntries,
  ),
  parseErrorProblem("project-file-parse", "Project file of billing-api does not parse", problemProjectFile, {
    line: 6,
    message: "Property name expected",
  }),
  badEntriesProblem(
    "project-file-entries",
    "Project file of billing-api has bad values and an unknown key",
    problemProjectFile,
    badProjectFileEntries,
  ),
];
