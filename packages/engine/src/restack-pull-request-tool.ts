import {
  BranchName,
  TrimmedNonEmptyString,
  type WorkflowActionOrigin,
  WorkItemRef,
} from "@cogwork/contracts";
import { toolDefinition } from "@tanstack/ai";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { BranchLease, type BranchLeaseHolder, busyReason } from "./git/branch-lease";
import type { RegisteredWorkspace } from "./projects/projector";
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
  openedByAnotherPerson,
  ownedOpenPullRequest,
  placeLine,
  recordPublication,
  retarget,
  unstack,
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

interface LineMember {
  readonly pull: OpenPullRequest;
  readonly resolved: ResolvedPullRequest;
  readonly base: string;
}

const baseChange = (member: LineMember) =>
  member.base === member.pull.baseBranch
    ? ""
    : ` from base \`${member.pull.baseBranch}\` to base \`${member.base}\``;

const moveComment = (member: LineMember, stack: number | null, reason: string) =>
  [
    agentNote,
    `Cogwork moved this pull request${baseChange(member)}${stack === null ? "" : ` in stack ${stack}`}.`,
    "",
    `Reason: ${reason.replaceAll("<", "&lt;")}`,
  ].join("\n");

const byAnotherPerson = (pulls: ReadonlyArray<OpenPullRequest>, action: string) => {
  const another = pulls.find((pull) => !pull.byConnectedAccount);
  return another && openedByAnotherPerson(another, action);
};

const isInLineOf = (below: OpenPullRequest) => (pull: OpenPullRequest) =>
  pull.number === below.number || (below.stack !== null && pull.stack?.number === below.stack.number);

const belowLine = (below: OpenPullRequest | undefined, open: ReadonlyArray<OpenPullRequest>) =>
  below === undefined ? [] : open.filter(isInLineOf(below));

const isLinePlaced = (
  pull: OpenPullRequest,
  line: ReadonlyArray<OpenPullRequest>,
  base: string,
  below: OpenPullRequest | undefined,
) => {
  const stacked = below === undefined ? line : [below, ...line];
  const eachDirectlyAbove = stacked
    .slice(1)
    .every((upper, index) => isDirectlyAbove(upper.stack, stacked.at(index)?.stack));
  return pull.baseBranch === base && eachDirectlyAbove;
};

const isBottom = (pull: OpenPullRequest) => (pull.stack?.position ?? 1) === 1;

const notBottom = (pull: OpenPullRequest) =>
  isBottom(pull)
    ? undefined
    : new PublicationFailed({
        step: "stack",
        reason: `pull request #${pull.number} is at position ${pull.stack?.position} of stack ${pull.stack?.number}, and the tool moves a line from its bottom: call it for the bottom pull request of that stack`,
      });

const baseInLine = (
  below: OpenPullRequest | undefined,
  pull: OpenPullRequest,
  line: ReadonlyArray<OpenPullRequest>,
) => {
  const isBaseInLine = below !== undefined && line.includes(below);
  return isBaseInLine
    ? new PublicationFailed({
        step: "base",
        reason: `the base ${below.headBranch} is the head branch of #${below.number}, which is in the line of #${pull.number}`,
      })
    : undefined;
};

const isBelowTheTop = (below: OpenPullRequest | undefined) =>
  below?.stack != null && below.stack.position !== below.stack.size;

const belowNotTop = (below: OpenPullRequest | undefined) =>
  isBelowTheTop(below)
    ? new PublicationFailed({
        step: "base",
        reason: `pull request #${below?.number} is not the top of stack ${below?.stack?.number}, and GitHub adds only above the top: name the head branch of the top`,
      })
    : undefined;

const isLeftBehind =
  (stack: number | undefined, line: ReadonlyArray<OpenPullRequest>) => (member: OpenPullRequest) =>
    stack !== undefined && member.stack?.number === stack && !line.includes(member);

