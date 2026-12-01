import * as Schema from "effect/Schema";

export class WorktreeError extends Schema.TaggedError<WorktreeError, { readonly brand: unique symbol }>()(
  "WorktreeError",
  {
    reason: Schema.Literals(["detached", "diverged", "operation-in-progress", "unsafe-branch"]),
    branch: Schema.String,
    path: Schema.optional(Schema.String),
    remote: Schema.optional(Schema.String),
    operation: Schema.optional(Schema.Literals(["merge", "rebase", "cherry-pick"])),
    unmergedPaths: Schema.optional(Schema.Array(Schema.String)),
    message: Schema.String,
    retryable: Schema.Boolean,
  },
) {}
