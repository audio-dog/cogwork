// PROTOTYPE — throwaway. The result of a Workflow as the inspector of variant B of the Workflow
// editor prototype edits it (wayfinder ticket #1536): the fields of the JSON Schema in `result`
// (WM-34), and the writes that keep the order of the fields and the block style of the documents.
// Delete this file with the other workflow-editor-prototype files.

import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { chainTrigger } from "./workflow-editor-prototype-catalog";
import type { WorkflowSummary } from "./workflow-editor-prototype-context";
import {
  type FrontMatterPath,
  type FrontMatterValue,
  removeFrontMatter,
  writeFrontMatter,
} from "./workflow-editor-prototype-document";
import { type MatchField, matchFieldsOf } from "./workflow-editor-prototype-document-check";
import { readWorkflow } from "./workflow-editor-prototype-document-read";

/** `other`: a field that a match cannot read, such as a list. The editor keeps its schema. */
export type ResultKind = MatchField["kind"] | "other";

export interface ResultField {
  readonly name: string;
  readonly kind: ResultKind;
  /** The values of a field that is one of a list. */
  readonly values: ReadonlyArray<string>;
  readonly required: boolean;
  /** The JSON Schema of the field, as the document has it. */
  readonly schema: Schema.Json;
}

const decodeFields = Schema.decodeUnknownOption(Schema.JsonObject);
const noFields: Schema.JsonObject = {};

const propertiesOf = (result: Schema.JsonObject | null) =>
  Option.getOrElse(decodeFields(result?.properties), () => noFields);

const requiredOf = (result: Schema.JsonObject | null) => {
  const required = result?.required;
  return Array.isArray(required) ? required.filter(Predicate.isString) : [];
};

const fieldOf = (
  name: string,
  schema: Schema.Json,
  match: MatchField | undefined,
  required: boolean,
): ResultField => ({
  name,
  kind: match?.kind ?? "other",
  values: match?.kind === "enum" ? match.values.map(String) : [],
  required,
  schema,
});

/** The fields of a result schema, in the order of the document. */
export const resultFieldsOf = (result: Schema.JsonObject | null): ReadonlyArray<ResultField> => {
  const matchable = matchFieldsOf(result);
  const required = requiredOf(result);
  return Object.entries(propertiesOf(result)).map(([name, schema]) =>
    fieldOf(
      name,
      schema,
      matchable.find((field) => field.name === name),
      required.includes(name),
    ),
  );
};

/** The JSON Schema type of a field that the editor has no kind for. */
export const typeNameOf = (field: ResultField) => {
  const type = Option.getOrElse(decodeFields(field.schema), () => noFields).type;
  return Predicate.isString(type) ? type : "other";
};

const propertyPath = (name: string): FrontMatterPath => ["result", "properties", name];
const requiredPath: FrontMatterPath = ["result", "required"];

const schemaOf = (kind: ResultKind, values: ReadonlyArray<string>): FrontMatterValue => {
  if (kind === "number") return { type: "number" };
  if (kind === "yes-no") return { type: "boolean" };
  if (kind === "enum") return { enum: [...values] };
  return { type: "string" };
};

const withRequired = (text: string, names: ReadonlyArray<string>) =>
  names.length === 0
    ? removeFrontMatter(text, requiredPath)
    : writeFrontMatter(text, requiredPath, [...names]);

const newNameFor = (fields: ReadonlyArray<ResultField>) => {
  const names = ["field", ...fields.map((_, index) => `field-${index + 2}`)];
  return names.find((name) => !fields.some((field) => field.name === name)) ?? "field";
};

const newResultMark = "new-result";

/**
 * `writeFrontMatter` prints a small map on one line, so a new `result` would have its `properties`
 * on one line, and each later field on that same line. The documents have one line for each field.
 * The write thus adds `result` as one line at its place in the order, and that line becomes the
 * block.
 */
const withNewResult = (text: string, name: string) =>
  writeFrontMatter(text, ["result"], newResultMark).replace(
    `result: ${newResultMark}\n`,
    `result:\n  type: object\n  properties:\n    ${name}: { type: string }\n`,
  );

/**
 * A new text field. A document with no `result` gets the schema. A document that has one gets one
 * line for the field, so its other lines stay.
 */
export const withFieldAdded = (text: string, result: Schema.JsonObject | null) => {
  const name = newNameFor(resultFieldsOf(result));
  return result === null
    ? withNewResult(text, name)
    : writeFrontMatter(text, propertyPath(name), schemaOf("text", []));
};

export const withFieldKind = (text: string, field: ResultField, kind: ResultKind) =>
  writeFrontMatter(text, propertyPath(field.name), schemaOf(kind, field.values));

export const withFieldValues = (text: string, field: ResultField, values: ReadonlyArray<string>) =>
  writeFrontMatter(text, propertyPath(field.name), schemaOf("enum", values));

export const withFieldRequired = (
  text: string,
  fields: ReadonlyArray<ResultField>,
  name: string,
  required: boolean,
) =>
  withRequired(
    text,
    fields.flatMap((field) => ((field.name === name ? required : field.required) ? [field.name] : [])),
  );

/** The last field goes with the whole `result`. */
export const withFieldRemoved = (text: string, fields: ReadonlyArray<ResultField>, name: string) => {
  const kept = fields.filter((field) => field.name !== name);
  if (kept.length === 0) return removeFrontMatter(text, ["result"]);
  const removed = removeFrontMatter(text, propertyPath(name));
  const wasRequired = fields.some((field) => field.name === name && field.required);
  return wasRequired ? withFieldRequired(removed, kept, name, false) : removed;
};

/**
 * A different name for the field at `index`. A new key goes to the end of `properties`, so the
 * write removes the field and each field after it, and adds them again in their order.
 */
export const withFieldRenamed = (
  text: string,
  fields: ReadonlyArray<ResultField>,
  index: number,
  name: string,
) => {
  const after = fields.slice(index);
  const cleared = after.reduce(
    (current, field) => removeFrontMatter(current, propertyPath(field.name)),
    text,
  );
  const written = after.reduce(
    (current, field, at) =>
      writeFrontMatter(current, propertyPath(at === 0 ? name : field.name), field.schema),
    cleared,
  );
  const required = fields.flatMap((field, at) => (field.required ? [at === index ? name : field.name] : []));
  return fields[index].required ? withRequired(written, required) : written;
};

const startsAfter = (workflow: WorkflowSummary, name: string) =>
  readWorkflow(workflow.text).view?.triggers.some(
    (trigger) => trigger.when === chainTrigger && trigger.workflow === name,
  ) ?? false;

/** The Workflows that have a chain Trigger on a Run of the Workflow with this name. */
export const workflowsAfter = (workflows: ReadonlyArray<WorkflowSummary>, name: string) =>
  workflows.filter((workflow) => startsAfter(workflow, name));
