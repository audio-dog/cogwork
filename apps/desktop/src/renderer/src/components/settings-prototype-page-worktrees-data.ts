// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const deleteNowTargetId = "storage-delete-now";
export const lastRunTargetId = "storage-cleanup-last-run";

export const worktreesSections: ReadonlyArray<SettingsSectionLayout> = [
  { id: "worktree-creation", title: "Creation" },
  { id: "worktree-branches", title: "Branches" },
  {
    id: "storage-worktrees",
    title: "Cleanup",
    customTargets: [
      {
        id: deleteNowTargetId,
        title: "Delete now",
        searchTerms: "storage cleanup run now results report removed kept failed",
      },
      {
        id: lastRunTargetId,
        title: "Last run",
        searchTerms: "storage cleanup results report removed kept failed",
      },
    ],
  },
];

export const cleanupRuleKeys = [
  "worktrees.cleanup.onThreadDelete",
  "worktrees.cleanup.onMerge",
  "worktrees.cleanup.afterDays",
  "worktrees.cleanup.settledAfterDays",
  "worktrees.cleanup.unchanged",
] as const;

const page = "worktrees" as const;
const days = { kind: "number", unit: "days", maximum: 3650 } as const;
const cleanupRule = {
  page,
  section: "storage-worktrees",
  projectCanOverride: true,
  projectFileCannotHold: true,
} as const;

export const worktreesDefinitions: ReadonlyArray<SettingDefinition> = [
  {
    page,
    key: "worktrees.location",
    section: "worktree-creation",
    title: "Worktree location",
    description:
      "Folder where new worktrees are created, on any drive, such as D:\\worktrees or ~/worktrees. Existing worktrees stay where they are. Leave empty to use the Cogwork Data folder.",
    control: { kind: "text", placeholder: "Default" },
    default: "",
    projectCanOverride: false,
    searchTerms: "worktree location folder directory path drive external disk",
  },
  {
    page,
    key: "worktrees.startFromRemote",
    section: "worktree-creation",
    title: "Start from remote",
    ariaLabel: "Start new worktrees from remote by default",
    description:
      "Uses the latest commit of the base branch’s tracked remote branch, even if its name differs. Otherwise uses the same-named branch on origin. Uses your local branch if that remote branch is missing.",
    control: { kind: "switch" },
    default: true,
    projectCanOverride: true,
    searchTerms: "new worktrees start remote origin latest fetched branch local",
  },
  {
    page,
    key: "worktrees.submodules",
    section: "worktree-creation",
    title: "Submodules",
    ariaLabel: "Worktree submodules",
    description: "How new worktrees populate git submodules.",
    control: {
      kind: "select",
      options: [
        { value: "recursive", label: "Recursive" },
        { value: "top-level", label: "Top level only" },
        { value: "none", label: "Skip" },
      ],
    },
    default: "recursive",
    projectCanOverride: true,
    searchTerms: "git submodule init recursive top-level none worktree project file",
  },
  {
    page,
    key: "worktrees.branchNaming",
    section: "worktree-branches",
    title: "Worktree branch naming",
    description: "Choose how new worktree branches are named from your first message.",
    statusByValue: {
      semantic:
        "The model chooses a prefix that describes the work, such as feat/add-search, fix/login-timeout, or refactor/auth.",
    },
    control: {
      kind: "select",
      options: [
        { value: "static", label: "Static prefix" },
        { value: "semantic", label: "Semantic prefix" },
        { value: "custom", label: "Custom instructions" },
      ],
    },
    default: "static",
    projectCanOverride: true,
    searchTerms: "static semantic prefix custom prompt instructions feat fix refactor chore",
  },
  {
    page,
    key: "worktrees.branchPrefix",
    section: "worktree-branches",
    title: "Branch prefix",
    description: "For example, cogwork or cogwork/ produces cogwork/add-search. Leave empty for no prefix.",
    control: { kind: "text", placeholder: "No prefix" },
    default: "cogwork",
    projectCanOverride: true,
    searchTargetId: "setting-worktrees.branchNaming",
  },
  {
    page,
    key: "worktrees.branchInstructions",
    section: "worktree-branches",
    title: "Branch naming instructions",
    description:
      "Appended to the naming prompt. The model returns the complete branch name; no prefix or suffix is added.",
    control: { kind: "text", placeholder: "Use julius/ followed by the issue ID and a short description." },
    default: "",
    projectCanOverride: true,
    searchTargetId: "setting-worktrees.branchNaming",
  },
  {
    ...cleanupRule,
    key: "worktrees.cleanup.onThreadDelete",
    title: "Delete worktrees with deleted threads",
    description:
      "Remove unused worktrees when active or archived threads are deleted. Worktrees with local changes are kept.",
    control: { kind: "switch" },
    default: false,
    searchTerms:
      "disk storage automatic delete deleted archived threads old inactive merged settled unchanged worktrees retention days cleanup",
  },
  {
    ...cleanupRule,
    key: "worktrees.cleanup.onMerge",
    title: "Delete merged or closed worktrees",
    description:
      "Remove worktrees whose pull request is closed, or is merged with its commits included in the default branch.",
    control: { kind: "switch" },
    default: true,
  },
  {
    ...cleanupRule,
    key: "worktrees.cleanup.afterDays",
    title: "Delete inactive worktrees",
    description:
      "Remove worktrees after their threads have been inactive for this many days. Branches and thread history are kept.",
    control: { ...days, minimum: 1, valueWhenTurnedOn: 30 },
    default: 30,
  },
  {
    ...cleanupRule,
    key: "worktrees.cleanup.settledAfterDays",
    title: "Delete settled worktrees",
    description:
      "Remove worktrees this many days after their thread settles. Set 0 days to remove them at the next cleanup. Branches and thread history are kept.",
    control: { ...days, minimum: 0, valueWhenTurnedOn: 7 },
    default: null,
  },
  {
    ...cleanupRule,
    key: "worktrees.cleanup.unchanged",
    title: "Delete unchanged worktrees",
    description: "Remove worktrees with no commits beyond the default branch.",
    control: { kind: "switch" },
    default: false,
  },
  {
    ...cleanupRule,
    key: "worktrees.cleanup.keepWhen",
    title: "Keep worktrees with local changes",
    description: "Keeps edits and untracked files. Deletes ignored files, including .env.",
    descriptionByValue: {
      "any-local-files": "Includes ignored files, except node_modules.",
      "tracked-changes": "Deletes untracked and ignored files, including .env.",
    },
    control: {
      kind: "select",
      options: [
        { value: "any-local-files", label: "Any local files" },
        { value: "uncommitted-changes", label: "Uncommitted changes" },
        { value: "tracked-changes", label: "Edited tracked files" },
      ],
    },
    default: "uncommitted-changes",
    searchTerms: "any local files uncommitted changes edited tracked files ignored env build output cleanup",
  },
];
