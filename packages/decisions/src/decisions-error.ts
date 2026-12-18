import * as Data from "effect/Data";
import * as Runtime from "effect/Runtime";
import * as Schema from "effect/Schema";

export class DecisionsError extends Schema.TaggedError<DecisionsError, { readonly brand: unique symbol }>()(
  "DecisionsError",
  {
    message: Schema.String,
  },
) {
  readonly [Runtime.errorExitCode] = 2;
  readonly [Runtime.errorReported] = false;
}

// The report shows each gap, so the runtime writes no error for them.
export class GapsFound extends Data.TaggedError("GapsFound") {
  readonly [Runtime.errorExitCode] = 1;
  readonly [Runtime.errorReported] = false;
}
