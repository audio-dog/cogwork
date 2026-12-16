import * as Schema from "effect/Schema";

import { pullNumbers } from "./trigger-to-run-rules";

const Pull = Schema.Literals(pullNumbers);
const StepSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("fail"), pull: Pull }),
  Schema.Struct({ kind: Schema.Literal("pass"), pull: Pull }),
  Schema.Struct({ kind: Schema.Literal("push"), pull: Pull }),
  Schema.Struct({
    kind: Schema.Literal("end"),
    pull: Pull,
    outcome: Schema.Literals(["done", "failed"]),
    releaseFails: Schema.Boolean,
  }),
  Schema.Struct({ kind: Schema.Literal("heartbeat") }),
  Schema.Struct({
    kind: Schema.Literal("wait"),
    minutes: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 3 })),
  }),
]);
export const HistorySchema = Schema.Array(StepSchema).check(Schema.isMaxLength(14));
