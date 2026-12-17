// PROTOTYPE, not for a pull request. A Cogwork Tool as an Effect value (ADR 0058), and the Tool
// failure that a handler returns as data (TO-40). This file does not name `effect/ai`.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as SchemaIssue from "effect/SchemaIssue";

export const Harness = Schema.Literals(["claude", "codex", "cursor"]);
export type Harness = typeof Harness.Type;

export interface CallingThreadShape {
  readonly thread: string;
  readonly harness: Harness;
  readonly process: string;
}

/** The thread of the Harness process that sent the call. The Tool host provides it from the token. */
export class CallingThread extends Context.Service<CallingThread, CallingThreadShape>()(
  "@cogwork/probe/cogwork-tool/CallingThread",
) {}

export const ToolFailureReason = Schema.Literals([
  "wrong-input",
  "not-found",
  "not-permitted",
  "rate-limited",
  "unavailable",
  "internal",
]);

export const ToolInputIssue = Schema.Struct({
  path: Schema.Array(Schema.Union([Schema.String, Schema.Number])),
  message: Schema.String,
});

export class ToolFailure extends Schema.TaggedError<ToolFailure>()("ToolFailure", {
  reason: ToolFailureReason,
  cause: Schema.String,
  reached: Schema.String,
  retryAfterSeconds: Schema.optional(Schema.Finite),
  issues: Schema.optional(Schema.Array(ToolInputIssue)),
}) {}

export interface ToolAnnotations {
  readonly readOnly: boolean;
  readonly destructive: boolean;
  readonly openWorld: boolean;
  readonly idempotent: boolean;
}

type JsonSchema = Schema.Codec<unknown, unknown>;

/** The input of a Tool that takes no input. `Schema.Struct({})` accepts each value that is not null. */
export const NoInput = Schema.Record(Schema.String, Schema.Never);

/** A Tool as the Tool host holds it. `R` is each service that the handler asks for. */
export interface CogworkTool<R> {
  readonly name: string;
  readonly description: string;
  readonly input: JsonSchema;
  readonly result: JsonSchema;
  readonly annotations: ToolAnnotations;
  /** `once`: the Tool host drops a second call with the same call id and returns the first result (TO-31). */
  readonly repeat: "safe" | "once";
  /** Checks the input, runs the handler, and gives the result as JSON with its images. */
  readonly run: (input: unknown) => Effect.Effect<ToolSuccess, ToolFailure, R>;
}

export interface ToolImage {
  readonly mimeType: string;
  readonly data: Uint8Array;
}

export interface ToolSuccess {
  readonly value: unknown;
  readonly images: ReadonlyArray<ToolImage>;
}

const formatIssues = SchemaIssue.makeFormatterStandardSchemaV1();

const wrongInput = (name: string, error: Schema.SchemaError) =>
  new ToolFailure({
    reason: "wrong-input",
    cause: `The input of ${name} is not valid. Correct each issue and call the Tool again.`,
    reached: "The Tool did not run.",
    issues: formatIssues(error.issue).issues.map((issue) => ({
      path: (issue.path ?? []).map((part) => (Predicate.isNumber(part) ? part : String(part))),
      message: issue.message,
    })),
  });

export const defineTool = <Input, Result, R>(tool: {
  readonly name: string;
  readonly description: string;
  readonly input: Schema.Codec<Input, unknown>;
  readonly result: Schema.Codec<Result, unknown>;
  readonly annotations: ToolAnnotations;
  readonly repeat: "safe" | "once";
  readonly handler: (input: Input) => Effect.Effect<Result, ToolFailure, R>;
  /** The images that the agent gets with the result. The JSON of the result does not hold them. */
  readonly images?: (result: Result) => ReadonlyArray<ToolImage>;
}): CogworkTool<R> => {
  const decode = Schema.decodeUnknownEffect(Schema.toCodecJson(tool.input));
  const encode = Schema.encodeEffect(Schema.toCodecJson(tool.result));
  return {
    ...tool,
    run: (input) =>
      decode(input ?? {}, { errors: "all", onExcessProperty: "error" }).pipe(
        Effect.mapError((error) => wrongInput(tool.name, error)),
        Effect.flatMap(tool.handler),
        Effect.flatMap((result) =>
          Effect.map(Effect.orDie(encode(result)), (value) => ({
            value,
            images: tool.images?.(result) ?? [],
          })),
        ),
      ),
  };
};
