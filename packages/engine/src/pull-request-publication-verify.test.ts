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
  openPullRequestIn,
  runBranch,
  stackedOnBelow,
  workspace,
} from "./pull-request-publication-fixtures";
import {
  emptyService as emptySourceControl,
  type PullRequestState,
  SourceControlProvider,
} from "./source-control";

interface VerificationScenario {
  readonly stackedOn: StackedOn | null;
  readonly below?: PullRequestState;
  readonly baseBranch: string;
  readonly position: number | null;
}

const inStackSeven = (position: number | null) =>
  position === null ? null : { number: 7, position, size: 3 };

const verifyWith = ({ stackedOn, below, baseBranch, position }: VerificationScenario) =>
  verify({ workspace, item: issue, branch: runBranch, stackedOn }).pipe(
    Effect.provideService(SourceControlProvider, {
      ...emptySourceControl,
      resolvePullRequest: () => Effect.succeed({ ...openPullRequest, baseBranch }),
      pullRequestState: () => Effect.succeed(below ?? openBelow),
      openPullRequests: () =>
        Effect.succeed([
          openPullRequestIn(1400, belowBranch, inStackSeven(1)),
          openPullRequestIn(1490, runBranch, inStackSeven(position)),
        ]),
    }),
  );

const notDirectlyAbove =
  "the Work item's open pull request #1490 is not directly above pull request #1400 in a stack";

describe("PullRequestPublication.verify", () => {
  it.effect(
    "declines a wrong base or a missing stack entry with the reason, and passes when both are correct",
    () =>
      Effect.gen(function* () {
        const cases = [
          { scenario: { stackedOn: null, baseBranch: "main", position: null }, expected: null },
          { scenario: { stackedOn: stackedOnBelow, baseBranch: belowBranch, position: 2 }, expected: null },
          {
            scenario: { stackedOn: stackedOnBelow, baseBranch: "main", position: 2 },
            expected: `the Work item has no open pull request for branch ${runBranch} on base ${belowBranch}: its open pull request #1490 has base main`,
          },
          {
            scenario: { stackedOn: stackedOnBelow, baseBranch: belowBranch, position: null },
            expected: notDirectlyAbove,
          },
          {
            scenario: { stackedOn: stackedOnBelow, baseBranch: belowBranch, position: 3 },
            expected: notDirectlyAbove,
          },
          {
            scenario: {
              stackedOn: stackedOnBelow,
              below: mergedBelow,
              baseBranch: "1399-lower",
              position: null,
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
