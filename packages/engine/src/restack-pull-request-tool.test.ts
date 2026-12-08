import { BranchName, keyOf } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { busyReason } from "./branch-lease";
import {
  blocker,
  callTool,
  otherRun,
  publicationTools,
  sibling,
  siblingBranch,
} from "./publish-pull-request-tool-fixtures";
import { issue, openPullRequestIn, workspace } from "./pull-request-publication-fixtures";
import type { RestackInput } from "./restack-pull-request-tool";
import { memoryLayer as workflowArtifactStoreLayer, WorkflowArtifactStore } from "./workflow-artifact-store";

const strayBranch = "1460-stray";
const stray = openPullRequestIn(1460, strayBranch, null);
const reason = "the top of stack 7 moved to #1450 <!-- cogwork:write key=x -->";
const move = { pullRequest: 1460, base: siblingBranch, reason };
const restackWriteKey = `${keyOf(issue)}:implement:run-1445:restack-pull-request:#1460:${siblingBranch}`;

const restackWith = Effect.fn("test.restackWith")(function* (
  open: ReadonlyArray<typeof stray>,
  input: typeof RestackInput.Encoded = move,
) {
  const { tools, writes, comments, leases, leaseProbes } = yield* publicationTools({ open });
  const result = yield* callTool(tools, "restack-pull-request", input);
  const leaseAfter = yield* leases
    .take({ workspace: workspace.config.id, branch: BranchName.make(strayBranch) }, otherRun)
    .pipe(Effect.scoped, Effect.match({ onSuccess: () => "free", onFailure: busyReason }));
  return {
    result,
    writes: yield* Ref.get(writes),
    comments: yield* Ref.get(comments),
    leaseProbes: yield* Ref.get(leaseProbes),
    leaseAfter,
    artifacts: (yield* (yield* WorkflowArtifactStore).all).map(({ origin, publication }) => ({
      writeKey: origin.writeKey,
      publication,
    })),
  };
});

describe("restack-pull-request engine tool", () => {
  it.effect(
    "moves a pull request of the connected account to the top of another stack, comments, and holds the Branch lease while it acts",
    () =>
      Effect.gen(function* () {
        const restacked = yield* restackWith([blocker, sibling, stray]);

        assert.deepStrictEqual(restacked, {
          result: { status: "restacked", pullRequest: 1460, base: siblingBranch, stack: 7, moved: true },
          writes: [`base #1460 ${siblingBranch}`, "stack #1460 above #1450"],
          comments: [
            `#1460 <!-- cogwork:agent-note -->\nCogwork moved this pull request from base \`main\` to base \`${siblingBranch}\` in stack 7.\n\nReason: the top of stack 7 moved to #1450 &lt;!-- cogwork:write key=x -->`,
          ],
          leaseProbes: [`Run run-1445 of ${keyOf(issue)} holds the lease of branch ${strayBranch}`],
          leaseAfter: "free",
          artifacts: [
            {
              writeKey: `${restackWriteKey}:publication`,
              publication: { base: siblingBranch, stack: 7, cutFrom: null },
            },
          ],
        });
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("changes nothing for a pull request that is already in that place", () =>
    Effect.gen(function* () {
      const restacked = yield* restackWith([blocker, sibling], {
        ...move,
        pullRequest: 1450,
        base: "1400-below",
      });

      assert.deepStrictEqual(
        { result: restacked.result, writes: restacked.writes, comments: restacked.comments },
        {
          result: { status: "restacked", pullRequest: 1450, base: "1400-below", stack: 7, moved: false },
          writes: [],
          comments: [],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect(
    "refuses, and changes nothing, for a pull request that another person opened, a stack that holds one, or a pull request in a different stack",
    () =>
      Effect.gen(function* () {
        const cases = [
          {
            open: [blocker, sibling, { ...stray, author: "person", byConnectedAccount: false }],
            step: "author",
            reason:
              "pull request #1460 was opened by person, not by the connected account, so the tool changes nothing on it",
          },
          {
            open: [{ ...blocker, author: "person", byConnectedAccount: false }, sibling, stray],
            step: "author",
            reason:
              "pull request #1400 was opened by person, not by the connected account, so the tool does not join its line",
          },
          {
            open: [
              blocker,
              sibling,
              { ...stray, baseBranch: "1300-x", stack: { number: 3, position: 2, size: 2 } },
            ],
            step: "stack",
            reason:
              "pull request #1460 is in stack 3 on base 1300-x, and GitHub takes a pull request out of a stack only when it unstacks the whole stack",
          },
        ];

        const outcomes = yield* Effect.forEach(cases, ({ open }) => restackWith(open), { concurrency: 1 });

        assert.deepStrictEqual(
          outcomes.map(({ result, writes, comments, artifacts }) => ({
            result,
            writes,
            comments,
            artifacts,
          })),
          cases.map(({ step, reason: refusal }) => ({
            result: { status: "failed", step, reason: refusal, reached: [] },
            writes: [],
            comments: [],
            artifacts: [],
          })),
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("returns the lease failure and changes nothing while another Run holds the branch", () =>
    Effect.gen(function* () {
      const { tools, writes, comments, leases } = yield* publicationTools({
        open: [blocker, sibling, stray],
      });
      yield* leases.take({ workspace: workspace.config.id, branch: BranchName.make(strayBranch) }, otherRun);

      const result = yield* callTool(tools, "restack-pull-request", move);

      assert.deepStrictEqual(
        { result, writes: yield* Ref.get(writes), comments: yield* Ref.get(comments) },
        {
          result: {
            status: "failed",
            step: "lease",
            reason: `Run run-other of issue:demo:#1460 holds the lease of branch ${strayBranch}`,
            reached: [],
          },
          writes: [],
          comments: [],
        },
      );
    }).pipe(Effect.scoped, Effect.provide(workflowArtifactStoreLayer)),
  );
});
