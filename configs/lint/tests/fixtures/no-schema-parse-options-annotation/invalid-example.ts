import { Schema } from "effect";

export const Document = Schema.Struct({ name: Schema.String }).annotate({
  parseOptions: { onExcessProperty: "error" },
});

export const Edit = Schema.Struct({ name: Schema.String }).pipe(
  Schema.annotate({ ["parseOptions"]: { onExcessProperty: "error" } }),
);

export const Encoded = Schema.String.annotateEncoded({ parseOptions: { onExcessProperty: "error" } });
