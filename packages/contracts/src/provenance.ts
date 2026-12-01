import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./base-schemas";

export class ContentRevision extends Schema.TaggedClass<ContentRevision, { readonly brand: unique symbol }>()(
  "ContentRevision",
  {
    source: TrimmedNonEmptyString,
    revision: TrimmedNonEmptyString,
  },
) {}

export class DeclaredVersion extends Schema.TaggedClass<DeclaredVersion, { readonly brand: unique symbol }>()(
  "DeclaredVersion",
  {
    source: TrimmedNonEmptyString,
    version: TrimmedNonEmptyString,
  },
) {}

export const ProvenanceStamp = Schema.Union([ContentRevision, DeclaredVersion]);
export type ProvenanceStamp = typeof ProvenanceStamp.Type;
