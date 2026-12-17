// PROTOTYPE — throwaway. The sentence of a Trigger as pieces, for variant A of the Workflow editor
// (wayfinder ticket #1536): the fixed words, and the parts that a person clicks to change one
// parameter. The words are those of `describeTrigger`. Delete this file with the other
// workflow-editor-prototype files.

import * as Predicate from "effect/Predicate";

import { chainTrigger, type TriggerEntry, type TriggerParameter } from "./workflow-editor-prototype-catalog";
import type { FrontMatterValue } from "./workflow-editor-prototype-document";
import { describeTrigger } from "./workflow-editor-prototype-document-check";
import type { MatchValue, TriggerView } from "./workflow-editor-prototype-document-read";

export type TriggerPartName =
  | "interval"
  | "weekdays"
  | "time"
  | "date-time"
  | "label"
  | "optional-label"
  | "bot"
  | "workflow"
  | "run-end";

export interface PartPiece {
  readonly kind: "part";
  readonly part: TriggerPartName;
  readonly text: string;
  /** The document has no value, so the part shows the default. */
  readonly quiet: boolean;
  /** The Trigger needs this parameter, and the document has no value. */
  readonly missing: boolean;
}

export type SentencePiece = { readonly kind: "text"; readonly text: string } | PartPiece;

type Pieces = (trigger: TriggerView) => ReadonlyArray<SentencePiece>;

export const parameterText = (trigger: TriggerView, name: string) => {
  const value = trigger.parameters[name];
  return Predicate.isString(value) ? value : "";
};

export const weekdaysOf = (trigger: TriggerView): ReadonlyArray<number> => {
  const value = trigger.parameters.weekdays;
  return Array.isArray(value) ? value.filter(Predicate.isNumber) : [];
};

const words = (text: string): SentencePiece => ({ kind: "text", text });

const chosen = (part: TriggerPartName, text: string): SentencePiece => ({
  kind: "part",
  part,
  text,
  quiet: false,
  missing: false,
});

const required = (part: TriggerPartName, text: string, placeholder: string): SentencePiece =>
  text === "" ? { kind: "part", part, text: placeholder, quiet: false, missing: true } : chosen(part, text);

const byDefault = (part: TriggerPartName, text: string): SentencePiece => ({
  kind: "part",
  part,
  text,
  quiet: true,
  missing: false,
});

export type DurationUnit = "m" | "h" | "d";

interface DurationUnitWords {
  readonly key: DurationUnit;
  readonly one: string;
  readonly many: string;
}

export const durationUnits: ReadonlyArray<DurationUnitWords> = [
  { key: "m", one: "minute", many: "minutes" },
  { key: "h", one: "hour", many: "hours" },
  { key: "d", one: "day", many: "days" },
];

/** The number and the unit of a duration such as `30m`. A text with no unit has minutes. */
export const durationParts = (duration: string) => {
  const unit = durationUnits.find((candidate) => duration.endsWith(candidate.key)) ?? durationUnits[0];
  return { count: duration.replace(/[mhd]$/, ""), unit };
};

/** "30 minutes", "1 hour". Empty: the duration has no number. */
export const durationWords = (duration: string) => {
  const { count, unit } = durationParts(duration);
  if (count === "") return "";
  return `${count} ${count === "1" ? unit.one : unit.many}`;
};

/** "Each hour", "Each 30 minutes": the sentence has no number for one unit. */
const intervalWords = (duration: string) => {
  const { count, unit } = durationParts(duration);
  return count === "1" ? unit.one : durationWords(duration);
};

export const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const workDays = [1, 2, 3, 4, 5];

const daysWords = (days: ReadonlyArray<number>) => {
  if (days.length === 0 || days.length === 7) return "Each day";
  if (days.length === 5 && workDays.every((day) => days.includes(day))) return "Each weekday";
  return `Each ${days.map((day) => weekdayNames[day] ?? day).join(", ")}`;
};

const daysPiece = (trigger: TriggerView) => {
  const days = weekdaysOf(trigger);
  return days.length === 0 ? byDefault("weekdays", daysWords(days)) : chosen("weekdays", daysWords(days));
};

