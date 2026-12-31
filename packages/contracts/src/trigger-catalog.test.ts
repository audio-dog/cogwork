import { assert, describe, it } from "@effect/vitest";

import { type TriggerCatalogEntry, triggerCatalog, triggerEntryOf } from "./trigger-catalog";

const required = { required: true, options: [] };
const optional = { required: false, options: [] };

const gitHubIssueFilters = [
  { key: "github.issue-not-blocked", label: "Not blocked" },
  { key: "github.blockers-have-open-pull-requests", label: "The blockers have open pull requests" },
  { key: "github.issue-has-no-open-pull-request", label: "Has no open pull request" },
];
const linearIssueFilters = [
  { key: "linear.issue-not-blocked", label: "Not blocked" },
  { key: "linear.blockers-have-open-pull-requests", label: "The blockers have open pull requests" },
  { key: "linear.issue-has-no-open-pull-request", label: "Has no open pull request" },
];

const issueLabel = { name: "label", label: "Label", kind: "text", ...required } as const;
const onlyWithLabel = { name: "label", label: "Only with the label", kind: "text", ...optional } as const;
const catchUpAtMost = {
  name: "catch-up-at-most",
  label: "Catch up at most",
  kind: "duration",
  ...optional,
} as const;

const plain = { system: null, parameters: [], filters: [], startedBy: false, match: false } as const;
const gitHub = { ...plain, system: "GitHub", startedBy: true } as const;
const linear = { ...plain, system: "Linear" } as const;

const expectedEntries: ReadonlyArray<Omit<TriggerCatalogEntry, "kind">> = [
  {
    ...plain,
    key: "schedule.every",
    group: "Schedule",
    label: "An interval",
    parameters: [{ name: "interval", label: "Each", kind: "duration", ...required }],
  },
  {
    ...plain,
    key: "schedule.daily",
    group: "Schedule",
    label: "A time of day",
    parameters: [
      { name: "at", label: "At", kind: "time-of-day", ...required },
      { name: "weekdays", label: "On", kind: "weekdays", ...optional },
    ],
  },
  {
    ...plain,
    key: "schedule.once",
    group: "Schedule",
    label: "One time",
    parameters: [{ name: "at", label: "At", kind: "date-time", ...required }],
  },
  {
    ...gitHub,
    key: "github.issue-has-label",
    group: "Issue",
    label: "An issue has a label",
    parameters: [issueLabel],
    filters: gitHubIssueFilters,
  },
  {
    ...gitHub,
    key: "github.new-issue",
    group: "Issue",
    label: "A new issue",
    filters: gitHubIssueFilters,
  },
  {
    ...gitHub,
    key: "github.new-comment-from-person",
    group: "Issue",
    label: "A new comment from a person",
    parameters: [onlyWithLabel],
  },
  {
    ...linear,
    key: "linear.issue-has-label",
    group: "Issue",
    label: "An issue has a label",
    parameters: [issueLabel],
    filters: linearIssueFilters,
  },
  {
    ...linear,
    key: "linear.new-issue",
    group: "Issue",
    label: "A new issue",
    filters: linearIssueFilters,
  },
  {
    ...linear,
    key: "linear.new-comment-from-person",
    group: "Issue",
    label: "A new comment from a person",
    parameters: [onlyWithLabel],
  },
  { ...gitHub, key: "github.pull-request-checks-failed", group: "Pull request", label: "Checks failed" },
  {
    ...gitHub,
    key: "github.pull-request-conflicts-with-base",
    group: "Pull request",
    label: "Conflicts with the base",
  },
  {
    ...gitHub,
    key: "github.pull-request-behind-merged-pull-request",
    group: "Pull request",
    label: "Behind a merged pull request",
  },
  {
    ...gitHub,
    key: "github.pull-request-stack-behind-base",
    group: "Pull request",
    label: "Behind the base, with a missing check or conflict in the stack",
  },
  { ...gitHub, key: "github.new-pull-request", group: "Pull request", label: "A new pull request" },
  { ...gitHub, key: "github.new-commit", group: "Pull request", label: "A new commit" },
  {
    ...gitHub,
    key: "github.new-review-comment-from-person",
    group: "Pull request",
    label: "A new review comment from a person",
  },
  {
    ...gitHub,
    key: "github.new-finding-from-bot",
    group: "Pull request",
    label: "A new finding from a bot",
    parameters: [{ name: "bot", label: "Bot", kind: "text", ...required }],
  },
  {
    ...plain,
    key: "slack.i-am-mentioned",
    group: "Slack",
    label: "I am mentioned",
    parameters: [{ name: "channel", label: "Channel", kind: "channel", ...optional }, catchUpAtMost],
  },
  {
    ...plain,
    key: "slack.message-in-channel",
    group: "Slack",
    label: "Message in a channel",
    parameters: [
      { name: "channel", label: "Channel", kind: "channel", ...required },
      {
        name: "author",
        label: "Author",
        kind: "choice",
        required: false,
        options: [
          { value: "anyone", label: "Anyone" },
          { value: "me", label: "Me" },
        ],
      },
      { name: "quiet-for", label: "Quiet for", kind: "duration", ...optional },
      { name: "at-most-every", label: "At most every", kind: "duration", ...optional },
      catchUpAtMost,
    ],
  },
  {
    ...plain,
    key: "slack.reaction-added",
    group: "Slack",
    label: "Reaction added",
    parameters: [{ name: "emoji", label: "Emoji", kind: "text", ...required }, catchUpAtMost],
  },
  { ...plain, key: "granola.note-generated", group: "Granola", label: "A note is generated" },
  { ...plain, key: "granola.note-edited", group: "Granola", label: "A note is edited" },
  {
    ...plain,
    key: "cogwork.run-ended",
    group: "Cogwork",
    label: "A Run of a Workflow ended",
    parameters: [
      { name: "workflow", label: "Workflow", kind: "workflow", ...required },
      {
        name: "result",
        label: "Ended with",
        kind: "choice",
        required: false,
        options: [
          { value: "value", label: "A value" },
          { value: "failure", label: "A failure" },
        ],
      },
    ],
    match: true,
  },
];

