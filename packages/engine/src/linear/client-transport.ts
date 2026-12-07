import { LinearClient as LinearSdk, parseLinearError } from "@linear/sdk";
import * as Clock from "effect/Clock";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import type * as Schema from "effect/Schema";

import type { Credential, CredentialAccount, CredentialStoreService } from "../credential-store";
import { defaultTrackerCooldown, IssueTrackerError } from "../issue-tracker";
import { RequestBudget } from "../request-budget";
import {
  fromSdkFailure,
  isTransient,
  nonRetryableFailure,
  transientBackoff,
  unavailable,
  withTransientAttemptDeadline,
} from "./client-errors";

export interface LinearAccountRef {
  readonly account: CredentialAccount;
}

// The whole workspace reads through one Linear credential, so every team ref carries the same
// account; the team key alone routes writes, decoupled from which credential fetches them.
export interface LinearTeamRef extends LinearAccountRef {
  readonly team: string;
}

// Linear's request budget is per user and shared across every key that user owns, so every workspace
// reading through the same token has to back off together.
export const rateLimitScopeOf = (tokenEnv: string) => `linear:${tokenEnv}`;

export const requireSuccess = (operation: string, payload: { readonly success: boolean }) =>
  payload.success ? Effect.void : Effect.fail(unavailable(`Linear ${operation} failed`));

// A Linear API key authenticates as itself; an OAuth token is a bearer credential and has to reach
// the SDK as `accessToken` or it is sent without the `Bearer` prefix.
const sdkOptions = (credential: Credential, signal: AbortSignal) =>
  credential.source === "env" || credential.source === "stored-key"
    ? { apiKey: Redacted.value(credential.token), signal }
    : { accessToken: Redacted.value(credential.token), signal };

export const verifyCredential = Effect.fn("linear.verifyCredential")(function* (credential: Credential) {
  const nowMillis = yield* Clock.currentTimeMillis;
  yield* withTransientAttemptDeadline(
    Effect.tryPromise({
      try: (signal) => new LinearSdk(sdkOptions(credential, signal)).viewer,
      catch: (cause) => fromSdkFailure(cause, nowMillis),
    }),
  ).pipe(Effect.mapError((failure) => failure.error));
});

export type GraphQlVariables = Readonly<Record<string, Schema.Json>>;

const requestsResource = "requests";

const headerNumber = (headers: Headers | undefined, name: string) => {
  const value = Number(headers?.get(name) ?? Number.NaN);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
};

const requestLimitOf = (headers: Headers | undefined) =>
  Option.all({
    limit: Option.fromNullishOr(headerNumber(headers, "x-ratelimit-requests-limit")),
    remaining: Option.fromNullishOr(headerNumber(headers, "x-ratelimit-requests-remaining")),
    resetAtMillis: Option.fromNullishOr(headerNumber(headers, "x-ratelimit-requests-reset")),
  }).pipe(Option.map((limit) => ({ resource: requestsResource, ...limit })));

