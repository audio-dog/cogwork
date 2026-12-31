import { type ConnectionId, connectionAccountOf, type RequestBudgetLimit } from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Config from "effect/Config";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import type * as Headers from "effect/http/Headers";
import type * as HttpClient from "effect/http/HttpClient";
import type * as HttpClientError from "effect/http/HttpClientError";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import type * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Option from "effect/Option";
import type * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";

import { CredentialStore } from "../connections/credential-store";
import { IssueTrackerError } from "../issue-tracker/issue-tracker";
import { rateLimitWait, RequestBudget, type RequestBudgetService } from "../request-budget";
import { isoMillis } from "../time";
import type { GitHubRepoRef } from "./client";
import { decodeGraphQl, graphQlData } from "./client-graphql";

const baseHeaders = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2026-03-10",
  "User-Agent": "cogwork",
};

const GitHubErrorBody = Schema.Struct({ message: Schema.String });
const decodeGitHubError = Schema.decodeUnknownOption(GitHubErrorBody);

export const unavailable = (message: string, writeMayHaveCommitted?: boolean) =>
  new IssueTrackerError({
    reason: "unavailable",
    message,
    writeMayHaveCommitted,
  });
export const toUnavailable = (error: { readonly message: string }) => unavailable(error.message);

const rateLimited = (retryAfterMillis: number, nowMillis: number) =>
  new IssueTrackerError({
    reason: "rate-limited",
    message: `GitHub rate limit exceeded; resuming after ${isoMillis(nowMillis + retryAfterMillis)}`,
    retryAfterMillis,
    writeMayHaveCommitted: false,
  });

const headerSeconds = (value: string | undefined) => {
  const parsed = value === undefined ? Number.NaN : Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
};

const rateLimitResumeAt = (headers: Headers.Headers, nowMillis: number) => {
  const retryAfter = headerSeconds(headers["retry-after"]);
  if (retryAfter !== null) return nowMillis + retryAfter * 1000;
  const reset = headers["x-ratelimit-remaining"] === "0" ? headerSeconds(headers["x-ratelimit-reset"]) : null;
  return reset === null ? undefined : reset * 1000;
};

const resourcePaths = [
  { path: "/graphql", resource: "graphql" },
  { path: "/search/", resource: "search" },
];

const resourceOf = (url: string) => {
  const pathname = URL.canParse(url) ? new URL(url).pathname : url;
  return resourcePaths.find(({ path }) => pathname.startsWith(path))?.resource ?? "core";
};

const providerLimitOf = (headers: Headers.Headers, resource: string) =>
  Option.all({
    remaining: Option.fromNullishOr(headerSeconds(headers["x-ratelimit-remaining"])),
    used: Option.fromNullishOr(headerSeconds(headers["x-ratelimit-used"])),
    reset: Option.fromNullishOr(headerSeconds(headers["x-ratelimit-reset"])),
  }).pipe(
    Option.map(({ remaining, used, reset }) => ({
      resource,
      limit: remaining + used,
      remaining,
      resetAtMillis: reset * 1000,
    })),
  );

interface ResponseLimits {
  readonly observe: (limit: RequestBudgetLimit) => Effect.Effect<void>;
  readonly hold: (untilMillis: number | undefined) => Effect.Effect<number>;
}

const unbudgeted: ResponseLimits = {
  observe: () => Effect.void,
  hold: (untilMillis) =>
    Effect.map(Clock.currentTimeMillis, (nowMillis) => rateLimitWait(untilMillis, nowMillis)),
};

const budgetLimits = (budget: RequestBudgetService, credential: string): ResponseLimits => ({
  observe: (limit) => budget.observe(credential, limit),
  hold: (untilMillis) => budget.hold(credential, untilMillis),
});

export type GitHubCredentialRef = Pick<GitHubRepoRef, "connectionId" | "tokenEnv">;

const githubCredentialOf = (repo: GitHubCredentialRef) => repo.connectionId ?? `github:${repo.tokenEnv}`;

