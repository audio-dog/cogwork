// PROTOTYPE — throwaway. The decided catalogs of the Workflow model: the Trigger catalog of WM-32,
// the Harnesses, and the Permission modes (wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files.

export type TriggerGroup = "Schedule" | "Issue" | "Pull request" | "Granola" | "Cogwork";

export const triggerGroups: ReadonlyArray<TriggerGroup> = [
  "Schedule",
  "Issue",
  "Pull request",
  "Granola",
  "Cogwork",
];

export type ParameterKind =
  | "duration"
  | "time-of-day"
  | "date-time"
  | "weekdays"
  | "text"
  | "workflow"
  | "choice";

export interface ParameterOption {
  readonly value: string;
  readonly label: string;
}

export interface TriggerParameter {
  readonly name: string;
  readonly label: string;
  readonly kind: ParameterKind;
  readonly required: boolean;
  /** The values of a `choice`. Empty for each other kind. */
  readonly options: ReadonlyArray<ParameterOption>;
}

export interface TriggerFilter {
  readonly key: string;
  readonly label: string;
}

export interface TriggerEntry {
  /** The value of `when` in the document. */
  readonly key: string;
  readonly group: TriggerGroup;
  readonly system: "GitHub" | "Linear" | null;
  readonly label: string;
  /** WM-31: a condition gives a checked end. An occurrence fires one time. */
  readonly kind: "condition" | "occurrence";
  readonly parameters: ReadonlyArray<TriggerParameter>;
  readonly filters: ReadonlyArray<TriggerFilter>;
  /** SP-08: only a GitHub Trigger says who can start a Run (`started-by`). */
  readonly startedBy: boolean;
  /** WM-34: the Trigger has a match on the result (`where`). */
  readonly match: boolean;
}

const parameter = (
  name: string,
  label: string,
  kind: ParameterKind,
  required = true,
  options: ReadonlyArray<ParameterOption> = [],
): TriggerParameter => ({ name, label, kind, required, options });

const issueFilters = (system: "github" | "linear"): ReadonlyArray<TriggerFilter> => [
  { key: `${system}.issue-not-blocked`, label: "Not blocked" },
  { key: `${system}.blockers-have-open-pull-requests`, label: "The blockers have open pull requests" },
  { key: `${system}.issue-has-no-open-pull-request`, label: "Has no open pull request" },
];

interface EntryOptions {
  readonly system?: "GitHub" | "Linear";
  readonly parameters?: ReadonlyArray<TriggerParameter>;
  readonly filters?: ReadonlyArray<TriggerFilter>;
  readonly match?: boolean;
}

const entry = (
  key: string,
  group: TriggerGroup,
  label: string,
  kind: "condition" | "occurrence",
  options: EntryOptions = {},
): TriggerEntry => ({
  key,
  group,
  system: options.system ?? null,
  label,
  kind,
  parameters: options.parameters ?? [],
  filters: options.filters ?? [],
  startedBy: options.system === "GitHub",
  match: options.match ?? false,
});

const issueEntries = (system: "GitHub" | "Linear"): ReadonlyArray<TriggerEntry> => {
  const prefix = system === "GitHub" ? "github" : "linear";
  const filters = issueFilters(prefix);
  return [
    entry(`${prefix}.issue-has-label`, "Issue", "An issue has a label", "condition", {
      system,
      parameters: [parameter("label", "Label", "text")],
      filters,
    }),
    entry(`${prefix}.new-issue`, "Issue", "A new issue", "occurrence", { system, filters }),
    entry(`${prefix}.new-comment-from-person`, "Issue", "A new comment from a person", "occurrence", {
      system,
      parameters: [parameter("label", "Only with the label", "text", false)],
    }),
  ];
};

const gitHub = { system: "GitHub" } as const;

