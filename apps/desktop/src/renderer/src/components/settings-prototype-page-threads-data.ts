// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition, SettingOption } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const snoozeOptionsTargetId = "snooze-options";
export const autoSettleDaysTargetId = "days-before-auto-settle";

export const threadsSections: ReadonlyArray<SettingsSectionLayout> = [
  { id: "new-projects", title: "New projects" },
  { id: "new-threads", title: "New threads" },
  {
    id: "snooze",
    title: "Snooze",
    customTargets: [
      {
        id: snoozeOptionsTargetId,
        title: "Snooze options",
        searchTerms: "snooze presets menu remind later tomorrow monday hours",
      },
    ],
  },
  { id: "usage-limits", title: "Usage limits" },
  { id: "restarts", title: "Restarts" },
  {
    id: "auto-settle",
    title: "Auto-settle",
    customTargets: [
      {
        id: autoSettleDaysTargetId,
        title: "Days of inactivity before auto-settle",
        searchTerms: "auto settle days inactive threads sidebar",
      },
    ],
  },
  { id: "text-generation", title: "Text generation" },
];

const page = "threads" as const;
const modelRowId = "setting-threads.defaultModel";
const fallbackRowId = "setting-threads.fallbackModel";
const textGenerationRowId = "setting-threads.textGenerationModel";
const pickerTrigger = "w-full sm:w-52";

const modelOptions: ReadonlyArray<SettingOption> = [
  { value: "claude:opus", label: "Claude · Opus" },
  { value: "claude:sonnet", label: "Claude · Sonnet" },
  { value: "claude:haiku", label: "Claude · Haiku" },
  { value: "codex:gpt-6", label: "Codex · gpt-6" },
  { value: "codex:gpt-6-luna", label: "Codex · gpt-6-luna" },
  { value: "opencode:big-pickle", label: "OpenCode · big-pickle" },
];

const harnessTurnedOff = { "opencode:big-pickle": "OpenCode is turned off." };

const effortControl = {
  kind: "select",
  triggerClassName: "w-full sm:w-28",
  options: [
    { value: "low", label: "Low" },
    { value: "medium", label: "Medium" },
    { value: "high", label: "High" },
  ],
} as const;

export const permissionModes: ReadonlyArray<SettingOption & { readonly description: string }> = [
  { value: "approval-required", label: "Supervised", description: "Ask before commands and file changes." },
  {
    value: "auto-accept-edits",
    label: "Auto-accept edits",
    description: "Auto-approve edits, ask before other actions.",
  },
  {
    value: "auto",
    label: "Auto",
    description: "Supported providers approve routine actions; others still ask.",
  },
  { value: "full-access", label: "Full access", description: "Allow commands and edits without prompts." },
];

export const machineDescriptions: Readonly<Record<string, (value: string) => string>> = {
  "threads.defaultModel": (value) =>
    value === "automatic"
      ? "Default model for new threads, selected automatically. Projects can override it."
      : "Default model for new threads. Projects can override it.",
  "threads.permissions": () => "Default permissions for new threads. Projects can override them.",
  "threads.workspace": () => "Where new threads start. Projects and their Project file can override it.",
};