const isTransientStatus = (status: number) => status === 408 || status === 425 || status >= 500;

const classifyGitHubError = (error: typeof GitHubErrorBody.Type) => {
  const message = error.message.toLowerCase();
  if (message.includes("secondary rate limit")) return "rate-limited";
  if (message.includes("resource not accessible")) return "permission";
  return "unknown";
};

const transientAttemptDeadline = "30 seconds";
const missingResourceStatuses = [404, 410];

const classifyForbiddenResponse = Effect.fn("github.classifyForbiddenResponse")(function* (
  response: HttpClientResponse.HttpClientResponse,
  remaining: string | undefined,
) {
  if (remaining === "0" || response.headers["retry-after"] !== undefined) return "rate-limited";
  const body = yield* response.json.pipe(
    Effect.timeoutOption(transientAttemptDeadline),
    Effect.catchTag("HttpClientError", () => Effect.succeedNone),
  );
  return Option.match(Option.flatMap(body, decodeGitHubError), {
    onNone: () => "unknown",
    onSome: classifyGitHubError,
  });
});

class GitHubAttemptError extends Data.TaggedError("GitHubAttemptError")<{
  readonly error: IssueTrackerError;
  readonly transient: boolean;
}> {}

const transientAttemptError = (message: string) =>
  new GitHubAttemptError({ error: unavailable(message), transient: true });

const permanentAttemptError = (error: IssueTrackerError) =>
  new GitHubAttemptError({ error, transient: false });

const transientBackoff = Schedule.exponential("500 millis", 2).pipe(Schedule.jittered);
const paginationDeadline = "5 minutes";
const etagCacheBudgetBytes = 32 * 1024 * 1024;
const etagEntryOverheadBytes = 512;

const withTransientAttemptDeadline = <A, R>(attempt: Effect.Effect<A, HttpClientError.HttpClientError, R>) =>
  attempt.pipe(
    Effect.catchTag("HttpClientError", (error) => Effect.fail(transientAttemptError(error.message))),
    Effect.timeoutOrElse({
      duration: transientAttemptDeadline,
      orElse: () =>
        Effect.fail(transientAttemptError(`GitHub request timed out after ${transientAttemptDeadline}`)),
    }),
  );

export const withTransientRetry = <A, R>(attempt: Effect.Effect<A, GitHubAttemptError, R>) =>
  attempt.pipe(
    Effect.retry({ while: (error) => error.transient, schedule: transientBackoff, times: 3 }),
    Effect.mapError((error) => error.error),
  );

export const withPaginationDeadline = <A, R>(operation: Effect.Effect<A, IssueTrackerError, R>) =>
  operation.pipe(
    Effect.timeoutOrElse({
      duration: paginationDeadline,
      orElse: () => Effect.fail(unavailable(`GitHub pagination timed out after ${paginationDeadline}`)),
    }),
  );

interface EtagEntry {
  readonly etag: string;
  readonly body: Schema.Json;
  readonly nextLink: string | null;
  readonly bodyBytes: number;
}

const etagEntryBytes = (path: string, entry: EtagEntry) =>
  etagEntryOverheadBytes + path.length + entry.etag.length + (entry.nextLink?.length ?? 0) + entry.bodyBytes;

interface BudgetScan {
  readonly bytes: number;
  readonly kept: Map<string, EtagEntry>;
}

const keepIfWithinBudget = (
  { bytes, kept }: BudgetScan,
  [path, entry]: readonly [string, EtagEntry],
): BudgetScan => {
  const total = bytes + etagEntryBytes(path, entry);
  return { bytes: total, kept: total > etagCacheBudgetBytes ? kept : kept.set(path, entry) };
};

const newestWithinBudget = (entries: ReadonlyMap<string, EtagEntry>) => {
  const { kept } = [...entries].reduceRight(keepIfWithinBudget, {
    bytes: 0,
    kept: new Map<string, EtagEntry>(),
  });
  return new Map([...kept].toReversed());
};