const keysOfKind = (kind: "condition" | "occurrence") =>
  triggerCatalog.filter((entry) => entry.kind === kind).map(({ key }) => key);

describe("Trigger catalog", () => {
  it("[MA-537, WM-32] has each Trigger entry in menu order, and no Assignee allowlist filter", () => {
    assert.deepStrictEqual(
      triggerCatalog.map(({ kind: _kind, ...entry }) => entry),
      expectedEntries,
    );
  });

  it("[NW-30, NW-32] says if each Trigger entry is a condition or an occurrence", () => {
    assert.deepStrictEqual(keysOfKind("condition"), [
      "github.issue-has-label",
      "linear.issue-has-label",
      "github.pull-request-checks-failed",
      "github.pull-request-conflicts-with-base",
      "github.pull-request-behind-merged-pull-request",
      "github.pull-request-stack-behind-base",
    ]);
    assert.deepStrictEqual(keysOfKind("occurrence"), [
      "schedule.every",
      "schedule.daily",
      "schedule.once",
      "github.new-issue",
      "github.new-comment-from-person",
      "linear.new-issue",
      "linear.new-comment-from-person",
      "github.new-pull-request",
      "github.new-commit",
      "github.new-review-comment-from-person",
      "github.new-finding-from-bot",
      "slack.i-am-mentioned",
      "slack.message-in-channel",
      "slack.reaction-added",
      "granola.note-generated",
      "granola.note-edited",
      "cogwork.run-ended",
    ]);
  });

  it("finds the entry of a `when` value, and none for a key that is not in the catalog", () => {
    assert.strictEqual(triggerEntryOf("github.new-commit")?.label, "A new commit");
    assert.isUndefined(triggerEntryOf("schedule.sweep"));
  });
});
