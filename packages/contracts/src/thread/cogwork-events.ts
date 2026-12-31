import * as Schema from "effect/Schema";

export const cogworkPlugin = "cogwork";

export const turnStoppedEvent = "turn-stopped";
export const inputTakenChunk = "cogwork.input.taken";
export const finalReplyChunk = "cogwork.reply.final";

export const CogworkThreadEvent = Schema.Union([
  Schema.Struct({
    source: Schema.tag("plugin"),
    name: Schema.tag(turnStoppedEvent),
    value: Schema.Struct({ turnId: Schema.String }),
  }),
  Schema.Struct({
    source: Schema.tag("adapter"),
    name: Schema.tag(inputTakenChunk),
    value: Schema.Struct({ inputId: Schema.String }),
  }),
  Schema.Struct({
    source: Schema.tag("adapter"),
    name: Schema.tag(finalReplyChunk),
    value: Schema.Struct({ messageId: Schema.String }),
  }),
]).pipe(Schema.toTaggedUnion("name"));
