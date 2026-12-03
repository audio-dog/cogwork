import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString } from "./base-schemas";

export const ResourceSystem = Schema.Literals(["notion", "magic-patterns"]);
export type ResourceSystem = typeof ResourceSystem.Type;

export class ResourceReference extends Schema.Class<ResourceReference, { readonly brand: unique symbol }>(
  "ResourceReference",
)({
  system: ResourceSystem,
  id: TrimmedNonEmptyString,
  url: TrimmedNonEmptyString,
  anchor: Schema.optionalKey(TrimmedNonEmptyString),
}) {}
