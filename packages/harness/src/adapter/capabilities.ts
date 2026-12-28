import type * as Schema from "effect/Schema";

type CapabilityValue = Exclude<Schema.Json, false | null>;

/**
 * An adapter that does not have a capability gives no key for it. It gives a key only when the case
 * of the capability passed on the real Harness, or when a person owes the Recording of that case.
 */
export interface HarnessCapabilities {
  readonly [capability: string]: CapabilityValue | undefined;
}
