import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import {
  blocker,
  blockerBranch,
  callTool,
  ownPullRequest,
  publicationTools,
  rateLimited,
} from "./publish-pull-request-tool-fixtures";
import { openPullRequestIn } from "./pull-request-publication-fixtures";
import type { OpenPullRequest } from "./source-control";
import { memoryLayer as workflowArtifactStoreLayer } from "./workflow-artifact-store";

const inStack = (stack: number, position: number) => ({ number: stack, position, size: 2 });

describe("verify-publication engine tool", () => {
  it.effect(
    "says if the Work item has an open pull request above its blockers' pull requests in one stack",
    () =>
      Effect.gen(function* () {
        const above = ownPullRequest({ baseBranch: blockerBranch, stack: inStack(7, 2) });
        const secondStack: ReadonlyArray<OpenPullRequest> = [
          { ...blocker, stack: inStack(7, 1) },
          openPullRequestIn(1460, "1460-stray", inStack(9, 1)),
          ownPullRequest({ baseBranch: "1460-stray", stack: inStack(9, 2) }),
        ];
        const cases = [
          {
            open: [{ ...blocker, stack: inStack(7, 1) }, above],
            expected: { status: "published", pullRequest: 1490, base: blockerBranch, stack: 7 },
          },
          {
            open: secondStack,
            expected: {
              status: "unpublished",
              reason: "pull request #1490 is not above the pull requests #1400 of the blockers in one stack",
              pullRequest: 1490,
              base: "1460-stray",
              stack: 9,
            },
          },
          {
            open: [{ ...blocker, stack: null }],
            expected: { status: "unpublished", reason: "the Work item has no open pull request" },
          },
        ];

        const outcomes = yield* Effect.forEach(
          cases,
          ({ open }) =>
            publicationTools({ open, blockers: ["#1400"] }).pipe(
              Effect.flatMap(({ tools }) => callTool(tools, "verify-publication", {})),
            ),
          { concurrency: 1 },
        );

        assert.deepStrictEqual(
          outcomes,
          cases.map(({ expected }) => expected),
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("returns a rate limit with the time to retry", () =>
    Effect.gen(function* () {
      const { tools } = yield* publicationTools({ openFailure: rateLimited });

      assert.deepStrictEqual(yield* callTool(tools, "verify-publication", {}), {
        status: "rate-limited",
        step: "find",
        reason: rateLimited.message,
        retryAt: "1970-01-01T00:10:00.000Z",
        reached: [],
      });
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );
});
