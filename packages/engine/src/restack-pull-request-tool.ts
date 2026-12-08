import {
  BranchName,
  TrimmedNonEmptyString,
  type WorkflowActionOrigin,
  WorkItemRef,
} from "@cogwork/contracts";
import { toolDefinition } from "@tanstack/ai";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { BranchLease, type BranchLeaseHolder, busyReason } from "./branch-lease";
import type { RegisteredWorkspace } from "./projector";
import {
  failedAt,
  PublicationFailed,
  type Reached,
  reach,
  withFailureAsData,
} from "./pull-request-publication-failure";
import {
  belowOf,
  isDirectlyAbove,
  ownedOpenPullRequest,
  placeAbove,
  recordPublication,
  refuseStackedRetarget,
  retarget,
  withWriteKey,
} from "./pull-request-publication-stack";
import { type OpenPullRequest, type ResolvedPullRequest, SourceControlProvider } from "./source-control";
import type { RunPromise } from "./worktree-setup-tool";

export const RestackInput = Schema.Struct({
  pullRequest: Schema.Int.check(Schema.isGreaterThan(0)),
  base: TrimmedNonEmptyString,
  reason: TrimmedNonEmptyString,
});

const inputSchema = Schema.toStandardJSONSchemaV1(Schema.toStandardSchemaV1(RestackInput));

export interface RestackRequest {
  readonly workspace: RegisteredWorkspace;
  readonly holder: BranchLeaseHolder;
  readonly origin: WorkflowActionOrigin;
}

const agentNote = "<!-- cogwork:agent-note -->";

const moveComment = (pull: OpenPullRequest, base: string, stack: number | null, reason: string) =>
  [
    agentNote,
    `Cogwork moved this pull request from base \`${pull.baseBranch}\` to base \`${base}\`${stack === null ? "" : ` in stack ${stack}`}.`,
    "",
    `Reason: ${reason.replaceAll("<", "&lt;")}`,
  ].join("\n");

const isInLine = (below: OpenPullRequest, pull: OpenPullRequest) =>
  pull.number === below.number || (below.stack !== null && pull.stack?.number === below.stack.number);

const refuseLineOfAnotherPerson = (
  below: OpenPullRequest | undefined,
  open: ReadonlyArray<OpenPullRequest>,
) => {
  const another = below && open.find((pull) => isInLine(below, pull) && !pull.byConnectedAccount);
  if (another === undefined) return Effect.void;
  return Effect.fail(
    new PublicationFailed({
      step: "author",
      reason: `pull request #${another.number} was opened by ${another.author}, not by the connected account, so the tool does not join its line`,
    }),
  );
};

const isPlaced = (pull: OpenPullRequest, base: string, below: OpenPullRequest | undefined) =>
  pull.baseBranch === base && (below === undefined || isDirectlyAbove(pull.stack, below.stack));

const leaseBranch = (request: RestackRequest, pull: OpenPullRequest) =>
  Effect.flatMap(BranchLease, ({ take }) =>
    take(
      { workspace: request.workspace.config.id, branch: BranchName.make(pull.headBranch) },
      request.holder,
    ),
  ).pipe(Effect.mapError((busy) => new PublicationFailed({ step: "lease", reason: busyReason(busy) })));

const resolvedPullRequest = Effect.fn("RestackPullRequest.resolvedPullRequest")(function* (
  workspace: RegisteredWorkspace,
  number: number,
) {
  const resolved = yield* (yield* SourceControlProvider)
    .resolvePullRequest(
      workspace,
      WorkItemRef.cases.PullRequest.make({ workspace: workspace.config.id, number }),
    )
    .pipe(Effect.mapError(failedAt("find")));
  if (resolved === null) {
    return yield* new PublicationFailed({ step: "find", reason: `pull request #${number} is not open` });
  }
  return resolved;
});

const move = Effect.fn("RestackPullRequest.move")(function* (
  request: RestackRequest,
  input: typeof RestackInput.Type,
  reached: Reached,
) {
  const { workspace } = request;
  const sourceControl = yield* SourceControlProvider;
  const open = yield* sourceControl.openPullRequests(workspace).pipe(Effect.mapError(failedAt("find")));
  const pull = yield* ownedOpenPullRequest(open, input.pullRequest);
  yield* leaseBranch(request, pull);
  const below = yield* belowOf(workspace, input.base, open);
  if (isPlaced(pull, input.base, below)) {
    return {
      status: "restacked" as const,
      pullRequest: pull.number,
      base: input.base,
      stack: pull.stack?.number ?? null,
      moved: false,
    };
  }
  yield* refuseLineOfAnotherPerson(below, open);
  yield* refuseStackedRetarget(pull, input.base);
  const resolved = yield* resolvedPullRequest(workspace, pull.number);
  return yield* moveAndRecord(request, input, { pull, below, resolved }, reached);
});

const moveAndRecord = Effect.fn("RestackPullRequest.moveAndRecord")(function* (
  request: RestackRequest,
  input: typeof RestackInput.Type,
  move: {
    readonly pull: OpenPullRequest;
    readonly below: OpenPullRequest | undefined;
    readonly resolved: ResolvedPullRequest;
  },
  reached: Reached,
) {
  const { workspace } = request;
  const { pull, below, resolved } = move;
  const sourceControl = yield* SourceControlProvider;
  yield* retarget(workspace, pull, input.base, reached);
  const stack = yield* placeAbove(workspace, below, pull.number, reached);
  const origin = withWriteKey(request.origin, `${request.origin.writeKey}:#${pull.number}:${input.base}`);
  yield* sourceControl
    .commentPullRequest(workspace, resolved, moveComment(pull, input.base, stack, input.reason), origin)
    .pipe(Effect.mapError(failedAt("comment")));
  yield* reach(reached, "comment");
  yield* recordPublication(
    { workspace, origin },
    resolved,
    { base: input.base, stack, cutFrom: null },
    reached,
  );
  return { status: "restacked" as const, pullRequest: pull.number, base: input.base, stack, moved: true };
}, Effect.uninterruptible);

export const restack = (request: RestackRequest, encodedInput: typeof RestackInput.Encoded) =>
  withFailureAsData((reached) =>
    Schema.decodeEffect(RestackInput)(encodedInput).pipe(
      Effect.mapError(failedAt("input")),
      Effect.flatMap((input) => move(request, input, reached)),
      Effect.scoped,
    ),
  ).pipe(Effect.withSpan("RestackPullRequest.restack"));

export type RestackResult = Effect.Success<ReturnType<typeof restack>>;

export const make = (
  restackPullRequest: (input: typeof RestackInput.Encoded) => Effect.Effect<RestackResult>,
  runPromise: RunPromise,
) =>
  toolDefinition({
    name: "restack-pull-request",
    description:
      "Move one open pull request that the connected account opened: change its base to the base that you name, the Workspace base branch or the head branch of an open pull request, and add it on the top of the stack of that pull request, or create a stack of the two when that pull request is in no stack. The tool takes the Branch lease of the pull request's branch while it acts, and it posts a comment on the pull request that says what moved and your reason. It refuses a pull request that another person opened, a base whose pull request or stack holds a pull request that another person opened, and a pull request that is already in a different stack, and changes nothing. It changes nothing when the pull request is already in that place. It returns the pull request, its base, its stack, and whether it moved, or the step that failed, the reason, and the steps that it completed. A rate limit returns `rate-limited` and the time to retry.",
    inputSchema,
  }).server((input, context) => runPromise(restackPullRequest(input), { signal: context?.abortSignal }));
