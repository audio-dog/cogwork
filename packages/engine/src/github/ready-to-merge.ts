import type { PrReviewStatus, WorkflowActionArtifact } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { checkState } from "../ci";
import type { RegisteredWorkspace } from "../projects/projector";
import type { PrSignals } from "../source-control";
import {
  type GitHubClientService,
  type GitHubRepoRef,
  type RawPull,
  type ReviewDecision,
  trustedAuthor,
  writeAccessReviewDecision,
} from "./client";
import { baseDivergenceOf, sourceControlTargetFor } from "./source-control-target";

export type OpenPullsRead = (repo: GitHubRepoRef) => ReturnType<GitHubClientService["listPulls"]>;

const prReview = (pull: RawPull, decision: ReviewDecision): PrReviewStatus => {
  if (pull.draft) return "pending";
  if (decision === "changes-requested") return "changes-requested";
  if (decision === "approved") return "ready";
  return "pending";
};

const pullNumberFromUrl = (url: string) => {
  const value = url.match(/\/pull\/(\d+)(?:$|[?#])/i)?.[1];
  return value === undefined ? null : Number.parseInt(value, 10);
};

export const readyToMergeArtifact = (pull: RawPull, artifacts: ReadonlyArray<WorkflowActionArtifact>) =>
  artifacts.find(
    (artifact) => artifact.kind === "PullRequestOpened" && pullNumberFromUrl(artifact.url) === pull.number,
  ) ?? null;

export const isReadyToMerge = (signals: PrSignals) =>
  !signals.draft &&
  signals.checks === "passing" &&
  signals.baseDivergence !== "conflict" &&
  signals.review === "ready";

const observePr = Effect.fn("github.observePr")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  actorLogin: string,
  pull: RawPull,
) {
  const [checks, reviews, mergeableState] = yield* Effect.all(
    [
      client.listCheckRuns(target, pull.headSha),
      client.listReviews(target, pull.number),
      client.pullMergeableState(target, pull.number),
    ],
    { concurrency: 1 },
  );
  const decision = yield* writeAccessReviewDecision(trustedAuthor(client, target, actorLogin), reviews);
  return {
    number: pull.number,
    url: pull.url,
    review: prReview(pull, decision),
    checks: checkState(checks),
    baseDivergence: baseDivergenceOf(mergeableState),
    waitingSinceMillis: pull.updatedAtMillis,
    draft: pull.draft,
  } satisfies PrSignals;
});

export const readyToMergeOf = (client: GitHubClientService, openPulls: OpenPullsRead) =>
  Effect.fn("github.readyToMerge")(function* (
    workspace: RegisteredWorkspace,
    artifacts: ReadonlyArray<WorkflowActionArtifact>,
  ) {
    const target = sourceControlTargetFor(workspace);
    if (!target) return [];
    const actorLogin = yield* client.authenticatedLogin(target);
    const listed = yield* openPulls(target);
    const opened = listed
      .filter(({ draft }) => !draft)
      .flatMap((pull) =>
        Option.fromNullishOr(readyToMergeArtifact(pull, artifacts)).pipe(
          Option.map((artifact) => ({ pull, artifact })),
          Option.toArray,
        ),
      );
    const observed = yield* Effect.forEach(
      opened,
      ({ pull, artifact }) =>
        observePr(client, target, actorLogin, pull).pipe(
          Effect.map((signals) => ({ pull, artifact, signals })),
        ),
      { concurrency: 1 },
    );
    return observed
      .filter(({ signals }) => isReadyToMerge(signals))
      .map(({ pull, artifact, signals }) => ({
        id: artifact.issue,
        title: pull.title ?? `Pull request #${pull.number}`,
        url: pull.url,
        pr: {
          number: signals.number,
          url: signals.url,
          checks: signals.checks,
          review: signals.review,
          baseDivergence: signals.baseDivergence,
          waitingSinceMillis: signals.waitingSinceMillis,
        },
      }));
  });
