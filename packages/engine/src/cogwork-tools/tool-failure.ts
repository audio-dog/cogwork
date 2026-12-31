import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as SchemaIssue from "effect/SchemaIssue";

const ToolFailureReason = Schema.Literals([
  "tool-not-listed",
  "mode-refused",
  "wrong-input",
  "not-found",
  "wrong-state",
  "declined",
  "not-available",
  "outside-system-failed",
  "internal",
]);

const ToolInputIssue = Schema.Struct({
  path: Schema.Array(Schema.Union([Schema.String, Schema.Finite])),
  message: Schema.String,
});

const toolFailureFields = {
  reason: ToolFailureReason,
  cause: Schema.String,
  state: Schema.optionalKey(Schema.String),
  retryAt: Schema.optionalKey(Schema.DateTimeUtcFromString),
  issues: Schema.optionalKey(Schema.Array(ToolInputIssue)),
};

export class ToolFailure extends Schema.TaggedError<ToolFailure, { readonly brand: unique symbol }>()(
  "ToolFailure",
  toolFailureFields,
) {}

export const encodeFailure = Schema.encodeEffect(Schema.fromJsonString(Schema.Struct(toolFailureFields)));

export const toolNotListed = (tool: string) =>
  new ToolFailure({
    reason: "tool-not-listed",
    cause: `This thread does not have the Cogwork Tool \`${tool}\`.`,
  });

export const modeRefused = (cause: string) => new ToolFailure({ reason: "mode-refused", cause });

export const internalFailure = (tool: string) =>
  new ToolFailure({
    reason: "internal",
    cause: `The Cogwork Tool \`${tool}\` met an error that it did not expect. The log of the daemon has the error.`,
  });

const issuesOf = SchemaIssue.makeFormatterStandardSchemaV1();

const isJsonKey = Predicate.or(Predicate.isString, Predicate.isNumber);

export const wrongInput = (tool: string, { issue }: Schema.SchemaError) =>
  new ToolFailure({
    reason: "wrong-input",
    cause: `The input of the Cogwork Tool \`${tool}\` is not valid. Correct each issue and call the Tool again.`,
    issues: issuesOf(issue).issues.map(({ path = [], message }) => ({
      path: path.filter(isJsonKey),
      message,
    })),
  });
