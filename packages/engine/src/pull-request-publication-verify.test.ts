import type { StackedOn } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { verify } from "./pull-request-publication";
import {
  belowBranch,
  issue,
  mergedBelow,
  openBelow,
  openPullRequest,
  runBranch,
  stackedOnBelow,
  workspace,
} from "./pull-request-publication-fixtures";
import {
  emptyService as emptySourceControl,
  type OpenPullRequest,
  type PullRequestState,
  SourceControlProvider,
} from "./source-control";

interface VerificationScenario {
  readonly stackedOn: StackedOn | null;
  readonly below?: PullRequestState;
  readonly baseBranch: string;
  readonly stack: number | null;
}

const openPullRequestIn = (number: number, headBranch: string, stack: number | null): OpenPullRequest => ({
  number,
  headBranch,
  baseBranch: "main",
  draft: false,
  author: "cogwork",
  closingIssueNumbers: [],
  sameRepositoryHead: true,
  stack: stack === null ? null : { number: stack, position: number === 1400 ? 1 : 2, size: 2 },
});

const verifyWith = ({ stackedOn, below = openBelow, baseBranch, stack }: VerificationScenario) =>
  verify({ workspace, item: issue, branch: runBranch, stackedOn }).pipe(
    Effect.provideService(SourceControlProvider, {
      ...emptySourceControl,
      resolvePullRequest: () => Effect.succeed({ ...openPullRequest, baseBranch }),
      pullRequestState: () => Effect.succeed(below),
      openPullRequests: () =>
        Effect.succeed([openPullRequestIn(1400, belowBranch, 7), openPullRequestIn(1490, runBranch, stack)]),
    }),
  );

describe("PullRequestPublication.verify", () => {
  it.effect(
    "declines a wrong base or a missing stack entry with the reason, and passes when both are correct",
    () =>
      Effect.gen(function* () {
        const cases = [
          { scenario: { stackedOn: null, baseBranch: "main", stack: null }, expected: null },
          { scenario: { stackedOn: stackedOnBelow, baseBranch: belowBranch, stack: 7 }, expected: null },
          {
            scenario: { stackedOn: stackedOnBelow, baseBranch: "main", stack: 7 },
            expected: `the Work item has no open pull request for branch ${runBranch} on base ${belowBranch}: its open pull request #1490 has base main`,
          },
          {
            scenario: { stackedOn: stackedOnBelow, baseBranch: belowBranch, stack: null },
            expected:
              "the Work item's open pull request #1490 is not in the stack of pull request #1400 below it",
          },
          {
            scenario: {
              stackedOn: stackedOnBelow,
              below: mergedBelow,
              baseBranch: "1399-lower",
              stack: null,
            },
            expected: null,
          },
        ] satisfies ReadonlyArray<{
          readonly scenario: VerificationScenario;
          readonly expected: string | null;
        }>;

        const outcomes = yield* Effect.forEach(cases, ({ scenario }) => verifyWith(scenario), {
          concurrency: 1,
        });

        assert.deepStrictEqual(
          outcomes,
          cases.map(({ expected }) => expected),
        );
      }),
  );
});
