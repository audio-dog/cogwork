// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const diffsSections: ReadonlyArray<SettingsSectionLayout> = [
  { id: "diffs", title: "Diffs" },
  { id: "pull-requests", title: "Pull requests" },
];

const machineOnly = { projectCanOverride: false, page: "diffs" } as const;
const selectWidth = "w-full sm:w-40";

export const diffsDefinitions: ReadonlyArray<SettingDefinition> = [
  {
    ...machineOnly,
    key: "diffs.layout",
    section: "diffs",
    title: "Diff layout",
    description: "Show diffs stacked or side by side. The toggle in the diff toolbar changes this too.",
    control: {
      kind: "select",
      triggerClassName: selectWidth,
      options: [
        { value: "stacked", label: "Stacked" },
        { value: "split", label: "Split" },
      ],
    },
    default: "stacked",
    searchTerms: "stacked split side by side unified inline view",
  },
  {
    ...machineOnly,
    key: "diffs.ignoreWhitespace",
    section: "diffs",
    title: "Hide whitespace changes",
    ariaLabel: "Hide whitespace changes by default",
    description: "Set whether the diff panel ignores whitespace-only edits by default.",
    control: { kind: "switch" },
    default: true,
    searchTerms: "diff ignore spaces edits default",
  },
  {
    ...machineOnly,
    key: "diffs.fileState",
    section: "diffs",
    title: "Default diff file state",
    description: "Start with files expanded or collapsed when opening diffs.",
    control: {
      kind: "select",
      triggerClassName: selectWidth,
      options: [
        { value: "expanded", label: "Expanded" },
        { value: "collapsed", label: "Collapsed" },
      ],
    },
    default: "collapsed",
    searchTerms: "collapsed expanded collapse expand files",
  },
  {
    ...machineOnly,
    key: "diffs.colorScheme",
    section: "diffs",
    title: "Diff colors",
    description: "Choose colors for additions and deletions, including change counts.",
    control: {
      kind: "select",
      options: [
        { value: "red-green", label: "Red & green" },
        { value: "blue-orange", label: "Blue & orange" },
      ],
    },
    default: "red-green",
    searchTerms: "red green blue orange additions deletions changes counts palette colorblind",
  },
  {
    ...machineOnly,
    key: "panels.proactive",
    section: "pull-requests",
    title: "Open subagents, pull requests, and changes panels proactively",
    description:
      "Open active subagents and linked pull requests first. Otherwise, open Changes for edits to at least 3 files or 50 lines.",
    control: { kind: "switch" },
    default: false,
    searchTerms:
      "proactive automatically open subagents agents diff pull request pr right panel agent completion",
  },
];
