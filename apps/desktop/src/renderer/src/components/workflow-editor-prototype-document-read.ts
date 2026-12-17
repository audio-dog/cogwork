// PROTOTYPE — throwaway. The decode of a Workflow document: the view that the editor shows, and
// the reason for which a save refuses the text (wayfinder ticket #1536). The schemas are those of
// the check of the Workflow model. Delete this file with the other workflow-editor-prototype files.

import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as SchemaIssue from "effect/SchemaIssue";
import { type Document, isMap, isNode, isScalar, isSeq, LineCounter, parseDocument } from "yaml";

import {
  type HarnessKey,
  messageFields,
  type PermissionModeKey,
  runFields,
  type TriggerEntry,
  triggerEntryOf,
  type TriggerParameter,
  type WorkflowForm,
} from "./workflow-editor-prototype-catalog";
import { bodyOf, type FrontMatterPath, splitDocument } from "./workflow-editor-prototype-document";

const Name = Schema.NonEmptyString;
const Duration = Schema.String.check(
  Schema.isPattern(/^[1-9]\d*(m|h|d)$/, { message: "Use a number and m, h or d, for example 30m" }),
);
const TimeOfDay = Schema.String.check(
  Schema.isPattern(/^([01]\d|2[0-3]):[0-5]\d$/, { message: "Use a time of day, for example 09:00" }),
);
const Weekday = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 6 }));

export const MatchValue = Schema.Union([Schema.String, Schema.Finite, Schema.Boolean]);
export type MatchValue = typeof MatchValue.Type;

const StartedBy = Schema.Union([
  Schema.Literals(["write-access", "anyone"]),
  Schema.Struct({ people: Schema.NonEmptyArray(Name) }),
]);
export type StartedBy = typeof StartedBy.Type;

const Harness = Schema.Literals(["claude", "codex", "cursor"]);
const PermissionMode = Schema.Literals(["supervised", "auto-accept-edits", "auto", "full-access"]);
const WorksIn = Schema.Literals(["worktree", "project"]);
const RunEnd = Schema.Literals(["value", "failure"]);
const Projects = Schema.Union([Schema.Literal("each"), Schema.Array(Name)]);
const MatchValues = Schema.Record(Schema.String, MatchValue);

const RunSettings = Schema.Struct({
  name: Name,
  projects: Projects,
  triggers: Schema.Array(Schema.Json),
  harness: Schema.optionalKey(Harness),
  model: Schema.optionalKey(Name),
  "model-options": Schema.optionalKey(MatchValues),
  "permission-mode": Schema.optionalKey(PermissionMode),
  "plan-mode": Schema.optionalKey(Schema.Boolean),
  "works-in": Schema.optionalKey(WorksIn),
  requires: Schema.optionalKey(Schema.Array(Name)),
  "time-limit": Schema.optionalKey(Duration),
  "runs-per-item": Schema.optionalKey(Schema.Int.check(Schema.isGreaterThan(0))),
  result: Schema.optionalKey(Schema.JsonObject),
});

const MessageSettings = Schema.Struct({
  name: Name,
  triggers: Schema.Array(Schema.Json),
  "sends-to": Name,
  "new-session": Schema.optionalKey(Schema.Boolean),
});

/** A field that the view reads as absent when its value is wrong, so that the editor still shows the others. */
export const tolerant = <S extends Schema.Top>(schema: S) =>
  Schema.optionalKey(schema.pipe(Schema.catchDecoding(() => Effect.succeedNone)));

const SettingsOutline = Schema.Struct({
  name: tolerant(Schema.String),
  projects: tolerant(Projects),
  triggers: tolerant(Schema.Array(Schema.Json)),
  harness: tolerant(Harness),
  model: tolerant(Schema.String),
  "model-options": tolerant(MatchValues),
  "permission-mode": tolerant(PermissionMode),
  "plan-mode": tolerant(Schema.Boolean),
  "works-in": tolerant(WorksIn),
  requires: tolerant(Schema.Array(Schema.String)),
  "time-limit": tolerant(Schema.String),
  "runs-per-item": tolerant(Schema.Finite),
  result: tolerant(Schema.JsonObject),
  "sends-to": tolerant(Schema.String),
  "new-session": tolerant(Schema.Boolean),
});

const TriggerOutline = Schema.Struct({
  when: tolerant(Schema.String),
  filters: tolerant(Schema.Array(Schema.String)),
  where: tolerant(MatchValues),
  workflow: tolerant(Schema.String),
  result: tolerant(RunEnd),
  "started-by": tolerant(StartedBy),
});

