import type { WorkflowTextRefusal } from "@cogwork/contracts";
import * as JsonSchema from "effect/JsonSchema";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as SchemaRepresentation from "effect/SchemaRepresentation";

const parentsOfAuthoredNames = ["properties", "definitions"];

const unsupportedKeyword = (message: string) => {
  const path = /\n {2}at (.*)$/.exec(message)?.[1] ?? "";
  const names = [...path.matchAll(/\["((?:[^"\\]|\\.)*)"\]/g)].map(([, name]) => name);
  const [parent = "", name] = names.slice(-2);
  if (parent === "patternProperties") return parent;
  return parentsOfAuthoredNames.includes(parent) ? undefined : name;
};

const unsupportedReason = (message: string) => {
  const keyword = unsupportedKeyword(message);
  return keyword === undefined
    ? "The check of a result does not support this schema"
    : `The check of a result does not support the keyword "${keyword}"`;
};

const refusal = (reason: string): Omit<WorkflowTextRefusal, "line"> => ({ path: ["result"], reason });

export const resultCheck = (schema: JsonSchema.JsonSchema) => {
  if (schema.type !== "object") return Result.fail(refusal("The result schema is not an object"));
  return Result.try({
    try: () =>
      Schema.make<Schema.Codec<Schema.JsonObject>>(
        SchemaRepresentation.fromJsonSchemaDocument(JsonSchema.fromSchemaDraft2020_12(schema)).ast,
      ),
    catch: (error) => refusal(unsupportedReason(String(error))),
  });
};