export const threadsDefinitions: ReadonlyArray<SettingDefinition> = [
  {
    page,
    key: "threads.addProjectBaseDirectory",
    section: "new-projects",
    title: "Add project starts in",
    ariaLabel: "Add project base directory",
    description: 'Leave empty to use "~/" when the Add Project browser opens.',
    control: { kind: "text", placeholder: "~/" },
    default: "",
    projectCanOverride: false,
    searchTerms: "add project base directory folder browser start",
  },
  {
    page,
    key: "threads.ghqCloneLayout",
    section: "new-projects",
    title: "Clone into host folders",
    description: "Clones go to github.com/owner/repo under the folder above, like ghq.",
    control: { kind: "switch" },
    default: false,
    projectCanOverride: false,
    searchTerms: "ghq clone layout host owner repo folders",
  },
  {
    page,
    key: "threads.defaultModel",
    section: "new-threads",
    title: "Model",
    ariaLabel: "Default model",
    description: "Model for new threads in this project.",
    statusByValue: harnessTurnedOff,
    control: {
      kind: "select",
      triggerClassName: pickerTrigger,
      options: [{ value: "automatic", label: "Automatic" }, ...modelOptions],
    },
    default: "automatic",
    projectCanOverride: true,
    searchTerms: "default model new threads harness effort automatic",
  },
  {
    page,
    key: "threads.defaultModelEffort",
    section: "new-threads",
    title: "Model effort",
    description: "Effort of the default model for new threads.",
    control: effortControl,
    default: "medium",
    projectCanOverride: true,
    searchTargetId: modelRowId,
  },
  {
    page,
    key: "threads.permissions",
    section: "new-threads",
    title: "Permissions",
    ariaLabel: "Default permissions",
    description: "Permissions for new threads in this project.",
    control: { kind: "select", options: permissionModes.map(({ value, label }) => ({ value, label })) },
    default: "full-access",
    projectCanOverride: true,
    projectFileCannotHold: true,
    searchTerms: "permissions runtime mode supervised auto-accept edits full access approval",
  },
  {
    page,
    key: "threads.workspace",
    section: "new-threads",
    title: "Workspace",
    ariaLabel: "Default workspace",
    description: "Where new threads in this project start.",
    control: {
      kind: "select",
      options: [
        { value: "local", label: "Current checkout" },
        { value: "worktree", label: "New worktree" },
      ],
    },
    default: "local",
    projectCanOverride: true,
    searchTerms: "new threads workspace current checkout new worktree project file",
  },
  {
    page,
    key: "threads.fallbackModel",
    section: "usage-limits",
    title: "Fallback model",
    description: "Used for new threads when the default model's provider is out of usage.",
    statusByValue: harnessTurnedOff,
    control: {
      kind: "select",
      triggerClassName: pickerTrigger,
      options: [{ value: "none", label: "None" }, ...modelOptions],
    },
    default: "none",
    projectCanOverride: false,
    searchTerms: "fallback model usage limit out of usage harness account",
  },
  {
    page,
    key: "threads.fallbackModelEffort",
    section: "usage-limits",
    title: "Fallback model effort",
    description: "Effort of the fallback model.",
    control: effortControl,
    default: "medium",
    projectCanOverride: false,
    searchTargetId: fallbackRowId,
  },
  {
    page,
    key: "threads.runsUseFallbackModel",
    section: "usage-limits",
    title: "Runs use the fallback model",
    description: "Start a Run on the fallback model when the model of the Run is out of usage.",
    control: { kind: "switch" },
    default: false,
    projectCanOverride: true,
    searchTerms: "runs fallback model usage limit automation work item",
  },
  {
    page,
    key: "threads.autoResumeLimited",
    section: "usage-limits",
    title: "Resume after usage limits",
    description:
      "Automatically resume threads when their usage limits reset. You can cancel auto-resume in each thread.",
    control: { kind: "switch" },
    default: false,
    projectCanOverride: false,
    searchTerms: "auto resume usage limits reset continue",
  },
  {
    page,
    key: "threads.snoozeLimited",
    section: "usage-limits",
    title: "Snooze until limits reset",
    description:
      "Snooze threads until their usage limits reset. Enable auto-resume to continue the agent after the reset.",
    control: { kind: "switch" },
    default: false,
    projectCanOverride: false,
    searchTerms: "snooze usage limits reset",
  },
  {
    page,
    key: "threads.continueAfterRestart",
    section: "restarts",
    title: "Continue threads after restarts",
    description: "Automatically resume interrupted threads after an update, crash, or machine restart.",
    control: { kind: "switch" },
    default: true,
    projectCanOverride: true,
    searchTerms: "continue resume interrupted threads update crash restart",
  },
  {
    page,
    key: "threads.autoSettleOnMerge",
    section: "auto-settle",
    title: "Auto-settle merged threads",
    description:
      "Settle a thread when its pull request merges. Closed pull requests still settle automatically.",
    control: { kind: "switch" },
    default: true,
    projectCanOverride: true,
    searchTerms: "auto settle merge pull request closed",
  },
  {
    page,
    key: "threads.autoSettleAfterDays",
    section: "auto-settle",
    title: "Auto-settle inactive threads",
    description: "Sidebar threads with no activity for this long settle automatically.",
    control: { kind: "number", unit: "days", minimum: 1, maximum: 90, valueWhenTurnedOn: 7 },
    default: 7,
    projectCanOverride: true,
    searchTerms: "auto settle inactive threads sidebar days",
  },
  {
    page,
    key: "threads.autoSettleKeepPullRequests",
    section: "auto-settle",
    title: "Keep threads with a PR",
    description: "Inactivity does not settle threads with a pull request. Merge and close still do.",
    control: { kind: "switch" },
    default: false,
    projectCanOverride: true,
    searchTargetId: "setting-threads.autoSettleAfterDays",
  },
  {
    page,
    key: "threads.textGenerationModel",
    section: "text-generation",
    title: "Text generation model",
    description: "For thread titles and other generated text. Source control has its own setting.",
    statusByValue: harnessTurnedOff,
    control: { kind: "select", triggerClassName: pickerTrigger, options: modelOptions },
    default: "codex:gpt-6-luna",
    projectCanOverride: true,
    searchTerms: "text generation model thread titles generated text",
  },
  {
    page,
    key: "threads.textGenerationEffort",
    section: "text-generation",
    title: "Text generation model effort",
    description: "Effort of the text generation model.",
    control: effortControl,
    default: "low",
    projectCanOverride: true,
    searchTargetId: textGenerationRowId,
  },
  {
    page,
    key: "threads.titleInstructions",
    section: "text-generation",
    title: "Thread title instructions",
    description: "Appended to the prompt for new and regenerated thread titles.",
    control: { kind: "text", placeholder: "Keep titles to a few words. Lead with the main subject." },
    default: "",
    projectCanOverride: true,
    searchTerms: "thread title instructions prompt naming",
  },
  {
    page,
    key: "threads.responseStreaming",
    section: "text-generation",
    title: "Response streaming",
    description: "Each paragraph or code block appears as soon as it is complete.",
    descriptionByValue: { turn: "Text appears once the agent finishes its turn." },
    control: {
      kind: "select",
      triggerClassName: "w-full sm:w-56",
      options: [
        { value: "turn", label: "Wait for the full response" },
        { value: "paragraph", label: "Show finished paragraphs" },
      ],
    },
    default: "paragraph",
    projectCanOverride: true,
    searchTerms: "response streaming paragraphs full response turn",
  },
];
