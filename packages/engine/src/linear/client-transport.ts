import { LinearClient, type LinearRawResponse, LinearSdk, parseLinearError } from "@linear/sdk";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import type * as Schema from "effect/Schema";

import type { Credential, CredentialAccount, CredentialStoreService } from "../connections/credential-store";
import { IssueTrackerError } from "../issue-tracker/issue-tracker";
import { RequestBudget } from "../request-budget";
import {
  fromSdkFailure,
  isTransient,
  type LinearRequestFailure,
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
      try: (signal) => new LinearClient(sdkOptions(credential, signal)).viewer,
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

const recordedData = <Data>(responses: Array<Headers | undefined>, response: LinearRawResponse<Data>) => {
  responses.push(response.headers);
  return response.data === undefined
    ? Promise.reject(new Error("Linear response missing data"))
    : Promise.resolve(response.data);
};

const observingSdk = (credential: Credential, signal: AbortSignal, responses: Array<Headers | undefined>) => {
  const { client } = new LinearClient(sdkOptions(credential, signal));
  const graphql = <Data, Variables extends Record<string, unknown>>(
    document: string,
    variables?: Variables,
  ) =>
    client
      .rawRequest<Data, Variables>(document, variables)
      .catch((cause) => Promise.reject(parseLinearError(cause)))
      .then((response) => recordedData(responses, response));
  return Object.assign(new LinearSdk(graphql), { graphql });
};

type LinearApi = ReturnType<typeof observingSdk>;

export const make = Effect.fn("linear.client.makeTransport")(function* (credentials: CredentialStoreService) {
  const budget = yield* RequestBudget;

  const budgetKeyOf = (ref: LinearAccountRef) => rateLimitScopeOf(ref.account.tokenEnv);

  const admit = (ref: LinearAccountRef) => budget.admit(budgetKeyOf(ref), requestsResource);

  const observeLimit = (ref: LinearAccountRef, headers: Headers | undefined) =>
    Option.match(requestLimitOf(headers), {
      onNone: () => Effect.void,
      onSome: (limit) => budget.observe(budgetKeyOf(ref), limit),
    });

  const observeResponses = (ref: LinearAccountRef, responses: ReadonlyArray<Headers | undefined>) =>
    Effect.forEach(responses, (headers) => observeLimit(ref, headers), { concurrency: 1, discard: true });

  // Client credentials have no refresh token, so local invalidation mints a replacement. Reconcile
  // also revokes the connection so operators can see and repair the rejected credential.
  const settleFailure = Effect.fn("linear.settleFailure")(function* (
    ref: LinearAccountRef,
    failure: LinearRequestFailure,
  ) {
    if (failure.error.reason === "rate-limited") {
      const retryAfterMillis = yield* budget.hold(budgetKeyOf(ref), failure.resumeAtMillis);
      return yield* nonRetryableFailure(
        new IssueTrackerError({ reason: "rate-limited", message: failure.error.message, retryAfterMillis }),
      );
    }
    if (failure.error.reason === "auth") yield* credentials.invalidate(ref.account);
    return yield* failure;
  });

  const credentialFor = (ref: LinearAccountRef) =>
    Effect.mapError(
      credentials.bearerToken(ref.account),
      (error) => new IssueTrackerError({ reason: "auth", message: error.message }),
    );

  const attempt = <A>(
    ref: LinearAccountRef,
    credential: Credential,
    run: (sdk: LinearApi) => PromiseLike<A>,
  ) =>
    Effect.gen(function* () {
      const attemptStartedAt = yield* Clock.currentTimeMillis;
      const responses: Array<Headers | undefined> = [];
      return yield* withTransientAttemptDeadline(
        Effect.tryPromise({
          try: (signal) => run(observingSdk(credential, signal, responses)),
          catch: (cause) => fromSdkFailure(cause, attemptStartedAt),
        }),
      ).pipe(
        Effect.ensuring(observeResponses(ref, responses)),
        Effect.catch((failure) => settleFailure(ref, failure)),
      );
    });

  const callWithCredential = Effect.fn("linear.callWithCredential")(function* <A>(
    ref: LinearAccountRef,
    credential: Credential,
    run: (sdk: LinearApi) => PromiseLike<A>,
  ) {
    return yield* Effect.gen(function* () {
      yield* Effect.mapError(admit(ref), nonRetryableFailure);
      return yield* attempt(ref, credential, run);
    }).pipe(
      Effect.retry({ while: isTransient, schedule: transientBackoff, times: 3 }),
      Effect.mapError((failure) => failure.error),
    );
  });

  const call = Effect.fn("linear.call")(function* <A>(
    ref: LinearAccountRef,
    run: (sdk: LinearApi) => PromiseLike<A>,
  ) {
    const credential = yield* credentialFor(ref);
    return yield* callWithCredential(ref, credential, run);
  });

  const callOnceWithCredential = Effect.fn("linear.callOnceWithCredential")(function* <A>(
    ref: LinearAccountRef,
    credential: Credential,
    run: (sdk: LinearApi) => PromiseLike<A>,
  ) {
    yield* admit(ref);
    return yield* attempt(ref, credential, run).pipe(Effect.mapError((failure) => failure.error));
  });

  const callOnce = Effect.fn("linear.callOnce")(function* <A>(
    ref: LinearAccountRef,
    run: (sdk: LinearApi) => PromiseLike<A>,
  ) {
    const credential = yield* credentialFor(ref);
    return yield* callOnceWithCredential(ref, credential, run);
  });

  // The SDK fetches nested models lazily, so typed reads cost two extra requests per issue.
  const rawData = Effect.fn("linear.rawRequest")(function* (
    ref: LinearAccountRef,
    document: string,
    variables: GraphQlVariables,
  ) {
    return yield* call(ref, (sdk) => sdk.graphql<Schema.Json, GraphQlVariables>(document, variables));
  });

  return { credentialFor, callWithCredential, call, callOnce, rawData };
});

export type LinearTransport = Effect.Success<ReturnType<typeof make>>;
