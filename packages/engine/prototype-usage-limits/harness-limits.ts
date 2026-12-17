// PROTOTYPE for issue 1748, not for main.
//
// The translation of the limit read and of the limit signal of each Harness to
// the input of `usageState`. Each function is pure. The adapter of a Harness
// owns its translation, because only it knows the names of its windows.
import type { AccountLimits, LimitStop, UsageWindow } from "./usage-state.ts";

const notKnown: AccountLimits = { _tag: "NotKnown" };

const familyToken = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "_");

/** The family of the list that the model id holds, as t3code `windowLimitsModel` matches it. */
export const modelFamilyOf = (model: string, families: ReadonlyArray<string>) =>
  families.find((family) => familyToken(model).includes(family)) ?? null;

// --- Claude Code -----------------------------------------------------------

type ClaudeWindow =
  | { readonly utilization: number | null; readonly resets_at: string | null }
  | null
  | undefined;

/** The part of `SDKControlGetUsageResponse` (Claude Agent SDK 0.3.349) that the translation reads. */
export type ClaudeUsage = {
  readonly rate_limits_available: boolean;
  readonly rate_limits: {
    readonly five_hour?: ClaudeWindow;
    readonly seven_day?: ClaudeWindow;
    readonly seven_day_opus?: ClaudeWindow;
    readonly seven_day_sonnet?: ClaudeWindow;
    readonly model_scoped?: ReadonlyArray<{
      readonly display_name: string;
      readonly utilization: number | null;
      readonly resets_at: string | null;
    }>;
    readonly extra_usage?: { readonly is_enabled: boolean; readonly utilization: number | null } | null;
  } | null;
};

const claudeWindow = (id: string, family: string | null, window: ClaudeWindow): ReadonlyArray<UsageWindow> =>
  window
    ? [
        {
          id,
          family,
          usedPercent: window.utilization,
          resetsAt: window.resets_at === null ? null : Date.parse(window.resets_at),
        },
      ]
    : [];

/**
 * A plan window stops a turn only when extra usage cannot pay for the turn.
 * Extra usage has no reset time in the read. This rule is an inference from
 * the fields `isUsingOverage` and `overageStatus` of `rate_limit_event`.
 */
export function claudeLimits(usage: ClaudeUsage, checkedAt: number): AccountLimits {
  if (!usage.rate_limits_available || usage.rate_limits === null) return notKnown;
  const limits = usage.rate_limits;
  if (limits.extra_usage?.is_enabled === true) {
    const extraUsage = {
      id: "extra_usage",
      family: null,
      usedPercent: limits.extra_usage.utilization,
      resetsAt: null,
    };
    return { _tag: "Known", checkedAt, windows: [extraUsage] };
  }
  const windows = [
    ...claudeWindow("five_hour", null, limits.five_hour),
    ...claudeWindow("seven_day", null, limits.seven_day),
    ...claudeWindow("seven_day_opus", "opus", limits.seven_day_opus),
    ...claudeWindow("seven_day_sonnet", "sonnet", limits.seven_day_sonnet),
    ...(limits.model_scoped ?? []).flatMap((scoped) =>
      claudeWindow(`seven_day_${familyToken(scoped.display_name)}`, familyToken(scoped.display_name), scoped),
    ),
  ];
  return { _tag: "Known", checkedAt, windows };
}

/** The part of `SDKRateLimitInfo` that the translation reads. `resetsAt` is in seconds. */
export type ClaudeRateLimitInfo = {
  readonly status: "allowed" | "allowed_warning" | "rejected";
  readonly resetsAt?: number;
  readonly rateLimitType?: string;
  readonly overageStatus?: "allowed" | "allowed_warning" | "rejected";
  readonly isUsingOverage?: boolean;
  readonly overageInUse?: boolean;
};

const claudeStopFamilies: Readonly<Record<string, string>> = {
  seven_day_opus: "opus",
  seven_day_sonnet: "sonnet",
};

const claudeOveragePays = (info: ClaudeRateLimitInfo) =>
  info.overageStatus === "allowed" ||
  info.overageStatus === "allowed_warning" ||
  info.isUsingOverage === true ||
  info.overageInUse === true;

/**
 * A `rate_limit_event` is a limit stop only with the status `rejected` and
 * with no extra usage that pays for the turn (t3code `ClaudeAdapterV2.ts`).
 */
export function claudeLimitStop(info: ClaudeRateLimitInfo, at: number): LimitStop | null {
  if (info.status !== "rejected" || claudeOveragePays(info)) return null;
  return {
    at,
    resetsAt: info.resetsAt === undefined ? null : info.resetsAt * 1000,
    family: claudeStopFamilies[info.rateLimitType ?? ""] ?? null,
  };
}

// --- Codex -----------------------------------------------------------------

type CodexWindow = { readonly usedPercent: number; readonly resetsAt: number | null } | null;
type CodexSnapshot = {
  readonly limitId: string | null;
  readonly primary: CodexWindow;
  readonly secondary: CodexWindow;
};

