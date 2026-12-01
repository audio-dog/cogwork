import { Schema } from "effect";
import * as Rpc from "effect/rpc/Rpc";

export const Document = Schema.Struct({ name: Schema.String }).annotate({ title: "Document" });

export const decodeDocument = Schema.decodeUnknownEffect(Document, { onExcessProperty: "error" });

export const CreateDocument = Rpc.make("CreateDocument", {
  payload: { document: Document },
}).annotate(Rpc.ParseOptions, { onExcessProperty: "error" });
