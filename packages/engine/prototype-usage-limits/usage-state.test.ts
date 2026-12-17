// PROTOTYPE for issue 1748, not for main.
//
//   node --test usage-state.test.ts
//
// The first group has the cases of `packages/shared/src/usageLimits.test.ts`
// of t3code (at 61ee644f) that apply to the usage state. The second group has
// the cases of the ticket. The third group has the output that ran against
// the real Harnesses on 2026-12-17.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  type ClaudeRateLimitInfo,
  type ClaudeUsage,
  type CodexRateLimits,
  type CursorUsage,
  claudeLimits,
  claudeLimitStop,
  codexLimits,
  codexLimitStop,
  cursorLimits,
  cursorLimitStop,
  cursorModelFamily,
} from "./harness-limits.ts";
import { type AccountLimits, type UsageWindow, usageState } from "./usage-state.ts";

const now = Date.parse("2026-09-03T12:00:00.000Z");
const hour = 60 * 60 * 1000;
const checkedAt = now - hour;

const fiveHour: UsageWindow = { id: "five_hour", usedPercent: 40, resetsAt: now + 2 * hour, family: null };
const known = (...windows: ReadonlyArray<UsageWindow>): AccountLimits => ({
  _tag: "Known",
  checkedAt,
  windows,
});
const base = { modelFamily: null, lastLimitStop: null, lastTurnCompletedAt: null, now };
const noUsageLeft = (until: number) => ({ _tag: "NoUsageLeft", until });

describe("the cases of t3code that apply", () => {
  it("has usage when no window is full", () => {
    assert.deepEqual(usageState({ ...base, limits: known(fiveHour) }), { _tag: "HasUsage" });
  });

  it("has no usage left when a window is full (exhausted default)", () => {
    const state = usageState({ ...base, limits: known({ ...fiveHour, usedPercent: 100 }) });
    assert.deepEqual(state, noUsageLeft(now + 2 * hour));
  });

  it("has usage after the reset time of a full window (expired window)", () => {
    const state = usageState({
      ...base,
      limits: known({ ...fiveHour, usedPercent: 100 }),
      now: now + 12 * hour,
    });
    assert.deepEqual(state, { _tag: "HasUsage" });
  });

  // The three Cursor cases of t3code are in "Cursor, the windows of the t3code test" below,
  // because they need the translation of the Cursor read.
});

describe("the cases of the ticket", () => {
  const weeklyOpus: UsageWindow = {
    id: "seven_day_opus",
    usedPercent: 100,
    resetsAt: now + 48 * hour,
    family: "opus",
  };

  it("applies a window for one model family to that family only", () => {
    const limits = known(fiveHour, weeklyOpus);
    assert.deepEqual(usageState({ ...base, limits, modelFamily: "opus" }), noUsageLeft(now + 48 * hour));
    assert.deepEqual(usageState({ ...base, limits, modelFamily: "sonnet" }), { _tag: "HasUsage" });
    assert.deepEqual(usageState({ ...base, limits, modelFamily: null }), { _tag: "HasUsage" });
  });

  it("is not known for an account with an API key, with or without a limit stop that passed", () => {
    assert.deepEqual(usageState({ ...base, limits: { _tag: "NotKnown" } }), { _tag: "NotKnown" });
  });

  it("does not keep a limit stop that has no reset time", () => {
    const lastLimitStop = { at: now - 60_000, resetsAt: null, family: null };
    assert.deepEqual(usageState({ ...base, limits: { _tag: "NotKnown" }, lastLimitStop }), {
      _tag: "NotKnown",
    });
    assert.deepEqual(usageState({ ...base, limits: known(fiveHour), lastLimitStop }), { _tag: "NotKnown" });
  });

  it("keeps a limit stop until its reset time, also when the read is not known", () => {
    const lastLimitStop = { at: now - 60_000, resetsAt: now + 3 * hour, family: null };
    assert.deepEqual(
      usageState({ ...base, limits: { _tag: "NotKnown" }, lastLimitStop }),
      noUsageLeft(now + 3 * hour),
    );
    assert.deepEqual(
      usageState({ ...base, limits: known(fiveHour), lastLimitStop }),
      noUsageLeft(now + 3 * hour),
    );
  });

  it("ends a limit stop at a reset time that passed", () => {
    const lastLimitStop = { at: now - 6 * hour, resetsAt: now - hour, family: null };
    assert.deepEqual(usageState({ ...base, limits: known(fiveHour), lastLimitStop }), { _tag: "HasUsage" });
    assert.deepEqual(usageState({ ...base, limits: { _tag: "NotKnown" }, lastLimitStop }), {
      _tag: "NotKnown",
    });
  });

  it("ends a limit stop when a later check reads usage", () => {
    const lastLimitStop = { at: checkedAt - 60_000, resetsAt: now + 3 * hour, family: null };
    assert.deepEqual(usageState({ ...base, limits: known(fiveHour), lastLimitStop }), { _tag: "HasUsage" });
  });

  it("ends a limit stop and a full window when a later turn completes", () => {
    const lastLimitStop = { at: now - 30 * 60_000, resetsAt: now + 3 * hour, family: null };
    const limits = known({ ...fiveHour, usedPercent: 100 });
    const state = usageState({ ...base, limits, lastLimitStop, lastTurnCompletedAt: now - 60_000 });
    assert.deepEqual(state, { _tag: "HasUsage" });
  });

  it("applies a limit stop for one model family to that family only", () => {
    const lastLimitStop = { at: now - 60_000, resetsAt: now + 48 * hour, family: "opus" };
    const limits = known(fiveHour);
    assert.deepEqual(
      usageState({ ...base, limits, lastLimitStop, modelFamily: "opus" }),
      noUsageLeft(now + 48 * hour),
    );
    assert.deepEqual(usageState({ ...base, limits, lastLimitStop, modelFamily: "sonnet" }), {
      _tag: "HasUsage",
    });
  });

  it("gives the last reset time when two windows are full", () => {
    const weekly: UsageWindow = {
      id: "seven_day",
      usedPercent: 100,
      resetsAt: now + 72 * hour,
      family: null,
    };
    const state = usageState({ ...base, limits: known({ ...fiveHour, usedPercent: 100 }, weekly) });
    assert.deepEqual(state, noUsageLeft(now + 72 * hour));
  });
});

