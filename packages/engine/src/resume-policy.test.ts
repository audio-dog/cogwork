import { assert, describe, it } from "@effect/vitest";

import { decideResume, ResumeDecision, type ResumeInputs, type ResumeReason } from "./resume-policy";

const handle = "cursor-session-1";

const opaque = (over: Partial<ResumeInputs> = {}) =>
  ({
    sessionKind: "opaque-handle",
    handle,
    lastRunStartedAtMillis: 1_000,
    lastRunTotalTokens: 100,
    now: 2_000,
    worktreeRecreated: false,
    fresh: false,
    maxAgeMillis: 10_000,
    maxTokens: 1_000,
    ...over,
  }) satisfies ResumeInputs;

const owned = (over: Partial<ResumeInputs> = {}) =>
  opaque({ sessionKind: "owned-transcript", handle: null, ...over });

const fresh = (reason: ResumeReason) => ResumeDecision.Fresh({ kind: "fresh", reason });

describe("decideResume", () => {
  describe("opaque-handle", () => {
    it("ignores age when no age limit is configured", () => {
      assert.isTrue(
        ResumeDecision.$is("Resume")(decideResume(opaque({ now: 1_000_000, maxAgeMillis: null }))),
      );
    });

    it("cannot apply the token limit when usage is unavailable", () => {
      assert.isTrue(ResumeDecision.$is("Resume")(decideResume(opaque({ lastRunTotalTokens: null }))));
    });
  });

  describe("owned-transcript", () => {
    it("still starts fresh when the newest human comment asked for it", () => {
      assert.deepStrictEqual(decideResume(owned({ fresh: true })), fresh("fresh-requested"));
    });

    it("still starts fresh when the worktree was recreated", () => {
      assert.deepStrictEqual(decideResume(owned({ worktreeRecreated: true })), fresh("worktree-recreated"));
    });
  });
});
