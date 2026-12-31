import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "../base-schemas";

export const ThreadId = TrimmedNonEmptyString.pipe(Schema.brand("ThreadId"));
export type ThreadId = typeof ThreadId.Type;

export const ThreadCursor = TrimmedNonEmptyString.pipe(Schema.brand("ThreadCursor"));
export type ThreadCursor = typeof ThreadCursor.Type;

export const ThreadEvent = Schema.Struct({
  cursor: ThreadCursor,
  threadId: ThreadId,
  operationId: Schema.String,
  chunk: Schema.StructWithRest(Schema.Struct({ type: Schema.String }), [
    Schema.Record(Schema.String, Schema.Unknown),
  ]),
});
export type ThreadEvent = typeof ThreadEvent.Type;