describe("the output of the real Harnesses", () => {
  const evidence = (name: string) =>
    JSON.parse(readFileSync(new URL(`./evidence/${name}.json`, import.meta.url), "utf8"));
  const stepOf = (report: { steps: ReadonlyArray<{ name: string; value: unknown }> }, name: string) =>
    report.steps.find((step) => step.name === name)?.value;
  const ran = Date.parse("2026-12-17T18:50:00.000Z");
  const atRun = { ...base, now: ran };

  it("Claude Code, a gateway token and an API key: not known", () => {
    for (const name of ["claude-usage-read-user-settings-lean", "claude-usage-read-api-key-not-valid"]) {
      const usage = stepOf(evidence(name), "get_usage, first") as ClaudeUsage;
      assert.deepEqual(usageState({ ...atRun, limits: claudeLimits(usage, ran) }), { _tag: "NotKnown" });
    }
  });

  it("Claude Code, an Enterprise account at its spend limit: not known from the read, and no usage left from the stop", () => {
    const turn = evidence("claude-turn-keychain-sign-in");
    const limits = claudeLimits(turn.usageBefore as ClaudeUsage, ran);
    assert.deepEqual(limits, {
      _tag: "Known",
      checkedAt: ran,
      windows: [{ id: "extra_usage", family: null, usedPercent: 100, resetsAt: null }],
    });
    assert.deepEqual(usageState({ ...atRun, limits }), { _tag: "NotKnown" });

    const event = turn.messages.find((message: { type: string }) => message.type === "rate_limit_event");
    const lastLimitStop = claudeLimitStop(event.rate_limit_info as ClaudeRateLimitInfo, ran + 1000);
    const afterStop = { ...atRun, now: ran + 2000, lastLimitStop };
    const firstOfJanuary = Date.parse("2027-01-01T00:00:00.000Z");
    assert.deepEqual(usageState({ ...afterStop, limits }), noUsageLeft(firstOfJanuary));
    // The check after the stop reads the same full limit, so the stop stays.
    const later = claudeLimits(turn.usageAfter as ClaudeUsage, ran + 1500);
    assert.deepEqual(usageState({ ...afterStop, limits: later }), noUsageLeft(firstOfJanuary));
  });

  it("Codex, a ChatGPT sign-in: has usage", () => {
    const read = stepOf(
      evidence("codex-rate-limits-read-host-login"),
      "account/rateLimits/read, first",
    ) as CodexRateLimits;
    assert.deepEqual(usageState({ ...atRun, limits: codexLimits(read, true, ran) }), { _tag: "HasUsage" });
  });

  it("Codex, a model provider that does not use the ChatGPT sign-in, and a failed read: not known", () => {
    const read = stepOf(
      evidence("codex-rate-limits-read-host-login"),
      "account/rateLimits/read, first",
    ) as CodexRateLimits;
    assert.deepEqual(usageState({ ...atRun, limits: codexLimits(read, false, ran) }), { _tag: "NotKnown" });
    assert.equal(
      stepOf(evidence("codex-rate-limits-read-api-key-not-valid"), "account/rateLimits/read, first"),
      undefined,
    );
    assert.deepEqual(usageState({ ...atRun, limits: codexLimits(null, true, ran) }), { _tag: "NotKnown" });
  });

  it("Cursor, an account whose read has no plan usage: not known", () => {
    const usage = evidence("cursor-usage-read-browser").usageFirst.body as CursorUsage;
    assert.deepEqual(usageState({ ...atRun, limits: cursorLimits(usage, ran) }), { _tag: "NotKnown" });
  });

  it("Cursor, the windows of the t3code test: a model of Cursor stops only when the two windows are full", () => {
    const reset = ran + 24 * hour;
    const state = (planUsage: CursorUsage["planUsage"], model: string) =>
      usageState({
        ...atRun,
        limits: cursorLimits({ billingCycleEnd: String(reset), planUsage }, ran),
        modelFamily: cursorModelFamily(model),
      });
    assert.deepEqual(state({ autoPercentUsed: 100, apiPercentUsed: 20 }, "claude-opus-5-5"), {
      _tag: "HasUsage",
    });
    assert.deepEqual(state({ autoPercentUsed: 100, apiPercentUsed: 20 }, "composer-2.5"), {
      _tag: "HasUsage",
    });
    assert.deepEqual(
      state({ autoPercentUsed: 100, apiPercentUsed: 100 }, "composer-2.5"),
      noUsageLeft(reset),
    );
    assert.deepEqual(
      state({ autoPercentUsed: 20, apiPercentUsed: 100 }, "claude-opus-5-5"),
      noUsageLeft(reset),
    );
    assert.deepEqual(state({ autoPercentUsed: 20, apiPercentUsed: 100 }, "composer-2.5"), {
      _tag: "HasUsage",
    });
  });
});