const decodeFields = Schema.decodeUnknownOption(Schema.JsonObject);
const decodeSettingsOutline = Schema.decodeUnknownOption(SettingsOutline);
const decodeTriggerOutline = Schema.decodeUnknownOption(TriggerOutline);

const noFields: Schema.JsonObject = {};
const noSettings: typeof SettingsOutline.Type = {};
const noTriggerSettings: typeof TriggerOutline.Type = {};

const fieldsOf = (item: Schema.Json) => Option.getOrElse(decodeFields(item), () => noFields);
const settingsOutlineOf = (settings: Schema.JsonObject) =>
  Option.getOrElse(decodeSettingsOutline(settings), () => noSettings);

export interface TriggerView {
  /** The key of the Trigger catalog. Empty when the Trigger has no `when`. */
  readonly when: string;
  readonly entry: TriggerEntry | null;
  /** Each key of the Trigger but `when`, `filters`, `where` and `started-by`. */
  readonly parameters: Schema.JsonObject;
  readonly filters: ReadonlyArray<string>;
  readonly where: typeof MatchValues.Type;
  readonly workflow: string | null;
  readonly result: typeof RunEnd.Type | null;
  readonly startedBy: StartedBy | null;
}

/** `null` is "the document does not have this field", so the default of the settings applies. */
export interface WorkflowView {
  readonly form: WorkflowForm;
  readonly name: string;
  readonly triggers: ReadonlyArray<TriggerView>;
  readonly projects: "each" | ReadonlyArray<string>;
  readonly harness: HarnessKey | null;
  readonly model: string | null;
  readonly modelOptions: typeof MatchValues.Type;
  readonly permissionMode: PermissionModeKey | null;
  readonly planMode: boolean;
  readonly worksIn: typeof WorksIn.Type | null;
  readonly requires: ReadonlyArray<string>;
  readonly timeLimit: string | null;
  readonly runsPerItem: number | null;
  /** The JSON Schema of the result. */
  readonly result: Schema.JsonObject | null;
  readonly sendsTo: string | null;
  readonly newSession: boolean;
  /** The instructions, or the text of the message, as the person edits them. */
  readonly body: string;
}

export interface Refusal {
  readonly message: string;
  readonly path: FrontMatterPath;
  /** The line in the whole text, from 1. */
  readonly line: number | null;
}

export type WorkflowReading =
  | { readonly kind: "decoded"; readonly view: WorkflowView }
  | {
      readonly kind: "refused";
      readonly refusal: Refusal;
      /** What the editor can show of a text that does not decode. `null`: the front matter does not parse. */
      readonly view: WorkflowView | null;
    };

const triggerKeys: ReadonlyArray<string> = ["when", "filters", "where", "started-by"];

const triggerViewOf = (item: Schema.Json): TriggerView => {
  const fields = fieldsOf(item);
  const outline = Option.getOrElse(decodeTriggerOutline(item), () => noTriggerSettings);
  const when = outline.when ?? "";
  return {
    when,
    entry: triggerEntryOf(when) ?? null,
    parameters: Object.fromEntries(Object.entries(fields).filter(([key]) => !triggerKeys.includes(key))),
    filters: outline.filters ?? [],
    where: outline.where ?? {},
    workflow: outline.workflow ?? null,
    result: outline.result ?? null,
    startedBy: outline["started-by"] ?? null,
  };
};

const viewOf = (settings: Schema.JsonObject, body: string): WorkflowView => {
  const outline = settingsOutlineOf(settings);
  return {
    form: "sends-to" in settings ? "message" : "run",
    name: outline.name ?? "",
    triggers: (outline.triggers ?? []).map(triggerViewOf),
    projects: outline.projects ?? "each",
    harness: outline.harness ?? null,
    model: outline.model ?? null,
    modelOptions: outline["model-options"] ?? {},
    permissionMode: outline["permission-mode"] ?? null,
    planMode: outline["plan-mode"] ?? false,
    worksIn: outline["works-in"] ?? null,
    requires: outline.requires ?? [],
    timeLimit: outline["time-limit"] ?? null,
    runsPerItem: outline["runs-per-item"] ?? null,
    result: outline.result ?? null,
    sendsTo: outline["sends-to"] ?? null,
    newSession: outline["new-session"] ?? false,
    body,
  };
};

interface Problem {
  readonly message: string;
  readonly path: FrontMatterPath;
}

const formatIssue = SchemaIssue.makeFormatterStandardSchemaV1();

const isSegment = (segment: PropertyKey | { readonly key: PropertyKey }): segment is string | number =>
  Predicate.isString(segment) || Predicate.isNumber(segment);

