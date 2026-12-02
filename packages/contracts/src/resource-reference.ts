import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./base-schemas";

export class ResourceReference extends Schema.Class<ResourceReference, { readonly brand: unique symbol }>(
  "ResourceReference",
)({
  system: Schema.Literal("notion"),
  id: TrimmedNonEmptyString,
  url: TrimmedNonEmptyString,
  anchor: Schema.optionalKey(TrimmedNonEmptyString),
}) {}
