import { WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { verifyPullRequest } from "./pull-request-publication";
import {
  belowBranch,
  mergedBelow,
  openBelow,
  openPullRequest,
  openPullRequestIn,
  runBranch,
  workspace,
} from "./pull-request-publication-fixtures";
import { RequestCaller } from "./request-budget";
import {
  emptyService as emptySourceControl,
  type PullRequestStack,
  type PullRequestState,
  SourceControlProvider,
} from "./source-control";
import { WorktreeManager } from "./worktree";

interface FollowUpScenario {
  readonly baseBranch: string;
  readonly stack: PullRequestStack | null;
  readonly below: PullRequestState | null;
}

const secondInStack = { number: 7, position: 2, size: 2 };

const verifyPullRequestItemWith = ({ baseBranch, stack, below }: FollowUpScenario) =>
  verifyPullRequest({
    workspace,
    item: WorkItemRef.cases.PullRequest.make({ workspace: workspace.config.id, number: 1490 }),
    branch: runBranch,
  }).pipe(
    Effect.provideService(SourceControlProvider, {
      ...emptySourceControl,
      resolvePullRequest: () => Effect.succeed({ ...openPullRequest, baseBranch }),
      openPullRequests: () => Effect.succeed([openPullRequestIn(1490, runBranch, stack, baseBranch)]),
      pullRequestBelow: (_workspace, asked) =>
        Effect.succeed(below === null || asked !== stack ? null : { pullRequest: 1450, below }),
    }),
    Effect.provide(Layer.mock(WorktreeManager, { itemBranch: () => Effect.succeed(null) })),
  );

const closedBelow: PullRequestState = { ...openBelow, state: "closed" };
const siblingBelow: PullRequestState = { ...openBelow, headBranch: "1450-sibling" };

describe("PullRequestPublication.verifyPullRequest", () => {
  it.effect(
    "expects the head of the pull request below in GitHub's stack, or the base it merged into, as the base",
    () =>
      Effect.gen(function* () {
        const cases = [
          {
            scenario: { baseBranch: "main", stack: secondInStack, below: openBelow },
            expected: `pull request #1490 has base main, but the expected base is ${belowBranch}`,
          },
          { scenario: { baseBranch: belowBranch, stack: secondInStack, below: openBelow }, expected: null },
          {
            scenario: { baseBranch: "1450-sibling", stack: secondInStack, below: siblingBelow },
            expected: null,
          },
          {
            scenario: { baseBranch: "1399-lower", stack: secondInStack, below: mergedBelow },
            expected: null,
          },
          {
            scenario: { baseBranch: belowBranch, stack: secondInStack, below: mergedBelow },
            expected: `pull request #1490 has base ${belowBranch}, but the expected base is 1399-lower`,
          },
          {
            scenario: { baseBranch: belowBranch, stack: secondInStack, below: closedBelow },
            expected: "pull request #1450, below pull request #1490 in its stack, is closed without a merge",
          },
          { scenario: { baseBranch: "release", stack: null, below: null }, expected: null },
        ] satisfies ReadonlyArray<{ readonly scenario: FollowUpScenario; readonly expected: string | null }>;

        const outcomes = yield* Effect.forEach(cases, ({ scenario }) => verifyPullRequestItemWith(scenario), {
          concurrency: 1,
        });

        assert.deepStrictEqual(
          outcomes,
          cases.map(({ expected }) => expected),
        );
      }).pipe(Effect.provideService(RequestCaller, "run-critical")),
  );
});