const optionalLabelPiece = (trigger: TriggerView) => {
  const label = parameterText(trigger, "label");
  return label === ""
    ? byDefault("optional-label", "with any label")
    : chosen("optional-label", `with the label ${label}`);
};

const runEndPiece = (trigger: TriggerView) => {
  if (trigger.result === null) return byDefault("run-end", "ended");
  return chosen("run-end", trigger.result === "failure" ? "failed" : "ended");
};

interface IssueWords {
  readonly prefix: string;
  readonly issue: string;
  readonly onIssue: string;
}

const issuePieces = (issueWords: IssueWords): ReadonlyArray<readonly [string, Pieces]> => [
  [
    `${issueWords.prefix}.issue-has-label`,
    (trigger) => [
      words(`${issueWords.issue} has the label `),
      required("label", parameterText(trigger, "label"), "a label"),
    ],
  ],
  [
    `${issueWords.prefix}.new-comment-from-person`,
    (trigger) => [words(`A person wrote a comment on ${issueWords.onIssue} `), optionalLabelPiece(trigger)],
  ],
];

const sentences = new Map<string, Pieces>([
  [
    "schedule.every",
    (trigger) => [
      words("Each "),
      required("interval", intervalWords(parameterText(trigger, "interval")), "an interval"),
    ],
  ],
  [
    "schedule.daily",
    (trigger) => [
      daysPiece(trigger),
      words(" at "),
      required("time", parameterText(trigger, "at"), "a time"),
    ],
  ],
  [
    "schedule.once",
    (trigger) => [
      words("One time, at "),
      required("date-time", parameterText(trigger, "at").replace("T", " "), "a date and a time"),
    ],
  ],
  ...issuePieces({ prefix: "github", issue: "An issue", onIssue: "an issue" }),
  ...issuePieces({ prefix: "linear", issue: "A Linear issue", onIssue: "a Linear issue" }),
  [
    "github.new-finding-from-bot",
    (trigger) => [required("bot", parameterText(trigger, "bot"), "A bot"), words(" reported a finding")],
  ],
  [
    chainTrigger,
    (trigger) => [
      words("A Run of "),
      required("workflow", trigger.workflow ?? "", "a Workflow"),
      words(" "),
      runEndPiece(trigger),
    ],
  ],
]);

/** The sentence of a Trigger. A Trigger with no parameter has the one sentence of `describeTrigger`. */
export const triggerPieces = (trigger: TriggerView): ReadonlyArray<SentencePiece> =>
  sentences.get(trigger.when)?.(trigger) ?? [words(describeTrigger(trigger))];

/** A value of a match as a person reads it. A yes-or-no value is "yes" or "no". */
export const matchValueText = (value: MatchValue) => {
  if (value === true) return "yes";
  if (value === false) return "no";
  return String(value);
};

const defaultTexts = new Map([
  ["label", "ready-for-agent"],
  ["bot", "cursor[bot]"],
]);

/** The value of a parameter of a new Trigger. Empty: the new Trigger does not have the parameter. */
const startValueOf = (
  parameter: TriggerParameter,
  workflowName: string,
): ReadonlyArray<readonly [string, FrontMatterValue]> => {
  if (parameter.kind === "weekdays") return [[parameter.name, workDays]];
  if (!parameter.required) return [];
  if (parameter.kind === "duration") return [[parameter.name, "1h"]];
  if (parameter.kind === "time-of-day") return [[parameter.name, "09:00"]];
  if (parameter.kind === "workflow") return [[parameter.name, workflowName]];
  return [[parameter.name, defaultTexts.get(parameter.name) ?? ""]];
};

/** A new Trigger of a catalog entry. `workflowName` is the Workflow that a chain Trigger names first. */
export const newTriggerOf = (entry: TriggerEntry, workflowName: string): FrontMatterValue => {
  const fields: ReadonlyArray<readonly [string, FrontMatterValue]> = [
    ["when", entry.key],
    ...entry.parameters.flatMap((parameter) => startValueOf(parameter, workflowName)),
  ];
  return Object.fromEntries(fields);
};
