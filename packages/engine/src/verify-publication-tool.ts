import type { TrackerItem } from "@cogwork/contracts";
import { toolDefinition } from "@tanstack/ai";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { IssueTracker } from "./issue-tracker/issue-tracker";
import type { RegisteredWorkspace } from "./projector";
import { failedAt, withFailureAsData } from "./pull-request-publication-failure";
import { type OpenPullRequest, SourceControlProvider } from "./source-control";
import { blockerPullRequests, type StackPullRequest } from "./stack-selection";
import { stackPullRequestOf } from "./stacks/tracker-trigger-source-stack";
import type { RunPromise } from "./worktree-setup-tool";

const inputSchema = Schema.toStandardJSONSchemaV1(Schema.toStandardSchemaV1(Schema.Struct({})));

export interface VerifyPublicationRequest {
  readonly workspace: RegisteredWorkspace;
  readonly item: TrackerItem;
}

const isBelowInStack = (own: OpenPullRequest) => (blocker: StackPullRequest) =>
  own.stack !== null &&
  blocker.stack?.number === own.stack.number &&
  blocker.stack.position < own.stack.position;

const blockersOf = Effect.fn("VerifyPublication.blockersOf")(function* ({
  workspace,
  item,
}: VerifyPublicationRequest) {
  if (!Predicate.isTagged(item, "Issue")) return [];
  return yield* (yield* IssueTracker).openBlockerIds(workspace, item.id);
});

export const checkPublication = Effect.fn("VerifyPublication.check")(function* (
  request: VerifyPublicationRequest,
) {
  const sourceControl = yield* SourceControlProvider;
  const open = yield* sourceControl.openPullRequests(request.workspace);
  const resolved = yield* sourceControl.resolvePullRequest(request.workspace, request.item);
  const own = open.find(({ number }) => number === resolved?.number);
  if (own === undefined) {
    return { status: "unpublished" as const, reason: "the Work item has no open pull request" };
  }
  const { matched } = blockerPullRequests(yield* blockersOf(request), open.map(stackPullRequestOf));
  const outside = matched.flatMap(({ pull }) =>
    pull === undefined || isBelowInStack(own)(pull) ? [] : [pull],
  );
  const published = {
    status: "published" as const,
    pullRequest: own.number,
    base: own.baseBranch,
    stack: own.stack?.number ?? null,
  };
  if (outside.length === 0) return published;
  return {
    ...published,
    status: "unpublished" as const,
    reason: `pull request #${own.number} is not above the pull requests ${outside.map(({ number }) => `#${number}`).join(", ")} of the blockers in one stack`,
  };
});

export const verifyPublication = (request: VerifyPublicationRequest) =>
  withFailureAsData(() => checkPublication(request).pipe(Effect.mapError(failedAt("find")))).pipe(
    Effect.withSpan("VerifyPublication.verifyPublication"),
  );

export type VerifyPublicationResult = Effect.Success<ReturnType<typeof verifyPublication>>;

export const make = (verify: Effect.Effect<VerifyPublicationResult>, runPromise: RunPromise) =>
  toolDefinition({
    name: "verify-publication",
    description:
      "Read GitHub and say if the Work item has an open pull request in a stack that holds the open pull requests of its blockers, above each of them. It takes no input and writes nothing. It returns `published` with the pull request, its base, and its stack, or `unpublished` with the reason. Call it before you end the Run. On a failure it returns the reason, and a rate limit returns `rate-limited` and the time to retry.",
    inputSchema,
  }).server((_input, context) => runPromise(verify, { signal: context?.abortSignal }));
