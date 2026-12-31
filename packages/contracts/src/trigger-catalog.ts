import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./base-schemas";

const TriggerParameter = Schema.Struct({
  name: TrimmedNonEmptyString,
  label: TrimmedNonEmptyString,
  kind: Schema.Literals([
    "duration",
    "time-of-day",
    "date-time",
    "weekdays",
    "text",
    "workflow",
    "choice",
    "channel",
  ]),
  required: Schema.Boolean,
  options: Schema.Array(Schema.Struct({ value: TrimmedNonEmptyString, label: TrimmedNonEmptyString })),
});
type TriggerParameter = typeof TriggerParameter.Type;

export const TriggerCatalogEntry = Schema.Struct({
  key: TrimmedNonEmptyString,
  group: Schema.Literals(["Schedule", "Issue", "Pull request", "Slack", "Granola", "Cogwork"]),
  system: Schema.NullOr(Schema.Literals(["GitHub", "Linear"])),
  label: TrimmedNonEmptyString,
  kind: Schema.Literals(["condition", "occurrence"]),
  parameters: Schema.Array(TriggerParameter),
  filters: Schema.Array(Schema.Struct({ key: TrimmedNonEmptyString, label: TrimmedNonEmptyString })),
  startedBy: Schema.Boolean,
  match: Schema.Boolean,
});
export type TriggerCatalogEntry = typeof TriggerCatalogEntry.Type;

const parameter = (
  fields: Pick<TriggerParameter, "name" | "label" | "kind"> & Partial<TriggerParameter>,
): TriggerParameter => ({ required: true, options: [], ...fields });

const entry = (
  fields: Pick<TriggerCatalogEntry, "key" | "group" | "label" | "kind"> &
    Partial<Pick<TriggerCatalogEntry, "system" | "parameters" | "filters" | "match">>,
): TriggerCatalogEntry => ({
  system: null,
  parameters: [],
  filters: [],
  startedBy: fields.system === "GitHub",
  match: false,
  ...fields,
});

const issueEntries = (system: "GitHub" | "Linear") => {
  const prefix = system.toLowerCase();
  const filters = [
    { key: `${prefix}.issue-not-blocked`, label: "Not blocked" },
    { key: `${prefix}.blockers-have-open-pull-requests`, label: "The blockers have open pull requests" },
    { key: `${prefix}.issue-has-no-open-pull-request`, label: "Has no open pull request" },
  ];
  return [
    entry({
      key: `${prefix}.issue-has-label`,
      group: "Issue",
      system,
      label: "An issue has a label",
      kind: "condition",
      parameters: [parameter({ name: "label", label: "Label", kind: "text" })],
      filters,
    }),
    entry({
      key: `${prefix}.new-issue`,
      group: "Issue",
      system,
      label: "A new issue",
      kind: "occurrence",
      filters,
    }),
    entry({
      key: `${prefix}.new-comment-from-person`,
      group: "Issue",
      system,
      label: "A new comment from a person",
      kind: "occurrence",
      parameters: [parameter({ name: "label", label: "Only with the label", kind: "text", required: false })],
    }),
  ];
};

const catchUpAtMost = parameter({
  name: "catch-up-at-most",
  label: "Catch up at most",
  kind: "duration",
  required: false,
});

export const triggerCatalog: ReadonlyArray<TriggerCatalogEntry> = [
  entry({
    key: "schedule.every",
    group: "Schedule",
    label: "An interval",
    kind: "occurrence",
    parameters: [parameter({ name: "interval", label: "Each", kind: "duration" })],
  }),
  entry({
    key: "schedule.daily",
    group: "Schedule",
    label: "A time of day",
    kind: "occurrence",
    parameters: [
      parameter({ name: "at", label: "At", kind: "time-of-day" }),
      parameter({ name: "weekdays", label: "On", kind: "weekdays", required: false }),
    ],
  }),
  entry({
    key: "schedule.once",
    group: "Schedule",
    label: "One time",
    kind: "occurrence",
    parameters: [parameter({ name: "at", label: "At", kind: "date-time" })],
  }),
  ...issueEntries("GitHub"),
  ...issueEntries("Linear"),
  entry({
    key: "github.pull-request-checks-failed",
    group: "Pull request",
    system: "GitHub",
    label: "Checks failed",
    kind: "condition",
  }),
  entry({
    key: "github.pull-request-conflicts-with-base",
    group: "Pull request",
    system: "GitHub",
    label: "Conflicts with the base",
    kind: "condition",
  }),
  entry({
    key: "github.pull-request-behind-merged-pull-request",
    group: "Pull request",
    system: "GitHub",
    label: "Behind a merged pull request",
    kind: "condition",
  }),
  entry({
    key: "github.pull-request-stack-behind-base",
    group: "Pull request",
    system: "GitHub",
    label: "Behind the base, with a missing check or conflict in the stack",
    kind: "condition",
  }),
  entry({
    key: "github.new-pull-request",
    group: "Pull request",
    system: "GitHub",
    label: "A new pull request",
    kind: "occurrence",
  }),
  entry({
    key: "github.new-commit",
    group: "Pull request",
    system: "GitHub",
    label: "A new commit",
    kind: "occurrence",
  }),
  entry({
    key: "github.new-review-comment-from-person",
    group: "Pull request",
    system: "GitHub",
    label: "A new review comment from a person",
    kind: "occurrence",
  }),
  entry({
    key: "github.new-finding-from-bot",
    group: "Pull request",
    system: "GitHub",
    label: "A new finding from a bot",
    kind: "occurrence",
    parameters: [parameter({ name: "bot", label: "Bot", kind: "text" })],
  }),
  entry({
    key: "slack.i-am-mentioned",
    group: "Slack",
    label: "I am mentioned",
    kind: "occurrence",
    parameters: [
      parameter({ name: "channel", label: "Channel", kind: "channel", required: false }),
      catchUpAtMost,
    ],
  }),
  entry({
    key: "slack.message-in-channel",
    group: "Slack",
    label: "Message in a channel",
    kind: "occurrence",
    parameters: [
      parameter({ name: "channel", label: "Channel", kind: "channel" }),
      parameter({
        name: "author",
        label: "Author",
        kind: "choice",
        required: false,
        options: [
          { value: "anyone", label: "Anyone" },
          { value: "me", label: "Me" },
        ],
      }),
      parameter({ name: "quiet-for", label: "Quiet for", kind: "duration", required: false }),
      parameter({ name: "at-most-every", label: "At most every", kind: "duration", required: false }),
      catchUpAtMost,
    ],
  }),
  entry({
    key: "slack.reaction-added",
    group: "Slack",
    label: "Reaction added",
    kind: "occurrence",
    parameters: [parameter({ name: "emoji", label: "Emoji", kind: "text" }), catchUpAtMost],
  }),
  entry({
    key: "granola.note-generated",
    group: "Granola",
    label: "A note is generated",
    kind: "occurrence",
  }),
  entry({ key: "granola.note-edited", group: "Granola", label: "A note is edited", kind: "occurrence" }),
  entry({
    key: "cogwork.run-ended",
    group: "Cogwork",
    label: "A Run of a Workflow ended",
    kind: "occurrence",
    parameters: [
      parameter({ name: "workflow", label: "Workflow", kind: "workflow" }),
      parameter({
        name: "result",
        label: "Ended with",
        kind: "choice",
        required: false,
        options: [
          { value: "value", label: "A value" },
          { value: "failure", label: "A failure" },
        ],
      }),
    ],
    match: true,
  }),
];

export const triggerEntryOf = (when: string) => triggerCatalog.find(({ key }) => key === when);
