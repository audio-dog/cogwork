import * as Data from "effect/Data";
import * as Runtime from "effect/Runtime";

/** The script could not read a thing that it needs. This is not a gap of a row. */
export class DecisionsError extends Data.TaggedError("DecisionsError")<{ readonly message: string }> {
  readonly [Runtime.errorExitCode] = 2;
  readonly [Runtime.errorReported] = false;
}

/** The report shows the gaps, so the runtime writes no error for them. */
export class GapsFound extends Data.TaggedError("GapsFound")<{ readonly count: number }> {
  readonly [Runtime.errorExitCode] = 1;
  readonly [Runtime.errorReported] = false;
}
