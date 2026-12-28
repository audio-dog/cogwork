import * as JsonSchema from "effect/JsonSchema";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as SchemaRepresentation from "effect/SchemaRepresentation";

const authoredName = /\["(properties|patternProperties|definitions)"\]\["(?:[^"\\]|\\.)*"\]/g;

const unsupportedKeyword = (message: string) => {
  const path = /\n {2}at (?:\["schema"\])?(.*)$/.exec(message)?.[1] ?? "";
  const keywords = path.replace(authoredName, (_pair, parent) =>
    parent === "patternProperties" ? `["${parent}"]` : "[]",
  );
  return /\["([^"\\]+)"\](?:\[\d+\])*$/.exec(keywords)?.[1];
};

const unsupportedReason = (message: string) => {
  const keyword = unsupportedKeyword(message);
  return keyword === undefined
    ? "The check of a result does not support this schema"
    : `The check of a result does not support the keyword "${keyword}"`;
};

const refusal = (reason: string) => ({ path: ["result"], reason });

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