/** WM-32. The keys and the parameters are those of the example documents and their check. */
export const triggerCatalog: ReadonlyArray<TriggerEntry> = [
  entry("schedule.every", "Schedule", "An interval", "occurrence", {
    parameters: [parameter("interval", "Each", "duration")],
  }),
  entry("schedule.daily", "Schedule", "A time of day", "occurrence", {
    parameters: [parameter("at", "At", "time-of-day"), parameter("weekdays", "On", "weekdays", false)],
  }),
  entry("schedule.once", "Schedule", "One time", "occurrence", {
    parameters: [parameter("at", "At", "date-time")],
  }),
  ...issueEntries("GitHub"),
  ...issueEntries("Linear"),
  entry("github.pull-request-checks-failed", "Pull request", "Checks failed", "condition", gitHub),
  entry(
    "github.pull-request-conflicts-with-base",
    "Pull request",
    "Conflicts with the base",
    "condition",
    gitHub,
  ),
  entry(
    "github.pull-request-behind-merged-pull-request",
    "Pull request",
    "Behind a merged pull request",
    "condition",
    gitHub,
  ),
  entry(
    "github.pull-request-stack-behind-base",
    "Pull request",
    "Behind the base, with a missing check or conflict in the stack",
    "condition",
    gitHub,
  ),
  entry("github.new-pull-request", "Pull request", "A new pull request", "occurrence", gitHub),
  entry("github.new-commit", "Pull request", "A new commit", "occurrence", gitHub),
  entry(
    "github.new-review-comment-from-person",
    "Pull request",
    "A new review comment from a person",
    "occurrence",
    gitHub,
  ),
  entry("github.new-finding-from-bot", "Pull request", "A new finding from a bot", "occurrence", {
    system: "GitHub",
    parameters: [parameter("bot", "Bot", "text")],
  }),
  entry("granola.note-generated", "Granola", "A note is generated", "occurrence"),
  entry("granola.note-edited", "Granola", "A note is edited", "occurrence"),
  entry("cogwork.run-ended", "Cogwork", "A Run of a Workflow ended", "occurrence", {
    parameters: [
      parameter("workflow", "Workflow", "workflow"),
      parameter("result", "Ended with", "choice", false, [
        { value: "value", label: "A value" },
        { value: "failure", label: "A failure" },
      ]),
    ],
    match: true,
  }),
];

export const triggerEntryOf = (when: string) => triggerCatalog.find((candidate) => candidate.key === when);

export const chainTrigger = "cogwork.run-ended";

export type HarnessKey = "claude" | "codex" | "cursor";

export interface HarnessModel {
  readonly key: string;
  readonly label: string;
}

export interface HarnessEntry {
  readonly key: HarnessKey;
  readonly label: string;
  readonly models: ReadonlyArray<HarnessModel>;
  readonly planMode: boolean;
}

export const harnesses: ReadonlyArray<HarnessEntry> = [
  {
    key: "claude",
    label: "Claude",
    models: [
      { key: "opus-5", label: "Opus 5" },
      { key: "sonnet-5.5", label: "Sonnet 5.5" },
      { key: "haiku-5", label: "Haiku 5" },
    ],
    planMode: true,
  },
  {
    key: "codex",
    label: "Codex",
    models: [
      { key: "gpt-5.6", label: "GPT-5.6" },
      { key: "gpt-5.6-mini", label: "GPT-5.6 mini" },
    ],
    planMode: true,
  },
  {
    key: "cursor",
    label: "Cursor",
    models: [{ key: "composer-2.5", label: "Composer 2.5" }],
    planMode: false,
  },
];

export const harnessOf = (key: HarnessKey) =>
  harnesses.find((candidate) => candidate.key === key) ?? harnesses[0];

export type PermissionModeKey = "supervised" | "auto-accept-edits" | "auto" | "full-access";

export interface PermissionModeEntry {
  readonly key: PermissionModeKey;
  readonly label: string;
}

export const permissionModes: ReadonlyArray<PermissionModeEntry> = [
  { key: "supervised", label: "Supervised" },
  { key: "auto-accept-edits", label: "Auto-accept edits" },
  { key: "auto", label: "Auto" },
  { key: "full-access", label: "Full access" },
];

export type WorkflowForm = "run" | "message";

/** WM-20. The order is the order in which a form control adds a key that the document does not have. */
export const fieldOrder: ReadonlyArray<string> = [
  "name",
  "projects",
  "triggers",
  "harness",
  "model",
  "model-options",
  "permission-mode",
  "plan-mode",
  "works-in",
  "requires",
  "time-limit",
  "runs-per-item",
  "result",
  "sends-to",
  "new-session",
];

export const messageFields: ReadonlyArray<string> = ["name", "triggers", "sends-to", "new-session"];

export const runFields: ReadonlyArray<string> = fieldOrder.filter(
  (field) => field !== "sends-to" && field !== "new-session",
);