const problemOfError = (error: Schema.SchemaError, prefix: FrontMatterPath): Problem => {
  const [issue] = formatIssue(error.issue).issues;
  return {
    message: issue.message === "Missing key" ? "The document does not have this field" : issue.message,
    path: [...prefix, ...(issue.path ?? []).filter(isSegment)],
  };
};

const failureProblem = <Decoded>(
  result: Result.Result<Decoded, Schema.SchemaError>,
  prefix: FrontMatterPath,
): Option.Option<Problem> =>
  Result.isFailure(result) ? Option.some(problemOfError(result.failure, prefix)) : Option.none();

const decodeRunSettings = Schema.decodeUnknownResult(RunSettings);
const decodeMessageSettings = Schema.decodeUnknownResult(MessageSettings);

const settingsProblem = (settings: Schema.JsonObject, form: WorkflowForm) =>
  form === "message"
    ? failureProblem(decodeMessageSettings(settings), [])
    : failureProblem(decodeRunSettings(settings), []);

const unknownFieldMessage = (unknown: string, form: WorkflowForm) =>
  form === "message" && runFields.includes(unknown)
    ? `A Workflow that sends a message has no setting of a Run: "${unknown}"`
    : `"${unknown}" is not a field of a Workflow`;

const unknownFieldProblem = (settings: Schema.JsonObject, form: WorkflowForm): Option.Option<Problem> => {
  const fields = form === "message" ? messageFields : runFields;
  const unknown = Object.keys(settings).find((key) => !fields.includes(key));
  return Option.map(Option.fromUndefinedOr(unknown), (key) => ({
    message: unknownFieldMessage(key, form),
    path: [key],
  }));
};

const parameterSchemas = {
  duration: Duration,
  "time-of-day": TimeOfDay,
  "date-time": Name,
  weekdays: Schema.Array(Weekday),
  text: Name,
  workflow: Name,
};

const parameterSchema = (parameter: TriggerParameter) =>
  parameter.kind === "choice"
    ? Schema.Literals(parameter.options.map((option) => option.value))
    : parameterSchemas[parameter.kind];

type TriggerField = Schema.Codec<Schema.Json, Schema.Json>;

const parameterField = (parameter: TriggerParameter): readonly [string, TriggerField] => {
  const schema = parameterSchema(parameter);
  return [parameter.name, parameter.required ? schema : Schema.optionalKey(schema)];
};

const triggerFieldsOf = (entry: TriggerEntry): ReadonlyArray<readonly [string, TriggerField]> => [
  ["when", Schema.Literal(entry.key)],
  ...entry.parameters.map(parameterField),
  ["filters", Schema.optionalKey(Schema.Array(Schema.Literals(entry.filters.map((filter) => filter.key))))],
  ["started-by", Schema.optionalKey(StartedBy)],
  ["where", Schema.optionalKey(MatchValues)],
];

/** The check of one Trigger, made from its catalog entry. */
const triggerSchemaOf = (entry: TriggerEntry) => Schema.Struct(Object.fromEntries(triggerFieldsOf(entry)));

const triggerKeyMessages = new Map([
  ["started-by", "Only a GitHub Trigger says who can start a Run"],
  ["filters", "This Trigger has no filter"],
  ["where", 'Only the Trigger "A Run of a Workflow ended" has a match'],
]);

const triggerKeysOf = (entry: TriggerEntry): ReadonlyArray<string> => [
  "when",
  ...entry.parameters.map((parameter) => parameter.name),
  ...(entry.filters.length > 0 ? ["filters"] : []),
  ...(entry.startedBy ? ["started-by"] : []),
  ...(entry.match ? ["where"] : []),
];

const unknownTriggerKeyProblem = (
  item: Schema.Json,
  entry: TriggerEntry,
  path: FrontMatterPath,
): Option.Option<Problem> => {
  const keys = triggerKeysOf(entry);
  const unknown = Object.keys(fieldsOf(item)).find((key) => !keys.includes(key));
  return Option.map(Option.fromUndefinedOr(unknown), (key) => ({
    message: triggerKeyMessages.get(key) ?? `The Trigger "${entry.label}" has no parameter "${key}"`,
    path: [...path, key],
  }));
};

const triggerProblem = (item: Schema.Json, index: number, form: WorkflowForm): Option.Option<Problem> => {
  const path = ["triggers", index];
  const { when, entry } = triggerViewOf(item);
  if (when === "") return Option.some({ message: "A Trigger needs `when`", path });
  if (entry === null) {
    return Option.some({ message: `No Trigger has the key "${when}"`, path: [...path, "when"] });
  }
  if (form === "message" && entry.group !== "Schedule") {
    return Option.some({
      message: "A Workflow that sends a message has only schedule Triggers",
      path: [...path, "when"],
    });
  }
  return Option.orElse(unknownTriggerKeyProblem(item, entry, path), () =>
    failureProblem(Schema.decodeUnknownResult(triggerSchemaOf(entry))(item), path),
  );
};

