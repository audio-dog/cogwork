// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const projectFileName = ".cogwork/settings.jsonc";

export const projectsTargets = {
  importProjects: "projects-import",
  name: "project-name",
  icon: "project-icon",
  pin: "project-pin",
  archive: "project-archive",
  actions: "project-actions-list",
  createCommand: "project-worktree-layout-create",
  removeCommand: "project-worktree-layout-remove",
  removeProject: "project-remove",
} as const;

export const projectsSections: ReadonlyArray<SettingsSectionLayout> = [
  {
    id: "project-overview",
    title: "Project",
    customTargets: [
      {
        id: projectsTargets.importProjects,
        title: "Import projects and their threads",
        searchTerms: "import projects threads welcome",
      },
      { id: projectsTargets.name, title: "Name", searchTerms: "project name rename title" },
      {
        id: projectsTargets.icon,
        title: "Project icon",
        searchTerms: "project icon favicon emoji monogram image file",
      },
      { id: projectsTargets.pin, title: "Pin", searchTerms: "pin project picker first" },
      { id: projectsTargets.archive, title: "Archive", searchTerms: "archive unarchive hide project" },
    ],
  },
  { id: "project-new-threads", title: "New threads" },
  {
    id: "project-actions",
    title: "Actions",
    customTargets: [
      {
        id: projectsTargets.actions,
        title: "Actions",
        searchTerms: "project actions scripts commands shortcuts import project file setup settle",
      },
    ],
  },
  { id: "project-repositories", title: "Repositories" },
  {
    id: "project-worktree-layout",
    title: "Worktree layout",
    customTargets: [
      {
        id: projectsTargets.createCommand,
        title: "Create command",
        searchTerms: "worktree layout create command approve project file",
      },
      {
        id: projectsTargets.removeCommand,
        title: "Remove command",
        searchTerms: "worktree layout remove command approve project file",
      },
    ],
  },
  {
    id: "project-files",
    title: "Files",
    customTargets: [
      {
        id: "settings-file-projectFile",
        title: "Project file",
        searchTerms: "settings.jsonc json open edit file",
      },
      {
        id: "settings-file-project",
        title: "Project settings",
        searchTerms: "settings.jsonc json open edit file",
      },
    ],
  },
  {
    id: "project-danger",
    title: "Danger",
    customTargets: [
      {
        id: projectsTargets.removeProject,
        title: "Remove project",
        searchTerms: "delete remove project threads",
      },
    ],
  },
];

export type RepositoryState = "git" | "plain" | "missing";

export interface PrototypeRepository {
  readonly path: string;
  readonly name: string;
  readonly state: RepositoryState;
  readonly discovered: boolean;
}

export const repositoriesMaximum = 128;

export const repositoriesByProject = new Map<string, ReadonlyArray<PrototypeRepository>>([
  [
    "prj_cogwork",
    [
      { path: ".repos/t3code", name: "t3code", state: "git", discovered: true },
      { path: "vendor/sdk", name: "sdk", state: "git", discovered: true },
      { path: "~/sites/design-tokens", name: "design-tokens", state: "git", discovered: false },
      { path: "~/Documents/cogwork-notes", name: "cogwork-notes", state: "plain", discovered: false },
    ],
  ],
  ["prj_docs", []],
  [
    "prj_billing",
    [
      { path: "services/invoices", name: "invoices", state: "git", discovered: true },
      { path: "~/work/legacy-invoices", name: "legacy-invoices", state: "missing", discovered: false },
    ],
  ],
]);

export const suggestedRepositoriesByProject = new Map<string, ReadonlyArray<PrototypeRepository>>([
  ["prj_cogwork", [{ path: "~/sites/cogwork-site", name: "cogwork-site", state: "git", discovered: false }]],
  ["prj_billing", [{ path: "~/work/billing-web", name: "billing-web", state: "git", discovered: false }]],
]);

export const browseFolders: ReadonlyArray<string> = [
  "~/sites/cogwork",
  "~/sites/cogwork-site",
  "~/sites/design-tokens",
  "~/sites/docs-site",
  "~/sites/playground",
  "~/work/billing-api",
  "~/work/billing-web",
  "~/work/legacy-invoices",
  "~/work/shared-protos",
];

export const repositoryIgnoredKey = (path: string) => `repository.${path}.ignored`;

const repositoryPaths = [
  ...new Set(
    [...repositoriesByProject.values(), ...suggestedRepositoriesByProject.values()]
      .flat()
      .map((repository) => repository.path),
  ),
];

export const projectsDefinitions: ReadonlyArray<SettingDefinition> = repositoryPaths.map((path) => ({
  key: repositoryIgnoredKey(path),
  page: "projects",
  section: "project-repositories",
  title: `Ignore ${path}`,
  description: "Cogwork does not use this Repository in the project.",
  control: { kind: "switch" },
  default: false,
  projectCanOverride: true,
  searchTerms: "repository ignore ignored folder project file",
  searchTargetId: "project-repositories",
}));
