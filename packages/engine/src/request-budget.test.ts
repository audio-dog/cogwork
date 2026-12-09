import { assert, describe, it } from "@effect/vitest";

import { retryAfterWait } from "./request-budget";

const defaultCooldownMillis = 60_000;

const waits: ReadonlyArray<readonly [string | undefined, number]> = [
  ["30", 30_000],
  [" 30 ", 30_000],
  ["0", 0],
  ["86400000", 3_600_000],
  [undefined, defaultCooldownMillis],
  ["", defaultCooldownMillis],
  ["0.0005", defaultCooldownMillis],
  ["1.5", defaultCooldownMillis],
  ["1e306", defaultCooldownMillis],
  ["-5", defaultCooldownMillis],
  ["abc", defaultCooldownMillis],
  ["Wed, 21 Oct 2026 07:28:00 GMT", defaultCooldownMillis],
];

describe("retryAfterWait", () => {
  it.each(waits)("reads retry-after %j as a wait of %d ms", (header, millis) => {
    assert.strictEqual(retryAfterWait(header), millis);
  });
});