const storeEtagEntry = (entries: ReadonlyMap<string, EtagEntry>, path: string, entry: EtagEntry) => {
  const next = new Map(entries);
  next.delete(path);
  if (etagEntryBytes(path, entry) > etagCacheBudgetBytes) return next;
  return newestWithinBudget(next.set(path, entry));
};

type ConsumeResponse<A> = (
  response: HttpClientResponse.HttpClientResponse,
) => Effect.Effect<A, HttpClientError.HttpClientError>;

export const acceptResponse = () => Effect.void;

export const repoPath = (repo: GitHubRepoRef, suffix: string) =>
  `https://api.github.com/repos/${repo.owner}/${repo.name}${suffix}`;

export const githubConnectionAccount = (connectionId: ConnectionId, tokenEnv: string) => {
  const account = connectionAccountOf(connectionId);
  return {
    connectionId,
    key: connectionId,
    issueTracker: "github",
    organization: account === "default" ? null : account,
    tokenEnv,
    clientCredentials: null,
    oauthClientId: null,
  };
};

export const make = Effect.fn("github.client.makeTransport")(function* (client: HttpClient.HttpClient) {
  const credentialStore = Option.getOrNull(yield* Effect.serviceOption(CredentialStore));
  const budget = yield* RequestBudget;
  const etags = yield* Ref.make(new Map<string, EtagEntry>());

  const execute = Effect.fn("github.execute")(function* <A>(
    request: HttpClientRequest.HttpClientRequest,
    token: Redacted.Redacted<string>,
    consume: ConsumeResponse<A>,
    missingStatuses: ReadonlyArray<number> = [],
    limits: ResponseLimits = unbudgeted,
  ) {
    const now = yield* Clock.currentTimeMillis;
    const response = yield* withTransientAttemptDeadline(
      client.execute(
        HttpClientRequest.setHeaders(HttpClientRequest.bearerToken(request, token), {
          ...baseHeaders,
          Accept: request.headers.accept || baseHeaders.Accept,
        }),
      ),
    );
    const remaining = response.headers["x-ratelimit-remaining"];
    const resumeAt = rateLimitResumeAt(response.headers, now);
    const reading = providerLimitOf(response.headers, resourceOf(request.url));
    yield* Option.match(reading, { onNone: () => Effect.void, onSome: limits.observe });
    if (response.status === 401) {
      return yield* permanentAttemptError(
        new IssueTrackerError({
          reason: "auth",
          message: "GitHub authentication failed (401)",
          writeMayHaveCommitted: false,
        }),
      );
    }
    const forbidden =
      response.status === 403 ? yield* classifyForbiddenResponse(response, remaining) : "unknown";
    const throttled = response.status === 429 || forbidden === "rate-limited";
    if (throttled) {
      const onlyThisResourceExhausted =
        Option.exists(reading, (limit) => limit.remaining === 0) &&
        response.headers["retry-after"] === undefined;
      const retryAfterMillis = onlyThisResourceExhausted
        ? rateLimitWait(resumeAt, now)
        : yield* limits.hold(resumeAt);
      return yield* permanentAttemptError(rateLimited(retryAfterMillis, now));
    }
    if (isTransientStatus(response.status)) {
      return yield* transientAttemptError(`GitHub request failed (${response.status})`);
    }
    if (forbidden === "permission") {
      return yield* permanentAttemptError(
        new IssueTrackerError({
          reason: "unavailable",
          message: `GitHub request failed (${response.status})`,
          retryable: false,
          writeMayHaveCommitted: false,
        }),
      );
    }
    const idempotentDelete = request.method === "DELETE" && response.status === 404;
    const missing = missingStatuses.includes(response.status);
    if (response.status >= 400 && !idempotentDelete && !missing) {
      return yield* permanentAttemptError(unavailable(`GitHub request failed (${response.status})`, false));
    }
    return yield* withTransientAttemptDeadline(consume(response));
  });

  const credentialFor = Effect.fn("github.credentialFor")(function* (repo: GitHubRepoRef) {
    if (repo.connectionId && credentialStore) {
      const account = githubConnectionAccount(repo.connectionId, repo.tokenEnv);
      const credential = yield* credentialStore.bearerToken(account).pipe(
        Effect.mapError((error) =>
          permanentAttemptError(
            new IssueTrackerError({
              reason: error.retryable ? "unavailable" : "auth",
              message: error.message,
              writeMayHaveCommitted: false,
            }),
          ),
        ),
      );
      const forgetRefusedCliToken = (error: IssueTrackerError) => {
        const refusedCliToken = error.reason === "auth" && credential.source === "github-cli";
        return refusedCliToken ? credentialStore.invalidate(account) : Effect.void;
      };
      return { token: credential.token, forgetRefusedCliToken };
    }
    const token = yield* Effect.mapError(Config.Redacted(repo.tokenEnv), () =>
      permanentAttemptError(
        new IssueTrackerError({
          reason: "auth",
          message: `missing GitHub token in ${repo.tokenEnv}`,
          writeMayHaveCommitted: false,
        }),
      ),
    );
    return { token, forgetRefusedCliToken: () => Effect.void };
  });

  const sendWithToken = Effect.fn("github.sendWithToken")(function* <A>(
    repo: GitHubCredentialRef,
    token: Redacted.Redacted<string>,
    request: HttpClientRequest.HttpClientRequest,
    consume: ConsumeResponse<A>,
    missingStatuses: ReadonlyArray<number> = [],
  ) {
    const budgetKey = githubCredentialOf(repo);
    yield* Effect.mapError(budget.admit(budgetKey, resourceOf(request.url)), permanentAttemptError);
    return yield* execute(request, token, consume, missingStatuses, budgetLimits(budget, budgetKey));
  });

  const send = Effect.fn("github.send")(function* <A>(
    repo: GitHubRepoRef,
    request: HttpClientRequest.HttpClientRequest,
    consume: ConsumeResponse<A>,
    missingStatuses: ReadonlyArray<number> = [],
  ) {
    const { token, forgetRefusedCliToken } = yield* credentialFor(repo);
    return yield* sendWithToken(repo, token, request, consume, missingStatuses).pipe(
      Effect.tapError((error) => forgetRefusedCliToken(error.error)),
    );
  });

  const fetchJsonResponse = Effect.fn("github.fetchJsonResponse")(function* (
    repo: GitHubRepoRef,
    path: string,
  ) {
    const cached = (yield* Ref.get(etags)).get(path);
    const base = HttpClientRequest.get(path);
    const request = cached ? HttpClientRequest.setHeader(base, "if-none-match", cached.etag) : base;
    const response = yield* withTransientRetry(
      send(repo, request, (response) =>
        Effect.gen(function* () {
          if (response.status === 304 && cached) return cached;
          const [buffer, body] = yield* Effect.zip(response.arrayBuffer, response.json);
          return {
            etag: response.headers.etag,
            body,
            nextLink: response.headers.link ?? null,
            bodyBytes: buffer.byteLength,
          };
        }),
      ),
    );
    const etag = response.etag;
    if (etag !== undefined) {
      yield* Ref.update(etags, (entries) => storeEtagEntry(entries, path, { ...response, etag }));
    }
    return { body: response.body, nextLink: response.nextLink };
  });

  const fetchJson = Effect.fn("github.fetchJson")(function* (repo: GitHubRepoRef, path: string) {
    return (yield* fetchJsonResponse(repo, path)).body;
  });

  const fetchUncachedJsonResponse = Effect.fn("github.fetchUncachedJsonResponse")(function* (
    repo: GitHubRepoRef,
    path: string,
  ) {
    return yield* withTransientRetry(
      send(repo, HttpClientRequest.get(path), (response) =>
        Effect.map(response.json, (body) => ({ body, nextLink: response.headers.link ?? null })),
      ),
    );
  });

  const fetchJsonIfPresent = Effect.fn("github.fetchJsonIfPresent")(function* (
    repo: GitHubRepoRef,
    path: string,
  ) {
    return yield* withTransientRetry(
      send(
        repo,
        HttpClientRequest.get(path),
        (response) =>
          missingResourceStatuses.includes(response.status)
            ? Effect.succeedNone
            : Effect.asSome(response.json),
        missingResourceStatuses,
      ),
    );
  });

  const nextLinkPage = Effect.fn("github.nextLinkPage")(function* (
    link: string,
    expectedPath: string,
    canonicalPath: RegExp,
    label: string,
  ) {
    const candidateUrl = /^<([^>]+)>/.exec(link.trim())?.[1];
    const url = candidateUrl && URL.canParse(candidateUrl) ? new URL(candidateUrl) : null;
    const page = url?.searchParams.get("page") ?? "";
    const validLink =
      url?.origin === "https://api.github.com" &&
      (url.pathname === expectedPath || canonicalPath.test(url.pathname)) &&
      /^[1-9]\d*$/.test(page);
    if (!validLink) return yield* unavailable(`GitHub ${label} pagination returned an invalid next link`);
    return page;
  });

  const linkedPageNumber = Effect.fn("github.linkedPageNumber")(function* (
    header: string | undefined,
    expectedPath: string,
    canonicalPath: RegExp,
    label: string,
  ) {
    const link = header?.split(",").find((part) => part.includes('rel="next"'));
    return link ? yield* nextLinkPage(link, expectedPath, canonicalPath, label) : null;
  });

  const sendJson = Effect.fn("github.sendJson")(function* (
    repo: GitHubRepoRef,
    request: HttpClientRequest.HttpClientRequest,
    body: Schema.Json,
  ) {
    const withBody = yield* Effect.mapError(HttpClientRequest.bodyJson(request, body), toUnavailable);
    yield* withTransientRetry(send(repo, withBody, acceptResponse));
  });

  const sendAcceptedJsonOnce = Effect.fn("github.sendAcceptedJsonOnce")(function* (
    repo: GitHubRepoRef,
    request: HttpClientRequest.HttpClientRequest,
    body: Schema.Json,
  ) {
    const withBody = yield* Effect.mapError(HttpClientRequest.bodyJson(request, body), (error) =>
      unavailable(error.message, false),
    );
    const response = yield* send(repo, withBody, Effect.succeed).pipe(
      Effect.mapError((error) => error.error),
    );
    return yield* response.json.pipe(
      Effect.option,
      Effect.timeoutOption(transientAttemptDeadline),
      Effect.map(Option.flatten),
    );
  });

  const sendAcceptedOnce = Effect.fn("github.sendAcceptedOnce")(function* (
    repo: GitHubRepoRef,
    request: HttpClientRequest.HttpClientRequest,
    body: Schema.Json,
  ) {
    const withBody = yield* Effect.mapError(HttpClientRequest.bodyJson(request, body), (error) =>
      unavailable(error.message, false),
    );
    yield* send(repo, withBody, acceptResponse).pipe(Effect.mapError((error) => error.error));
  });

  const graphql = Effect.fn("github.graphql")(function* (
    repo: GitHubRepoRef,
    query: string,
    variables: Schema.JsonObject,
  ) {
    const request = HttpClientRequest.post("https://api.github.com/graphql");
    const withBody = yield* Effect.mapError(
      HttpClientRequest.bodyJson(request, { query, variables }),
      toUnavailable,
    );
    const json = yield* withTransientRetry(send(repo, withBody, (response) => response.json));
    const decoded = yield* Effect.mapError(decodeGraphQl(json), toUnavailable);
    const result = graphQlData(decoded);
    if (!result.ok) return yield* unavailable(result.message);
    return result.data;
  });

  return {
    execute,
    credentialFor,
    send,
    sendWithToken,
    fetchJsonResponse,
    fetchJson,
    fetchUncachedJsonResponse,
    fetchJsonIfPresent,
    linkedPageNumber,
    sendJson,
    sendAcceptedJsonOnce,
    sendAcceptedOnce,
    graphql,
  };
});

export type GitHubTransport = Effect.Success<ReturnType<typeof make>>;
