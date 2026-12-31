import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

const Duration = Schema.String.check(Schema.isPattern(/^[1-9]\d*(m|h|d)$/));
const DurationOrZero = Schema.Union([Schema.Literal("0m"), Duration]);
const TimeOfDay = Schema.String.check(Schema.isPattern(/^([01]\d|2[0-3]):[0-5]\d$/));
const Weekday = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 6 }));

const isLocalDateTime = (text: string) =>
  Option.exists(DateTime.make(`${text}Z`), (instant) => DateTime.formatIso(instant) === `${text}:00.000Z`);

const LocalDateTime = Schema.String.check(
  Schema.makeFilter(isLocalDateTime, { expected: "a date and a time, for example 2026-12-19T12:00" }),
);

const ScalarByKey = Schema.Record(
  Schema.String,
  Schema.Union([Schema.String, Schema.Finite, Schema.Boolean]),
);

const entry = <const When extends string, const Fields extends Schema.Struct.Fields>(
  when: When,
  fields: Fields,
) => Schema.Struct({ when: Schema.Literal(when), ...fields });

const scheduleEntries = [
  entry("schedule.every", { interval: Duration }),
  entry("schedule.daily", { at: TimeOfDay, weekdays: Schema.optionalKey(Schema.Array(Weekday)) }),
  entry("schedule.once", { at: LocalDateTime }),
] as const;

const issueEntries = <const Prefix extends "github" | "linear", const Fields extends Schema.Struct.Fields>(
  prefix: Prefix,
  fields: Fields,
) => {
  const filters = Schema.optionalKey(
    Schema.Array(
      Schema.Literals([
        `${prefix}.issue-not-blocked`,
        `${prefix}.blockers-have-open-pull-requests`,
        `${prefix}.issue-has-no-open-pull-request`,
      ]),
    ),
  );
  return [
    entry(`${prefix}.issue-has-label`, { label: Schema.NonEmptyString, filters, ...fields }),
    entry(`${prefix}.new-issue`, { filters, ...fields }),
    entry(`${prefix}.new-comment-from-person`, {
      label: Schema.optionalKey(Schema.NonEmptyString),
      ...fields,
    }),
  ] as const;
};

const startedBy = {
  "started-by": Schema.optionalKey(
    Schema.Union([
      Schema.Literals(["write-access", "anyone"]),
      Schema.Struct({ people: Schema.NonEmptyArray(Schema.NonEmptyString) }),
    ]),
  ),
};

const catchUp = { "catch-up-at-most": Schema.optionalKey(DurationOrZero) };

export const WorkflowDocumentTrigger = Schema.Union([
  ...scheduleEntries,
  ...issueEntries("github", startedBy),
  ...issueEntries("linear", {}),
  entry("github.pull-request-checks-failed", startedBy),
  entry("github.pull-request-conflicts-with-base", startedBy),
  entry("github.pull-request-behind-merged-pull-request", startedBy),
  entry("github.pull-request-stack-behind-base", startedBy),
  entry("github.new-pull-request", startedBy),
  entry("github.new-commit", startedBy),
  entry("github.new-review-comment-from-person", startedBy),
  entry("github.new-finding-from-bot", { bot: Schema.NonEmptyString, ...startedBy }),
  entry("granola.note-generated", {}),
  entry("granola.note-edited", {}),
  entry("slack.i-am-mentioned", { channel: Schema.optionalKey(Schema.NonEmptyString), ...catchUp }),
  entry("slack.message-in-channel", {
    channel: Schema.NonEmptyString,
    author: Schema.optionalKey(Schema.Literals(["anyone", "me"])),
    "quiet-for": Schema.optionalKey(DurationOrZero),
    "at-most-every": Schema.optionalKey(DurationOrZero),
    ...catchUp,
  }),
  entry("slack.reaction-added", { emoji: Schema.NonEmptyString, ...catchUp }),
  entry("cogwork.run-ended", {
    workflow: Schema.NonEmptyString,
    result: Schema.optionalKey(Schema.Literals(["value", "failure"])),
    where: Schema.optionalKey(ScalarByKey),
  }),
]).pipe(Schema.toTaggedUnion("when"));
export type WorkflowDocumentTrigger = typeof WorkflowDocumentTrigger.Type;

export const permissionModeOfWord = {
  supervised: "approval-required",
  "auto-accept-edits": "auto-accept-edits",
  auto: "auto",
  "full-access": "full-access",
} as const;

const Body = Schema.String.check(Schema.isPattern(/\S/));

export const RunWorkflowDocument = Schema.Struct({
  settings: Schema.Struct({
    name: Schema.NonEmptyString,
    projects: Schema.Union([Schema.Literal("each"), Schema.Array(Schema.NonEmptyString)]),
    triggers: Schema.NonEmptyArray(WorkflowDocumentTrigger),
    account: Schema.optionalKey(Schema.NonEmptyString),
    model: Schema.optionalKey(Schema.NonEmptyString),
    "model-options": Schema.optionalKey(ScalarByKey),
    "permission-mode": Schema.optionalKey(Schema.Literals(Struct.keys(permissionModeOfWord))),
    "plan-mode": Schema.optionalKey(Schema.Boolean),
    "works-in": Schema.optionalKey(Schema.Literals(["worktree", "project"])),
    requires: Schema.optionalKey(Schema.Array(Schema.NonEmptyString)),
    "time-limit": Schema.optionalKey(Duration),
    "runs-per-item": Schema.optionalKey(Schema.Int.check(Schema.isGreaterThan(0))),
    result: Schema.optionalKey(Schema.JsonObject),
    fallback: Schema.optionalKey(Schema.Literals(["on", "off"])),
  }),
  body: Body,
});
export type RunWorkflowDocument = typeof RunWorkflowDocument.Type;

export const MessageWorkflowDocument = Schema.Struct({
  settings: Schema.Struct({
    name: Schema.NonEmptyString,
    triggers: Schema.NonEmptyArray(Schema.Union(scheduleEntries)),
    "sends-to": Schema.NonEmptyString,
    "new-session": Schema.optionalKey(Schema.Boolean),
  }),
  body: Body,
});
export type MessageWorkflowDocument = typeof MessageWorkflowDocument.Type;

export const decodeRunWorkflowDocument = Schema.decodeUnknownResult(RunWorkflowDocument, {
  onExcessProperty: "error",
});
export const decodeMessageWorkflowDocument = Schema.decodeUnknownResult(MessageWorkflowDocument, {
  onExcessProperty: "error",
});

export const WorkflowTextRefusal = Schema.Struct({
  path: Schema.Array(Schema.Union([Schema.String, Schema.Int])),
  line: Schema.Int.check(Schema.isGreaterThan(0)),
  reason: Schema.NonEmptyString,
});
export type WorkflowTextRefusal = typeof WorkflowTextRefusal.Type;
