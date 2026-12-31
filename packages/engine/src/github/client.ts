import type { ConnectionId } from "@cogwork/contracts";
import * as Cache from "effect/Cache";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Layer from "effect/Layer";
import type * as Redacted from "effect/Redacted";

import type { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { PullRequestStack } from "../source-control";
import { isoMillis } from "../time";
import { actionsJobLogExcerpt } from "./actions-job-log";
import * as BlockedIssueClient from "./client-blocked-issues";
import * as BranchClient from "./client-branches";
import * as IssueClient from "./client-issues";
import * as PullClient from "./client-pulls";
import { decodeAuthenticatedUser, decodeCollaboratorPermission, decodeRateLimit } from "./client-responses";
import * as StackClient from "./client-stacks";
import { make as makeTransport, repoPath, toUnavailable, withTransientRetry } from "./client-transport";

export interface GitHubRepoRef {
  readonly owner: string;
  readonly name: string;
  readonly tokenEnv: string;
  readonly connectionId?: ConnectionId;
}

export interface GitHubIssueCreateInput {
  readonly title?: string;
  readonly body: string;
  readonly labels: ReadonlyArray<string>;
}

export const repoRefFromRepository = (repository: string) => {
  const [owner, name, extra] = repository.split("/");
  return owner && name && !extra ? { owner, name, tokenEnv: "GITHUB_TOKEN" } : null;
};

export type ReviewDecision = "changes-requested" | "approved" | "none";

export interface RawIssue {
  readonly nodeId: string;
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly labels: ReadonlyArray<string>;
  readonly assignees: ReadonlyArray<string>;
  readonly isPullRequest: boolean;
  readonly openBlockers: number;
  readonly body: string;
  readonly state: "open" | "closed";
  readonly createdAtMillis: number;
  readonly updatedAtMillis?: number;
  readonly authorLogin?: string;
}

export interface RawIssueEvent {
  readonly id: number;
  readonly event: string;
  readonly labelName: string | null;
  readonly actorLogin: string | null;
  readonly createdAtMillis: number;
}

export interface RawIssuePullReference {
  readonly body: string;
  readonly merged: boolean;
  readonly repository: string;
}

export interface RawPull {
  readonly number: number;
  readonly title?: string;
  readonly url: string;
  readonly authorLogin: string;
  readonly authorAssociation: string;
  readonly draft: boolean;
  readonly headSha: string;
  readonly baseSha?: string;
  readonly baseRef?: string;
  readonly headRef: string;
  readonly headRepository: string | null;
  readonly closingIssueNumbers: ReadonlyArray<number>;
  readonly stack?: PullRequestStack;
  readonly updatedAtMillis: number;
}

export interface RawPullDetail extends RawPull {
  readonly title: string;
  readonly body: string;
  readonly mergeableState: string | null;
  readonly state: "open" | "closed";
  readonly merged: boolean;
}

export interface RawPullFile {
  readonly path: string;
  readonly status: string;
  readonly additions: number;
  readonly deletions: number;
  readonly changes: number;
  readonly patch: string | null;
}

export interface CreateReviewInput {
  readonly commitId: string;
  readonly body: string;
  readonly comments: ReadonlyArray<{ readonly path: string; readonly line: number; readonly body: string }>;
  readonly event: "APPROVE" | "COMMENT" | "REQUEST_CHANGES" | null;
}

interface RawCommentFields {
  readonly id: number;
  readonly authorLogin: string;
  readonly authorAssociation: string;
  readonly authorType?: string;
  readonly body: string;
  readonly createdAtMillis: number;
}

export type RawIssueComment = Omit<RawCommentFields, "authorLogin"> & {
  readonly authorLogin: string | null;
};

export type RawReviewComment = RawCommentFields & {
  readonly inReplyToId: number | null;
  readonly subjectType: "line" | "file";
  readonly path?: string | null;
  readonly line?: number | null;
};

export interface RawReview {
  readonly id: number;
  readonly authorLogin: string;
  readonly authorAssociation: string;
  readonly authorType?: string;
  readonly state: string;
  readonly body: string;
  readonly submittedAtMillis: number;
}

const standingStates = new Set(["APPROVED", "CHANGES_REQUESTED", "DISMISSED"]);

const reviewDecisionOf = (reviews: ReadonlyArray<RawReview>): ReviewDecision => {
  const decisions = [...new Map(reviews.map((review) => [review.authorLogin, review.state])).values()];
  if (decisions.includes("CHANGES_REQUESTED")) return "changes-requested";
  if (decisions.includes("APPROVED")) return "approved";
  return "none";
};

interface GitHubAuthor {
  readonly authorLogin: string;
  readonly authorAssociation?: string;
}

// GitHub gives no other association to an account that can push.
const writeAccessAssociations = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

// GitHub reports `maintain` as `write`, and `triage` as `read`.
const writePermissions = new Set(["admin", "write"]);

const settledTrust: ReadonlyArray<{
  readonly holds: (author: GitHubAuthor, actorLogin: string) => boolean;
  readonly trusted: Effect.Effect<boolean>;
}> = [
  { holds: ({ authorLogin }, actorLogin) => authorLogin === actorLogin, trusted: Effect.succeed(true) },
  {
    holds: ({ authorAssociation }) =>
      authorAssociation !== undefined && !writeAccessAssociations.has(authorAssociation),
    trusted: Effect.succeed(false),
  },
];

export const trustedAuthor =
  (client: Pick<GitHubClientService, "collaboratorPermission">, repo: GitHubRepoRef, actorLogin: string) =>
  (author: GitHubAuthor) =>
    settledTrust.find(({ holds }) => holds(author, actorLogin))?.trusted ??
    client
      .collaboratorPermission(repo, author.authorLogin)
      .pipe(Effect.map((permission) => writePermissions.has(permission)));

export type AuthorTrust = ReturnType<typeof trustedAuthor>;

export const writeAccessReviewDecision = (trust: AuthorTrust, reviews: ReadonlyArray<RawReview>) =>
  Effect.filter(
    reviews.filter(({ state }) => standingStates.has(state)),
    trust,
  ).pipe(Effect.map(reviewDecisionOf));

class CollaboratorKey extends Data.Class<{
  readonly owner: string;
  readonly name: string;
  readonly tokenEnv: string;
  readonly connectionId?: ConnectionId;
  readonly login: string;
}> {}

const collaboratorKeyOf = (repo: GitHubRepoRef, login: string) =>
  new CollaboratorKey({
    owner: repo.owner,
    name: repo.name,
    tokenEnv: repo.tokenEnv,
    connectionId: repo.connectionId,
    login,
  });

const collaboratorPermissionCapacity = 500;

const collaboratorPermissionTimeToLive = (exit: Exit.Exit<string, IssueTrackerError>) =>
  Exit.isSuccess(exit) ? Duration.minutes(5) : Duration.zero;

class AuthenticatedLoginKey extends Data.Class<{
  readonly tokenEnv: string;
  readonly connectionId?: ConnectionId;
  readonly token: Redacted.Redacted<string>;
}> {}

const authenticatedLoginCapacity = 100;

const authenticatedLoginTimeToLive = (exit: Exit.Exit<string, IssueTrackerError>) =>
  Exit.isSuccess(exit) ? Duration.infinity : Duration.zero;

class ActionsJobKey extends Data.Class<{
  readonly owner: string;
  readonly name: string;
  readonly tokenEnv: string;
  readonly connectionId?: ConnectionId;
  readonly jobId: number;
}> {}

const actionsJobKeyOf = (repo: GitHubRepoRef, jobId: number) =>
  new ActionsJobKey({
    owner: repo.owner,
    name: repo.name,
    tokenEnv: repo.tokenEnv,
    connectionId: repo.connectionId,
    jobId,
  });

const actionsJobLogCapacity = 200;

// The log of a completed job does not change, so only a failed read is tried again.
const actionsJobLogTimeToLive = (exit: Exit.Exit<string, IssueTrackerError>) =>
  Exit.isSuccess(exit) ? Duration.infinity : Duration.zero;

class ContainmentKey extends Data.Class<{
  readonly owner: string;
  readonly name: string;
  readonly tokenEnv: string;
  readonly connectionId?: ConnectionId;
  readonly headSha: string;
  readonly commit: string;
}> {}

const containmentCapacity = 2_000;

const containmentTimeToLive = (exit: Exit.Exit<boolean, IssueTrackerError>) =>
  Exit.isSuccess(exit) ? Duration.infinity : Duration.zero;

const make = Effect.fn("github.client.make")(function* (client: HttpClient.HttpClient) {
  const transport = yield* makeTransport(client);
  const { execute, send } = transport;

  const readActionsJobLogExcerpt = Effect.fn("github.readActionsJobLogExcerpt")(function* (
    key: ActionsJobKey,
  ) {
    const log = yield* withTransientRetry(
      send(
        key,
        HttpClientRequest.get(repoPath(key, `/actions/jobs/${key.jobId}/logs`)),
        (response) => response.text,
      ),
    );
    return actionsJobLogExcerpt(log);
  });
  const readCollaboratorPermission = Effect.fn("github.readCollaboratorPermission")(function* (
    key: CollaboratorKey,
  ) {
    const json = yield* withTransientRetry(
      send(
        key,
        HttpClientRequest.get(repoPath(key, `/collaborators/${encodeURIComponent(key.login)}/permission`)),
        // GitHub answers 404 for an actor that is not a user, such as `Copilot`.
        (response) => (response.status === 404 ? Effect.succeed({ permission: "none" }) : response.json),
        [404],
      ),
    );
    const { permission } = yield* Effect.mapError(decodeCollaboratorPermission(json), toUnavailable);
    return permission;
  });
  const readAuthenticatedLogin = Effect.fn("github.readAuthenticatedLogin")(function* (
    key: AuthenticatedLoginKey,
  ) {
    const json = yield* withTransientRetry(
      transport.sendWithToken(
        key,
        key.token,
        HttpClientRequest.get("https://api.github.com/user"),
        (response) => response.json,
      ),
    );
    const user = yield* Effect.mapError(decodeAuthenticatedUser(json), toUnavailable);
    return user.login;
  });
  const issues = IssueClient.make(transport);
  const blockedIssues = BlockedIssueClient.make(transport);
  const pulls = PullClient.make(transport);
  const stacks = StackClient.make(transport);
  const branches = BranchClient.make(transport);
  const containments = yield* Cache.makeWith(
    (key: ContainmentKey) => pulls.containsCommit(key, key.headSha, key.commit),
    { capacity: containmentCapacity, timeToLive: containmentTimeToLive, requireServicesAt: "lookup" },
  );
  const containsCommit = Effect.fn("github.containsCommitCached")(function* (
    { owner, name, tokenEnv, connectionId }: GitHubRepoRef,
    headSha: string,
    commit: string,
  ) {
    const key = new ContainmentKey({ owner, name, tokenEnv, connectionId, headSha, commit });
    return yield* Cache.get(containments, key);
  });
  const actionsJobLogExcerpts = yield* Cache.makeWith(readActionsJobLogExcerpt, {
    capacity: actionsJobLogCapacity,
    timeToLive: actionsJobLogTimeToLive,
    requireServicesAt: "lookup",
  });
  const authenticatedLogins = yield* Cache.makeWith(readAuthenticatedLogin, {
    capacity: authenticatedLoginCapacity,
    timeToLive: authenticatedLoginTimeToLive,
    requireServicesAt: "lookup",
  });
  const authenticatedLogin = Effect.fn("github.authenticatedLogin")(function* (repo: GitHubRepoRef) {
    const { token, forgetRefusedCliToken } = yield* withTransientRetry(transport.credentialFor(repo));
    const key = new AuthenticatedLoginKey({
      connectionId: repo.connectionId,
      tokenEnv: repo.tokenEnv,
      token,
    });
    return yield* Cache.get(authenticatedLogins, key).pipe(Effect.tapError(forgetRefusedCliToken));
  });
  const collaboratorPermissions = yield* Cache.makeWith(readCollaboratorPermission, {
    capacity: collaboratorPermissionCapacity,
    timeToLive: collaboratorPermissionTimeToLive,
    requireServicesAt: "lookup",
  });

  return {
    getActionsJobLogExcerpt: (repo: GitHubRepoRef, jobId: number) =>
      Cache.get(actionsJobLogExcerpts, actionsJobKeyOf(repo, jobId)),
    collaboratorPermission: (repo: GitHubRepoRef, login: string) =>
      Cache.get(collaboratorPermissions, collaboratorKeyOf(repo, login)),
    authenticatedLogin,
    requestBudget: Effect.fn("github.requestBudget")(function* (repo: GitHubRepoRef) {
      const json = yield* withTransientRetry(
        send(repo, HttpClientRequest.get("https://api.github.com/rate_limit"), (response) => response.json),
      );
      const { core } = (yield* Effect.mapError(decodeRateLimit(json), toUnavailable)).resources;
      return { remaining: core.remaining, resetAt: isoMillis(core.reset * 1000) };
    }),
    ...issues,
    ...blockedIssues,
    ...pulls,
    containsCommit,
    ...stacks,
    ...branches,
    verifyCredential: (token: Redacted.Redacted<string>) =>
      execute(HttpClientRequest.get("https://api.github.com/user"), token, (response) => response.json).pipe(
        Effect.mapError((error) => error.error),
        Effect.flatMap((body) => Effect.mapError(decodeAuthenticatedUser(body), toUnavailable)),
        Effect.map((user) => user.login),
      ),
  };
});

export type GitHubClientService = Effect.Success<ReturnType<typeof make>>;

export class GitHubClient extends Context.Service<GitHubClient, GitHubClientService>()(
  "@cogwork/engine/github/client/GitHubClient",
) {}

export const layer = Layer.effect(
  GitHubClient,
  Effect.flatMap(HttpClient.HttpClient, (client) => make(client)),
);