const leftBehind = (
  pull: OpenPullRequest,
  line: ReadonlyArray<OpenPullRequest>,
  open: ReadonlyArray<OpenPullRequest>,
) => {
  const left = open.find(isLeftBehind(pull.stack?.number, line));
  return (
    left &&
    new PublicationFailed({
      step: "stack",
      reason: `pull request #${left.number} is in stack ${pull.stack?.number} but not in the line of #${pull.number}, so an unstack would leave it out of every stack`,
    })
  );
};

const isInOtherStack = (stack: number | undefined) => (member: OpenPullRequest) =>
  member.stack !== null && member.stack.number !== stack;

const stackedElsewhere = (pull: OpenPullRequest, line: ReadonlyArray<OpenPullRequest>) => {
  const elsewhere = line.find(isInOtherStack(pull.stack?.number));
  return (
    elsewhere &&
    new PublicationFailed({
      step: "stack",
      reason: `pull request #${elsewhere.number} of the line is in stack ${elsewhere.stack?.number}, not in the stack of #${pull.number}`,
    })
  );
};

const refusalOf = (
  pull: OpenPullRequest,
  line: ReadonlyArray<OpenPullRequest>,
  below: OpenPullRequest | undefined,
  open: ReadonlyArray<OpenPullRequest>,
) =>
  [
    byAnotherPerson(belowLine(below, open), "does not join its line"),
    byAnotherPerson(line, "does not move its line"),
    notBottom(pull),
    baseInLine(below, pull, line),
    belowNotTop(below),
    leftBehind(pull, line, open),
    stackedElsewhere(pull, line),
  ].find((refusal) => refusal !== undefined);

const isAboveTop = (top: OpenPullRequest, seen: ReadonlyArray<OpenPullRequest>) => (pull: OpenPullRequest) =>
  pull.sameRepositoryHead && pull.baseBranch === top.headBranch && !seen.includes(pull);

const lineAbove = Effect.fn("RestackPullRequest.lineAbove")(function* (
  open: ReadonlyArray<OpenPullRequest>,
  top: OpenPullRequest,
  seen: ReadonlyArray<OpenPullRequest>,
): Effect.fn.Return<ReadonlyArray<OpenPullRequest>, PublicationFailed> {
  const above = open.filter(isAboveTop(top, seen));
  const [next, ...others] = above;
  if (next === undefined) return [];
  if (others.length > 0) {
    return yield* new PublicationFailed({
      step: "stack",
      reason: `pull requests ${above.map(({ number }) => `#${number}`).join(", ")} are all based on ${top.headBranch}, and the tool does not choose which one is above #${top.number}`,
    });
  }
  return [next, ...(yield* lineAbove(open, next, [...seen, next]))];
});

const leaseLine = (request: RestackRequest, line: ReadonlyArray<OpenPullRequest>) =>
  Effect.forEach(
    line,
    (pull) =>
      Effect.flatMap(BranchLease, ({ take }) =>
        take(
          { workspace: request.workspace.config.id, branch: BranchName.make(pull.headBranch) },
          request.holder,
        ),
      ).pipe(Effect.mapError((busy) => new PublicationFailed({ step: "lease", reason: busyReason(busy) }))),
    { concurrency: 1, discard: true },
  );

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

const readLine = Effect.fn("RestackPullRequest.readLine")(function* (
  workspace: RegisteredWorkspace,
  input: typeof RestackInput.Type,
) {
  const open = yield* (yield* SourceControlProvider)
    .openPullRequests(workspace)
    .pipe(Effect.mapError(failedAt("find")));
  const pull = yield* ownedOpenPullRequest(open, input.pullRequest);
  const below = yield* belowOf(workspace, input.base, open);
  const above = yield* lineAbove(open, pull, [pull]);
  return { open, pull, below, above, line: [pull, ...above] };
});

const leasedLine = Effect.fn("RestackPullRequest.leasedLine")(function* (
  request: RestackRequest,
  input: typeof RestackInput.Type,
  line: ReadonlyArray<OpenPullRequest>,
) {
  yield* leaseLine(request, line);
  const fresh = yield* readLine(request.workspace, input);
  yield* leaseLine(request, fresh.line);
  return fresh;
});

