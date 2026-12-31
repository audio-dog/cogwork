import * as Clock from "effect/Clock";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import { IssueTrackerError } from "./issue-tracker/issue-tracker";
import { isoMillis } from "./time";

export type PublicationStep =
  | "input"
  | "base"
  | "find"
  | "author"
  | "lease"
  | "push"
  | "open"
  | "retarget"
  | "unstack"
  | "stack"
  | "comment"
  | "record";

export class PublicationFailed extends Data.TaggedError("PublicationFailed")<{
  readonly step: PublicationStep;
  readonly reason: string;
  readonly retryAfterMillis?: number;
}> {}

const retryAfterOf = (error: { readonly message: string }) =>
  Schema.is(IssueTrackerError)(error) && error.reason === "rate-limited" ? error.retryAfterMillis : undefined;

export const failedAt = (step: PublicationStep) => (error: { readonly message: string }) =>
  new PublicationFailed({ step, reason: error.message, retryAfterMillis: retryAfterOf(error) });

export type Reached = Ref.Ref<ReadonlyArray<PublicationStep>>;

export const reach = (reached: Reached, step: PublicationStep) =>
  Ref.update(reached, (steps) => [...steps, step]);

export const withFailureAsData = <A, R>(
  publication: (reached: Reached) => Effect.Effect<A, PublicationFailed, R>,
) =>
  Effect.gen(function* () {
    const reached = yield* Ref.make<ReadonlyArray<PublicationStep>>([]);
    return yield* publication(reached).pipe(
      Effect.catchTag("PublicationFailed", (failure) => failureData(failure, reached)),
    );
  });

const failureData = Effect.fn("PullRequestPublication.failureData")(function* (
  { step, reason, retryAfterMillis }: PublicationFailed,
  reached: Reached,
) {
  const steps = yield* Ref.get(reached);
  if (retryAfterMillis === undefined) return { status: "failed" as const, step, reason, reached: steps };
  const nowMillis = yield* Clock.currentTimeMillis;
  return {
    status: "rate-limited" as const,
    step,
    reason,
    retryAt: isoMillis(nowMillis + retryAfterMillis),
    reached: steps,
  };
});
