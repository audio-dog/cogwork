import { describe, expect, it } from "vitest";

import { canGoForward } from "./history-nav";

describe("canGoForward", () => {
  it.each([
    { case: "at the newest entry", index: 2, length: 3, expected: false },
    { case: "at the oldest of entries that sit ahead", index: 0, length: 3, expected: true },
    { case: "between entries that sit ahead and behind", index: 1, length: 3, expected: true },
    { case: "for a single-entry history", index: 0, length: 1, expected: false },
  ])("is $expected $case", ({ index, length, expected }) => {
    expect(canGoForward({ index, length })).toBe(expected);
  });
});
