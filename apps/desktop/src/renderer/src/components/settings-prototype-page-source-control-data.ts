// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const versionControlSectionId = "source-control";
export const githubHostTargetId = "source-control-host-github";
export const issueTrackersSectionId = "issue-trackers";

export const sourceControlSections: ReadonlyArray<SettingsSectionLayout> = [
  { id: "source-control-repositories", title: "Repositories" },
  {
    id: versionControlSectionId,
    title: "Version Control",
    customTargets: [
      {
        id: versionControlSectionId,
        title: "Source control",
        searchTerms: "version control git github hosting integrations credentials scan",
      },
    ],
  },
  {
    id: "source-control-providers",
    title: "Source control providers",
    customTargets: [
      {
        id: githubHostTargetId,
        title: "GitHub",
        searchTerms: "github gh token host account login pull requests credentials",
      },
    ],
  },
  {
    id: issueTrackersSectionId,
    title: "Issue trackers",
    customTargets: [
      {
        id: issueTrackersSectionId,
        title: "Issue trackers",
        searchTerms: "linear issues tracker team api key connect bind project",
      },
    ],
  },
  { id: "source-control-text-generation", title: "Commits & pull requests" },
];

const page = "source-control" as const;
const writing = { page, section: "source-control-text-generation", projectCanOverride: true } as const;

export const writerModelOff = "off";
export const writerModelWhenTurnedOn = "claude-haiku-4-5";
export const writingInstructionsPlaceholder =
  "Keep commit subjects under 60 characters. Keep pull request descriptions short and plain.";

export const sourceControlDefinitions: ReadonlyArray<SettingDefinition> = [
  {
    page,
    key: "sourceControl.autoPull",
    section: "source-control-repositories",
    title: "Automatically pull",
    ariaLabel: "Default automatic pull",
    description: "Keeps the default branch current when the checkout has no local changes or commits.",
    control: { kind: "switch" },
    default: false,
    projectCanOverride: true,
    searchTerms: "automatic pull default branch current fetch update checkout",
  },
  {
    page,
    key: "sourceControl.gitFetchIntervalSeconds",
    section: "source-control-repositories",
    title: "Git fetch interval",
    description: "Refresh remote branch status in the background.",
    control: { kind: "number", unit: "seconds", minimum: 5, maximum: 3600, valueWhenTurnedOn: 30 },
    default: 30,
    projectCanOverride: false,
    searchTerms: "automatic remote branch refresh background credentials security keys seconds off",
  },
  {
    ...writing,
    key: "sourceControl.writingStyle",
    title: "Commit and pull request writing",
    description: "Commit messages and pull request titles and descriptions match each project's history.",
    descriptionByValue: {
      conventional: "Conventional Commit prefixes, with short pull request titles and descriptions.",
      custom: "Your instructions shape commit messages and pull request titles and descriptions.",
    },
    control: {
      kind: "select",
      triggerClassName: "w-full sm:w-56",
      options: [
        { value: "repository", label: "Repository conventions" },
        { value: "conventional", label: "Conventional Commits" },
        { value: "custom", label: "Custom instructions" },
      ],
    },
    default: "repository",
    searchTerms:
      "repository conventions conventional commits custom instructions commit messages change pr pull request merge request titles descriptions body style prompt write my own",
  },
  {
    ...writing,
    key: "sourceControl.writingInstructions",
    title: "Custom commit and pull request instructions",
    description: "",
    control: { kind: "text", placeholder: writingInstructionsPlaceholder },
    default: "",
    searchTargetId: "setting-sourceControl.writingStyle",
  },
  {
    ...writing,
    key: "sourceControl.followPullRequestTemplates",
    title: "Follow pull request templates",
    description: "Use the repository's pull request template when it has one.",
    control: { kind: "switch" },
    default: true,
    searchTerms: "repository pr pull request merge request change request description structure",
  },
  {
    ...writing,
    key: "sourceControl.writerModel",
    title: "Source control writer model",
    ariaLabel: "Use a separate source control writer model",
    description:
      "Model for commit messages, pull request text, and branch names. When disabled, use the text generation model.",
    control: {
      kind: "select",
      options: [
        { value: writerModelOff, label: "Off" },
        { value: writerModelWhenTurnedOn, label: "Claude Haiku 4.5" },
        { value: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
        { value: "gpt-5.1-codex-mini", label: "GPT-5.1 Codex mini" },
      ],
    },
    default: writerModelOff,
    searchTerms: "override generated commit change request pr titles descriptions branch",
  },
];