const triggersProblem = (settings: Schema.JsonObject, form: WorkflowForm): Option.Option<Problem> => {
  const items = settingsOutlineOf(settings).triggers ?? [];
  if (items.length === 0) return Option.some({ message: "A Workflow needs a Trigger", path: ["triggers"] });
  return Option.firstSomeOf(items.map((item, index) => triggerProblem(item, index, form)));
};

const resultProblem = (view: WorkflowView): Option.Option<Problem> =>
  view.result === null || view.result.type === "object"
    ? Option.none()
    : Option.some({ message: "The result schema is not an object", path: ["result"] });

const problemOf = (settings: Schema.JsonObject, view: WorkflowView) =>
  Option.firstSomeOf([
    unknownFieldProblem(settings, view.form),
    settingsProblem(settings, view.form),
    triggersProblem(settings, view.form),
    resultProblem(view),
  ]);

const nodeOf = Option.liftPredicate(isNode);

/** The node whose place in the text is the place of a path: the key of a field, or an item of a list. */
const positionNode = (document: Document, path: FrontMatterPath) => {
  const parent = path.length <= 1 ? document.contents : document.getIn(path.slice(0, -1), true);
  const last = path.at(-1);
  if (isMap(parent)) {
    return nodeOf(parent.items.find((pair) => isScalar(pair.key) && pair.key.value === last)?.key);
  }
  return isSeq(parent) && Predicate.isNumber(last) ? nodeOf(parent.items[last]) : Option.none();
};

/** The line of the nearest part of the front matter that the document has. The fence is line 1. */
const lineIn = (document: Document, lines: LineCounter, path: FrontMatterPath): number => {
  if (path.length === 0) return 2;
  const range = Option.getOrUndefined(positionNode(document, path))?.range;
  if (range) return lines.linePos(range[0]).line + 1;
  return lineIn(document, lines, path.slice(0, -1));
};

const parsed = (frontMatter: string) => {
  const lines = new LineCounter();
  return { lines, document: parseDocument(frontMatter, { lineCounter: lines }) };
};

const lineInFrontMatter = (frontMatter: string, path: FrontMatterPath) => {
  const { document, lines } = parsed(frontMatter);
  return lineIn(document, lines, path);
};

/** The line of a path into the front matter, in the whole text. `null`: the text has no front matter. */
export const lineOfPath = (text: string, path: FrontMatterPath) => {
  const { frontMatter } = splitDocument(text);
  return frontMatter === null ? null : lineInFrontMatter(frontMatter, path);
};

const syntaxMessage = (message: string) => message.split("\n")[0].replace(/ at line \d+, column \d+:?$/, "");

const noBodyMessage = (form: WorkflowForm) =>
  form === "message" ? "A Workflow that sends a message needs the text" : "A Workflow needs instructions";

const refused = (refusal: Refusal, view: WorkflowView | null): WorkflowReading => ({
  kind: "refused",
  refusal,
  view,
});

/**
 * The view of a Workflow document, or the reason for which the save refuses it. The key `sends-to`
 * selects the form first, so that the reason names the wrong key (the note of the model check).
 */
export const readWorkflow = (text: string): WorkflowReading => {
  const { frontMatter } = splitDocument(text);
  if (frontMatter === null) {
    return refused({ message: "The text has no front matter", path: [], line: 1 }, null);
  }
  const { document, lines } = parsed(frontMatter);
  const [error] = document.errors;
  if (error) {
    const line = (error.linePos?.[0].line ?? 1) + 1;
    return refused({ message: syntaxMessage(error.message), path: [], line }, null);
  }
  const settings = decodeFields(document.toJS());
  if (Option.isNone(settings)) {
    return refused({ message: "The front matter is not a list of fields", path: [], line: 2 }, null);
  }
  const view = viewOf(settings.value, bodyOf(text));
  const problem = problemOf(settings.value, view);
  if (Option.isSome(problem)) {
    return refused({ ...problem.value, line: lineIn(document, lines, problem.value.path) }, view);
  }
  if (view.body.trim() === "") {
    const line = frontMatter.split("\n").length + 2;
    return refused({ message: noBodyMessage(view.form), path: [], line }, view);
  }
  return { kind: "decoded", view };
};