const move = Effect.fn("RestackPullRequest.move")(function* (
  request: RestackRequest,
  input: typeof RestackInput.Type,
  reached: Reached,
) {
  const { workspace } = request;
  const read = yield* readLine(workspace, input);
  if (isLinePlaced(read.pull, read.line, input.base, read.below)) {
    return {
      status: "restacked" as const,
      pullRequest: read.pull.number,
      base: input.base,
      stack: read.pull.stack?.number ?? null,
      moved: false,
    };
  }
  const { open, pull, below, above, line } = yield* leasedLine(request, input, read.line);
  const refusal = refusalOf(pull, line, below, open);
  if (refusal) return yield* refusal;
  const resolvedMember = (member: { readonly pull: OpenPullRequest; readonly base: string }) =>
    Effect.map(resolvedPullRequest(workspace, member.pull.number), (resolved) => ({ ...member, resolved }));
  const moved = yield* resolvedMember({ pull, base: input.base });
  const riders = yield* Effect.forEach(
    above,
    (upper) => resolvedMember({ pull: upper, base: upper.baseBranch }),
    { concurrency: 1 },
  );
  return yield* moveAndRecord(request, input.reason, { moved, members: [moved, ...riders], below }, reached);
});

const writeMember = Effect.fn("RestackPullRequest.writeMember")(function* (
  request: RestackRequest,
  member: LineMember,
  stack: number | null,
  reason: string,
  reached: Reached,
) {
  const { workspace } = request;
  const memberOrigin = withWriteKey(request.origin, `#${member.pull.number}:${member.base}`);
  yield* (yield* SourceControlProvider)
    .commentPullRequest(workspace, member.resolved, moveComment(member, stack, reason), memberOrigin)
    .pipe(Effect.mapError(failedAt("comment")));
  yield* reach(reached, "comment");
  yield* recordPublication(
    { workspace, origin: memberOrigin },
    member.resolved,
    { base: member.base, stack, cutFrom: null },
    reached,
  );
});

const moveAndRecord = Effect.fn("RestackPullRequest.moveAndRecord")(function* (
  request: RestackRequest,
  reason: string,
  joined: {
    readonly moved: LineMember;
    readonly members: ReadonlyArray<LineMember>;
    readonly below: OpenPullRequest | undefined;
  },
  reached: Reached,
) {
  const { workspace } = request;
  const { moved } = joined;
  yield* unstack(workspace, moved.pull.stack, reached);
  yield* retarget(workspace, moved.pull, moved.base, reached);
  const stack = yield* placeLine(
    workspace,
    joined.below,
    joined.members.map(({ pull }) => pull.number),
    reached,
  );
  yield* Effect.forEach(joined.members, (member) => writeMember(request, member, stack, reason, reached), {
    concurrency: 1,
    discard: true,
  });
  return {
    status: "restacked" as const,
    pullRequest: moved.pull.number,
    base: moved.base,
    stack,
    moved: true,
  };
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
      "Move one open pull request that the connected account opened, and the open pull requests above it that the connected account opened, onto the top of the stack of the base that you name. Give the bottom pull request of a stack: the tool takes the stack apart, changes the base of the pull request, and builds the line again on the new top, in the same order. It takes the Branch lease of each branch of the line while it acts, and it posts a comment on each pull request that it moves. It refuses a pull request or a line that another person opened, a base whose line holds another person's pull request, a pull request that is not the bottom of its stack, a branch that is the base of two open pull requests, and a base in the line itself, and it changes nothing. It changes nothing when the pull request is already in that place. It returns the pull request, its base, its stack, and whether it moved, or the step that failed, the reason, and the steps that it completed. A rate limit returns `rate-limited` and the time to retry.",
    inputSchema,
  }).server((input, context) => runPromise(restackPullRequest(input), { signal: context?.abortSignal }));
