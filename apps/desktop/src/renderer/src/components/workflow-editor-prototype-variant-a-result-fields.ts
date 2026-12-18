// PROTOTYPE — throwaway. The fields of the result of a Workflow as a list that a person edits, in
// variant A of the Workflow editor (wayfinder ticket #1536, WM-34): the read of the JSON Schema of
// `result`, and the edits that write it. Delete this file with the other
// workflow-editor-prototype files.

import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import type { FrontMatterValue } from "./workflow-editor-prototype-document";
import { matchFieldsOf } from "./workflow-editor-prototype-document-check";
import { matchValueText } from "./workflow-editor-prototype-variant-a-trigger-sentence";
import type { SettingEdit } from "./workflow-editor-prototype-variant-a-ui";

/** `other`: a list or an object. The editor shows it, and it does not change it. */
export type ResultKind = "text" | "number" | "yes-no" | "enum" | "other";

export interface ResultField {
  readonly name: string;
  readonly kind: ResultKind;
  /** The values of "one of a list". */
  readonly values: ReadonlyArray<string>;
  readonly required: boolean;
}

export interface ResultOutline {
  readonly fields: ReadonlyArray<ResultField>;
  readonly properties: { readonly [name: string]: Schema.Json };
  readonly required: ReadonlyArray<string>;
}

const Outline = Schema.Struct({
  properties: Schema.optionalKey(Schema.Record(Schema.String, Schema.Json)),
  required: Schema.optionalKey(Schema.Array(Schema.String)),
});

const decodeOutline = Schema.decodeUnknownOption(Outline);

export const resultOutlineOf = (result: Schema.JsonObject | null): ResultOutline => {
  const outline = Option.getOrUndefined(decodeOutline(result));
  const properties = outline?.properties ?? {};
  const required = outline?.required ?? [];
  const readable = matchFieldsOf(result);
  const fieldOf = (name: string): ResultField => {
    const field = readable.find((candidate) => candidate.name === name);
    return {
      name,
      kind: field?.kind ?? "other",
      values: field?.kind === "enum" ? field.values.map(matchValueText) : [],
      required: required.includes(name),
    };
  };
  return { fields: Object.keys(properties).map(fieldOf), properties, required };
};

export const resultKinds: ReadonlyArray<{ readonly value: ResultKind; readonly label: string }> = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "yes-no", label: "Yes or no" },
  { value: "enum", label: "One of a list" },
];

const kindSchemas = new Map<ResultKind, FrontMatterValue>([
  ["text", { type: "string" }],
  ["number", { type: "number" }],
  ["yes-no", { type: "boolean" }],
  ["enum", { enum: ["one", "two"] }],
]);

const requiredEdit = (required: ReadonlyArray<string>): SettingEdit =>
  required.length === 0
    ? { path: ["result", "required"], remove: true }
    : { path: ["result", "required"], value: required };

const unusedName = (outline: ResultOutline) => {
  const names = ["field", ...outline.fields.map((_, position) => `field-${position + 2}`)];
  return names.find((name) => !(name in outline.properties)) ?? "field";
};

/** A new text field. The first field writes the whole schema. */
export const addFieldEdits = (outline: ResultOutline, hasResult: boolean): ReadonlyArray<SettingEdit> => {
  const name = unusedName(outline);
  return hasResult
    ? [{ path: ["result", "properties", name], value: { type: "string" } }]
    : [{ path: ["result"], value: { type: "object", properties: { [name]: { type: "string" } } } }];
};

/** The last field takes `result` with it: a Workflow with no field declares no result. */
export const removeFieldEdits = (outline: ResultOutline, name: string): ReadonlyArray<SettingEdit> => {
  if (outline.fields.length <= 1) return [{ path: ["result"], remove: true }];
  const required = outline.required.filter((candidate) => candidate !== name);
  return [
    { path: ["result", "properties", name], remove: true },
    ...(required.length === outline.required.length ? [] : [requiredEdit(required)]),
  ];
};

/** The properties keep their order, so the field stays in its place. */
export const renameFieldEdits = (
  outline: ResultOutline,
  name: string,
  next: string,
): ReadonlyArray<SettingEdit> => {
  const properties = Object.fromEntries(
    Object.entries(outline.properties).map(([key, schema]) => [key === name ? next : key, schema]),
  );
  const required = outline.required.map((candidate) => (candidate === name ? next : candidate));
  return [
    { path: ["result", "properties"], value: properties },
    ...(outline.required.includes(name) ? [requiredEdit(required)] : []),
  ];
};

export const kindEdits = (name: string, kind: ResultKind): ReadonlyArray<SettingEdit> => {
  const schema = kindSchemas.get(kind);
  return schema === undefined ? [] : [{ path: ["result", "properties", name], value: schema }];
};

export const valuesEdits = (name: string, values: ReadonlyArray<string>): ReadonlyArray<SettingEdit> =>
  values.length === 0 ? [] : [{ path: ["result", "properties", name], value: { enum: values } }];

export const requiredEdits = (
  outline: ResultOutline,
  name: string,
  on: boolean,
): ReadonlyArray<SettingEdit> => {
  const others = outline.required.filter((candidate) => candidate !== name);
  return [requiredEdit(on ? [...others, name] : others)];
};