/** The part of the result of `account/rateLimits/read` (codex 0.178.0) that the translation reads. */
export type CodexRateLimits = {
  readonly ordinaryUsageAllowed: boolean | null;
  readonly rateLimits: CodexSnapshot;
  readonly rateLimitsByLimitId: Readonly<Record<string, CodexSnapshot>> | null;
};

const codexWindow = (limitId: string, slot: string, window: CodexWindow): ReadonlyArray<UsageWindow> =>
  window
    ? [
        {
          id: `${limitId}:${slot}`,
          // The limit `codex` is for each model. Each other limit id is for the models of that id.
          family: limitId === "codex" ? null : limitId,
          usedPercent: window.usedPercent,
          resetsAt: window.resetsAt === null ? null : window.resetsAt * 1000,
        },
      ]
    : [];

/**
 * `usesChatGptSignIn` is false when the model provider of the thread does not
 * use the ChatGPT sign-in. The read then reports limits that do not apply to
 * the turns of the account.
 */
export function codexLimits(
  read: CodexRateLimits | null,
  usesChatGptSignIn: boolean,
  checkedAt: number,
): AccountLimits {
  if (read === null || !usesChatGptSignIn) return notKnown;
  const snapshots = Object.values(read.rateLimitsByLimitId ?? { codex: read.rateLimits });
  const windows = snapshots.flatMap((snapshot) => [
    ...codexWindow(snapshot.limitId ?? "codex", "primary", snapshot.primary),
    ...codexWindow(snapshot.limitId ?? "codex", "secondary", snapshot.secondary),
  ]);
  // The server says that it permits no ordinary usage, and gives no time for it.
  const refused =
    read.ordinaryUsageAllowed === false
      ? [{ id: "ordinary_usage", family: null, usedPercent: 100, resetsAt: null }]
      : [];
  return { _tag: "Known", checkedAt, windows: [...windows, ...refused] };
}

/**
 * A turn that ends with `codexErrorInfo: "usageLimitExceeded"`. The error has
 * no reset time as data. The reset time is the last one of the full windows of
 * the snapshot that came before the error, when that snapshot has one.
 */
export function codexLimitStop(snapshot: CodexSnapshot | null, at: number): LimitStop {
  const limitId = snapshot?.limitId ?? "codex";
  const resets = [snapshot?.primary, snapshot?.secondary].flatMap((window) =>
    window && window.usedPercent >= 100 && window.resetsAt !== null ? [window.resetsAt * 1000] : [],
  );
  return {
    at,
    resetsAt: resets.length === 0 ? null : Math.max(...resets),
    family: limitId === "codex" ? null : limitId,
  };
}

// --- Cursor ----------------------------------------------------------------

/** The codes of a usage limit and of a rate limit, as t3code `isCursorUsageLimitError` matches them. */
const cursorLimitCode =
  /^(?:resource_exhausted|rate_limited(?:_changeable)?|\w*_usage_limit|\w*_rate_limit(?:_exceeded)?)$/i;

/** The error of a run of the Cursor SDK that ended with `status: "error"`. It has no reset time. */
export function cursorLimitStop(error: { readonly code?: string } | undefined, at: number): LimitStop | null {
  if (error?.code === undefined || !cursorLimitCode.test(error.code)) return null;
  return { at, resetsAt: null, family: null };
}

/** The part of the response of `GetCurrentPeriodUsage` that the translation reads. */
export type CursorUsage = {
  readonly billingCycleEnd?: string | number;
  readonly planUsage?: { readonly autoPercentUsed?: number; readonly apiPercentUsed?: number };
};

/** The models of Cursor itself, as t3code `exhaustedUsageWindow` names them. */
export const cursorModelFamily = (model: string) =>
  /^(auto|default|grok|composer)/.test(model) ? "cursor" : "other";

/**
 * A model of a different vendor uses the window `apiPercentUsed`. A model of
 * Cursor stops only when `autoPercentUsed` and `apiPercentUsed` are full, so
 * its window has the smaller of the two numbers.
 */
export function cursorLimits(usage: CursorUsage, checkedAt: number): AccountLimits {
  const { autoPercentUsed, apiPercentUsed } = usage.planUsage ?? {};
  if (apiPercentUsed === undefined) return notKnown;
  const cycleEnd = Number(usage.billingCycleEnd);
  const resetsAt = cycleEnd > 0 ? cycleEnd : null;
  const other = { id: "apiPercentUsed", family: "other", usedPercent: apiPercentUsed, resetsAt };
  const own =
    autoPercentUsed === undefined
      ? []
      : [
          {
            id: "cursor_models",
            family: "cursor",
            usedPercent: Math.min(autoPercentUsed, apiPercentUsed),
            resetsAt,
          },
        ];
  return { _tag: "Known", checkedAt, windows: [other, ...own] };
}
