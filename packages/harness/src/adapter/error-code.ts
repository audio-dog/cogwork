import * as Schema from "effect/Schema";

export const RunErrorCode = Schema.Literals([
  "provider-error",
  "usage-limit",
  "rate-limit",
  "sign-in",
  "transport",
  "process-ended",
  "unsupported-version",
  "stopped",
]);
export type RunErrorCode = typeof RunErrorCode.Type;
