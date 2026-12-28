import { CallerClass, type RequestBudgetLimit, type RequestBudgetStatus } from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import { defaultTrackerCooldown, IssueTrackerError } from "./issue-tracker/issue-tracker";
import { isoMillis } from "./time";

/** @effect-leakable-service */
export class RequestCaller extends Context.Service<RequestCaller, CallerClass>()(
  "@cogwork/engine/request-budget/RequestCaller",
) {}

const reserveShare = 0.1;
const minuteMillis = 60_000;
const lastHourMinutes = 60;
const providerWindowMillis = 60 * minuteMillis;

const drawsOnReserve: Readonly<Record<CallerClass, boolean>> = {
  "run-critical": true,
  "live-recheck": true,
  "trigger-poll": false,
  maintenance: false,
};

type CallerCounts = Readonly<Record<CallerClass, number>>;

const noRequests: CallerCounts = { "run-critical": 0, "live-recheck": 0, "trigger-poll": 0, maintenance: 0 };

interface CredentialBudget {
  readonly limits: ReadonlyMap<string, RequestBudgetLimit>;
  readonly heldUntilMillis: number;
  readonly sentByMinute: ReadonlyMap<number, CallerCounts>;
}

const emptyBudget: CredentialBudget = { limits: new Map(), heldUntilMillis: 0, sentByMinute: new Map() };

const minuteOf = (millis: number) => Math.floor(millis / minuteMillis);

const withinProviderWindow = (untilMillis: number, nowMillis: number) =>
  Math.min(untilMillis, nowMillis + providerWindowMillis);

export const rateLimitWait = (untilMillis: number | undefined, nowMillis: number) =>
  untilMillis !== undefined && untilMillis > nowMillis
    ? Math.ceil(withinProviderWindow(untilMillis, nowMillis)) - nowMillis
    : Duration.toMillis(defaultTrackerCooldown);

const delaySeconds = /^\d+$/;

export const retryAfterWait = (header: string | undefined) => {
  const value = header?.trim() ?? "";
  return delaySeconds.test(value)
    ? Math.min(Number(value) * 1000, providerWindowMillis)
    : Duration.toMillis(defaultTrackerCooldown);
};

const isWithinLastHour = (minute: number, nowMillis: number) =>
  minute > minuteOf(nowMillis) - lastHourMinutes;

const stopsCaller = (limit: RequestBudgetLimit, caller: CallerClass) =>
  limit.remaining === 0 || (!drawsOnReserve[caller] && limit.remaining < limit.limit * reserveShare);

const resetThatStops = (limit: RequestBudgetLimit | undefined, caller: CallerClass, nowMillis: number) =>
  limit !== undefined && limit.resetAtMillis > nowMillis && stopsCaller(limit, caller)
    ? limit.resetAtMillis
    : 0;

const stoppedUntil = (budget: CredentialBudget, resource: string, caller: CallerClass, nowMillis: number) =>
  Math.max(budget.heldUntilMillis, resetThatStops(budget.limits.get(resource), caller, nowMillis));

const withRequest = (budget: CredentialBudget, caller: CallerClass, nowMillis: number) => {
  const minute = minuteOf(nowMillis);
  const counts = budget.sentByMinute.get(minute) ?? noRequests;
  const recent = [...budget.sentByMinute].filter(([sentMinute]) => isWithinLastHour(sentMinute, nowMillis));
  return {
    ...budget,
    sentByMinute: new Map([...recent, [minute, { ...counts, [caller]: counts[caller] + 1 }]]),
  };
};

const lastHourOf = (budget: CredentialBudget, nowMillis: number) => {
  const recent = [...budget.sentByMinute].filter(([minute]) => isWithinLastHour(minute, nowMillis));
  return CallerClass.literals.map((caller) => ({
    caller,
    requests: recent.reduce((sum, [, counts]) => sum + counts[caller], 0),
  }));
};