export const make = Effect.fn("linear.client.makeTransport")(function* (credentials: CredentialStoreService) {
  const budget = yield* RequestBudget;

  const budgetKeyOf = (ref: LinearAccountRef) => rateLimitScopeOf(ref.account.tokenEnv);

  const admit = (ref: LinearAccountRef) => budget.admit(budgetKeyOf(ref), requestsResource);

  const noteRateLimit = (ref: LinearAccountRef, nowMillis: number, error: IssueTrackerError) =>
    budget.hold(
      budgetKeyOf(ref),
      nowMillis + (error.retryAfterMillis ?? Duration.toMillis(defaultTrackerCooldown)),
    );

  const observeLimit = (ref: LinearAccountRef, headers: Headers | undefined) =>
    Option.match(requestLimitOf(headers), {
      onNone: () => Effect.void,
      onSome: (limit) => budget.observe(budgetKeyOf(ref), limit),
    });

  // Client credentials have no refresh token, so local invalidation mints a replacement. Reconcile
  // also revokes the connection so operators can see and repair the rejected credential.
  const noteFailure = (ref: LinearAccountRef, nowMillis: number, error: IssueTrackerError) => {
    if (error.reason === "rate-limited") return noteRateLimit(ref, nowMillis, error);
    if (error.reason === "auth") return credentials.invalidate(ref.account);
    return Effect.void;
  };

  const credentialFor = (ref: LinearAccountRef) =>
    Effect.mapError(
      credentials.bearerToken(ref.account),
      (error) => new IssueTrackerError({ reason: "auth", message: error.message }),
    );

  const callWithCredential = Effect.fn("linear.callWithCredential")(function* <A>(
    ref: LinearAccountRef,
    credential: Credential,
    run: (sdk: LinearSdk) => PromiseLike<A>,
  ) {
    return yield* Effect.gen(function* () {
      yield* Effect.mapError(admit(ref), nonRetryableFailure);
      const attemptStartedAt = yield* Clock.currentTimeMillis;
      return yield* withTransientAttemptDeadline(
        Effect.tryPromise({
          try: (signal) => run(new LinearSdk(sdkOptions(credential, signal))),
          catch: (cause) => fromSdkFailure(cause, attemptStartedAt),
        }),
      ).pipe(
        Effect.tapError((failure) =>
          Effect.flatMap(Clock.currentTimeMillis, (nowMillis) => noteFailure(ref, nowMillis, failure.error)),
        ),
      );
    }).pipe(
      Effect.retry({ while: isTransient, schedule: transientBackoff, times: 3 }),
      Effect.mapError((failure) => failure.error),
    );
  });

  const call = Effect.fn("linear.call")(function* <A>(
    ref: LinearAccountRef,
    run: (sdk: LinearSdk) => PromiseLike<A>,
  ) {
    const credential = yield* credentialFor(ref);
    return yield* callWithCredential(ref, credential, run);
  });

  const callOnceWithCredential = Effect.fn("linear.callOnceWithCredential")(function* <A>(
    ref: LinearAccountRef,
    credential: Credential,
    run: (sdk: LinearSdk) => PromiseLike<A>,
  ) {
    yield* admit(ref);
    const attemptStartedAt = yield* Clock.currentTimeMillis;
    return yield* withTransientAttemptDeadline(
      Effect.tryPromise({
        try: (signal) => run(new LinearSdk(sdkOptions(credential, signal))),
        catch: (cause) => fromSdkFailure(cause, attemptStartedAt),
      }),
    ).pipe(
      Effect.mapError((failure) => failure.error),
      Effect.tapError((error) =>
        Effect.flatMap(Clock.currentTimeMillis, (nowMillis) => noteFailure(ref, nowMillis, error)),
      ),
    );
  });

  const callOnce = Effect.fn("linear.callOnce")(function* <A>(
    ref: LinearAccountRef,
    run: (sdk: LinearSdk) => PromiseLike<A>,
  ) {
    const credential = yield* credentialFor(ref);
    return yield* callOnceWithCredential(ref, credential, run);
  });

  // The SDK fetches nested models lazily, so typed reads cost two extra requests per issue; observe
  // only stays inside Linear's rate limit while these reads stay single documents.
  const rawData = Effect.fn("linear.rawRequest")(function* (
    ref: LinearAccountRef,
    document: string,
    variables: GraphQlVariables,
  ) {
    const response = yield* call(ref, (sdk) =>
      sdk.client
        .rawRequest<Schema.Json, GraphQlVariables>(document, variables)
        .catch((cause) => Promise.reject(parseLinearError(cause))),
    );
    yield* observeLimit(ref, response.headers);
    if (response.data === undefined) {
      return yield* unavailable("Linear response missing data");
    }
    return response.data;
  });

  return { credentialFor, callWithCredential, call, callOnce, rawData };
});

export type LinearTransport = Effect.Success<ReturnType<typeof make>>;