describe("the limit stop of each fixture for a fake CLI", () => {
  const fixtureLines = (name: string) =>
    readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
  const stopAt = now - 1000;
  const afterStop = { ...base, limits: { _tag: "NotKnown" } as const };

  it("Claude Code: the recorded `rate_limit_event` gives the reset time", () => {
    const event = fixtureLines("claude-usage-limit-stop.ndjson").find(
      (line) => line.type === "rate_limit_event",
    );
    const lastLimitStop = claudeLimitStop(event.rate_limit_info, stopAt);
    const state = usageState({ ...afterStop, lastLimitStop });
    assert.deepEqual(state, noUsageLeft(Date.parse("2027-01-01T00:00:00.000Z")));
  });

  it("Claude Code: a `rejected` event is no limit stop while extra usage pays", () => {
    const info = {
      status: "rejected",
      rateLimitType: "five_hour",
      resetsAt: 1,
      isUsingOverage: true,
    } as const;
    assert.equal(claudeLimitStop(info, stopAt), null);
  });

  it("Codex: the snapshot before the error gives the reset time", () => {
    const lines = fixtureLines("codex-usage-limit-stop.ndjson");
    const snapshot = lines.find((line) => line.method === "account/rateLimits/updated").params.rateLimits;
    const stopNow = 1797532801_000;
    const state = usageState({
      ...afterStop,
      now: stopNow,
      lastLimitStop: codexLimitStop(snapshot, stopNow - 1),
    });
    assert.deepEqual(state, noUsageLeft(1797547020_000));
  });

  it("Codex: with no snapshot the stop has no reset time, so the state is not kept", () => {
    assert.deepEqual(usageState({ ...afterStop, lastLimitStop: codexLimitStop(null, stopAt) }), {
      _tag: "NotKnown",
    });
  });

  it("Cursor: the stop has no reset time, and the read after it gives one", () => {
    const fixture = JSON.parse(
      readFileSync(new URL("./fixtures/cursor-usage-limit-stop.json", import.meta.url), "utf8"),
    );
    const lastLimitStop = cursorLimitStop(fixture.wait.error, stopAt);
    assert.deepEqual(lastLimitStop, { at: stopAt, resetsAt: null, family: null });
    assert.deepEqual(usageState({ ...afterStop, lastLimitStop }), { _tag: "NotKnown" });
    const cycleEnd = now + 240 * hour;
    const read = cursorLimits(
      { billingCycleEnd: String(cycleEnd), planUsage: { autoPercentUsed: 100, apiPercentUsed: 100 } },
      now,
    );
    const state = usageState({
      ...base,
      limits: read,
      lastLimitStop,
      modelFamily: cursorModelFamily("claude-opus-5-5"),
    });
    assert.deepEqual(state, noUsageLeft(cycleEnd));
    assert.equal(cursorLimitStop({ code: "MODEL_BLOCKED" }, stopAt), null);
  });
});

describe("a decision that is different from t3code", () => {
  it("does not keep a full window that has no reset time (t3code: `treats an unknown reset as exhausted`)", () => {
    const state = usageState({ ...base, limits: known({ ...fiveHour, usedPercent: 100, resetsAt: null }) });
    assert.deepEqual(state, { _tag: "NotKnown" });
  });
});