const statusOf =
  (nowMillis: number) =>
  ([credential, budget]: readonly [string, CredentialBudget]): RequestBudgetStatus => ({
    credential,
    limits: [...budget.limits.values()],
    heldUntilMillis: budget.heldUntilMillis > nowMillis ? budget.heldUntilMillis : null,
    lastHour: lastHourOf(budget, nowMillis),
  });

interface BudgetRequest {
  readonly credential: string;
  readonly resource: string;
  readonly caller: CallerClass;
  readonly nowMillis: number;
}

const admitRequest = (
  current: ReadonlyMap<string, CredentialBudget>,
  { credential, resource, caller, nowMillis }: BudgetRequest,
) => {
  const budget = current.get(credential) ?? emptyBudget;
  const until = stoppedUntil(budget, resource, caller, nowMillis);
  const next =
    until > nowMillis ? current : new Map(current).set(credential, withRequest(budget, caller, nowMillis));
  return [until, next] as const;
};

const holdCredential = (
  current: ReadonlyMap<string, CredentialBudget>,
  credential: string,
  untilMillis: number,
) => {
  const budget = current.get(credential) ?? emptyBudget;
  const heldUntilMillis = Math.max(budget.heldUntilMillis, untilMillis);
  return [heldUntilMillis, new Map(current).set(credential, { ...budget, heldUntilMillis })] as const;
};

const budgetStopped = (credential: string, caller: CallerClass, untilMillis: number, nowMillis: number) =>
  new IssueTrackerError({
    reason: "rate-limited",
    message: `rate-limited: the request budget of ${credential} stops ${caller} requests until ${isoMillis(untilMillis)}`,
    retryAfterMillis: untilMillis - nowMillis,
    writeMayHaveCommitted: false,
  });

export const make = Effect.gen(function* () {
  const budgets = yield* Ref.make<ReadonlyMap<string, CredentialBudget>>(new Map());

  const update = (credential: string, change: (budget: CredentialBudget) => CredentialBudget) =>
    Ref.update(budgets, (current) =>
      new Map(current).set(credential, change(current.get(credential) ?? emptyBudget)),
    );

  const admit = Effect.fn("RequestBudget.admit")(function* (credential: string, resource: string) {
    const caller = yield* RequestCaller;
    const nowMillis = yield* Clock.currentTimeMillis;
    const until = yield* Ref.modify(budgets, (current) =>
      admitRequest(current, { credential, resource, caller, nowMillis }),
    );
    if (until <= nowMillis) return;
    return yield* budgetStopped(credential, caller, until, nowMillis);
  });

  const observe = Effect.fn("RequestBudget.observe")(function* (
    credential: string,
    limit: RequestBudgetLimit,
  ) {
    if (limit.remaining > limit.limit) return;
    const nowMillis = yield* Clock.currentTimeMillis;
    const resetAtMillis = withinProviderWindow(limit.resetAtMillis, nowMillis);
    yield* update(credential, (budget) => ({
      ...budget,
      limits: new Map(budget.limits).set(limit.resource, { ...limit, resetAtMillis }),
    }));
  });

  const hold = Effect.fn("RequestBudget.hold")(function* (
    credential: string,
    untilMillis: number | undefined,
  ) {
    const nowMillis = yield* Clock.currentTimeMillis;
    const heldUntilMillis = yield* Ref.modify(budgets, (current) =>
      holdCredential(current, credential, nowMillis + rateLimitWait(untilMillis, nowMillis)),
    );
    return heldUntilMillis - nowMillis;
  });

  return {
    admit,
    observe,
    hold,
    overview: Ref.get(budgets).pipe(
      Effect.zip(Clock.currentTimeMillis),
      Effect.map(([current, nowMillis]) => [...current].map(statusOf(nowMillis))),
    ),
  };
});

export type RequestBudgetService = Effect.Success<typeof make>;

export class RequestBudget extends Context.Service<RequestBudget, RequestBudgetService>()(
  "@cogwork/engine/request-budget/RequestBudget",
) {}

export const layer = Layer.effect(RequestBudget, make);
