import { BranchName, keyOf } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { busyReason } from "./git/branch-lease";
import {
  blocker,
  blockerBranch,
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
const aboveStrayBranch = "1461-above-stray";
const strayStack = { number: 3, position: 1, size: 2 };
const strayLine = [
  { ...stray, stack: strayStack },
  openPullRequestIn(1461, aboveStrayBranch, { ...strayStack, position: 2 }, strayBranch),
];
const reason = "the top of stack 7 moved to #1450 <!-- cogwork:write key=x -->";
const move = { pullRequest: 1460, base: siblingBranch, reason };
const restackWriteKeyOf = (pullRequest: number, base: string) =>
  `${keyOf(issue)}:implement:run-1445:restack-pull-request:#${pullRequest}:${base}`;
const restackWriteKey = restackWriteKeyOf(1460, siblingBranch);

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

  it.effect(
    "moves the line of a pull request out of its stack onto the top of another stack, in order, and comments on each pull request",
    () =>
      Effect.gen(function* () {
        const joined = yield* restackWith([blocker, sibling, ...strayLine]);

        assert.deepStrictEqual(joined, {
          result: { status: "restacked", pullRequest: 1460, base: siblingBranch, stack: 7, moved: true },
          writes: ["unstack stack 3", `base #1460 ${siblingBranch}`, "stack #1460 #1461 above #1450"],
          comments: [
            `#1460 <!-- cogwork:agent-note -->\nCogwork moved this pull request from base \`main\` to base \`${siblingBranch}\` in stack 7.\n\nReason: the top of stack 7 moved to #1450 &lt;!-- cogwork:write key=x -->`,
            "#1461 <!-- cogwork:agent-note -->\nCogwork moved this pull request in stack 7.\n\nReason: the top of stack 7 moved to #1450 &lt;!-- cogwork:write key=x -->",
          ],
          leaseProbes: [
            `Run run-1445 of ${keyOf(issue)} holds the lease of branch ${strayBranch}`,
            `Run run-1445 of ${keyOf(issue)} holds the lease of branch ${aboveStrayBranch}`,
          ],
          leaseAfter: "free",
          artifacts: [
            {
              writeKey: `${restackWriteKey}:publication`,
              publication: { base: siblingBranch, stack: 7, cutFrom: null },
            },
            {
              writeKey: `${restackWriteKeyOf(1461, strayBranch)}:publication`,
              publication: { base: strayBranch, stack: 7, cutFrom: null },
            },
          ],
        });
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect(
    "returns the steps that it reached when the line fails to stack, and a retry completes the line",
    () =>
      Effect.gen(function* () {
        const { tools, writes, comments } = yield* publicationTools({
          open: [blocker, sibling, ...strayLine],
          stackFailsOnce: true,
        });

        const results = yield* Effect.forEach(
          [move, move],
          (input) => callTool(tools, "restack-pull-request", input),
          { concurrency: 1 },
        );

        assert.deepStrictEqual(
          { results, writes: yield* Ref.get(writes), comments: (yield* Ref.get(comments)).length },
          {
            results: [
              {
                status: "failed",
                step: "stack",
                reason: "GitHub refused the stack",
                reached: ["unstack", "retarget"],
              },
              { status: "restacked", pullRequest: 1460, base: siblingBranch, stack: 7, moved: true },
            ],
            writes: ["unstack stack 3", `base #1460 ${siblingBranch}`, "stack #1460 #1461 above #1450"],
            comments: 2,
          },
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect(
    "completes a line moved onto the Workspace base branch when a retry follows a failed stack write",
    () =>
      Effect.gen(function* () {
        const { tools, writes } = yield* publicationTools({
          open: strayLine.map((pull) => ({
            ...pull,
            baseBranch: pull.number === 1460 ? "1300-x" : pull.baseBranch,
          })),
          stackFailsOnce: true,
        });
        const toMain = { ...move, base: "main" };

        const results = yield* Effect.forEach(
          [toMain, toMain],
          (input) => callTool(tools, "restack-pull-request", input),
          { concurrency: 1 },
        );

        assert.deepStrictEqual(
          { results, writes: yield* Ref.get(writes) },
          {
            results: [
              {
                status: "failed",
                step: "stack",
                reason: "GitHub refused the stack",
                reached: ["unstack", "retarget"],
              },
              { status: "restacked", pullRequest: 1460, base: "main", stack: 99, moved: true },
            ],
            writes: ["unstack stack 3", "base #1460 main", "stack #1460 #1461"],
          },
        );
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
    "refuses, and changes nothing, for a pull request or a line that another person opened, a stack that holds one, a pull request above the bottom of its stack, two pull requests on one branch, a base in the line or below the top, or a line apart from its stack",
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
              "pull request #1460 is at position 2 of stack 3, and the tool moves a line from its bottom: call it for the bottom pull request of that stack",
          },
          {
            open: [
              blocker,
              sibling,
              strayLine[0],
              { ...strayLine[1], author: "person", byConnectedAccount: false },
            ],
            step: "author",
            reason:
              "pull request #1461 was opened by person, not by the connected account, so the tool does not move its line",
          },
          {
            open: [
              blocker,
              sibling,
              stray,
              openPullRequestIn(1461, aboveStrayBranch, null, strayBranch),
              openPullRequestIn(1462, "1462-fork", null, strayBranch),
            ],
            step: "stack",
            reason:
              "pull requests #1461, #1462 are all based on 1460-stray, and the tool does not choose which one is above #1460",
          },
          {
            open: [{ ...blocker, stack: { number: 7, position: 1, size: 2 } }, sibling, ...strayLine],
            input: { ...move, base: blockerBranch },
            step: "base",
            reason:
              "pull request #1400 is not the top of stack 7, and GitHub adds only above the top: name the head branch of the top",
          },
          {
            open: [
              blocker,
              sibling,
              stray,
              openPullRequestIn(1461, aboveStrayBranch, { number: 5, position: 1, size: 2 }, strayBranch),
            ],
            step: "stack",
            reason: "pull request #1461 of the line is in stack 5, not in the stack of #1460",
          },
          {
            open: [
              blocker,
              sibling,
              ...strayLine,
              openPullRequestIn(1462, "1462-off-line", { ...strayStack, position: 3, size: 3 }, "1300-x"),
            ],
            step: "stack",
            reason:
              "pull request #1462 is in stack 3 but not in the line of #1460, so an unstack would leave it out of every stack",
          },
          {
            open: [blocker, sibling, ...strayLine],
            input: { ...move, base: aboveStrayBranch },
            step: "base",
            reason: "the base 1461-above-stray is the head branch of #1461, which is in the line of #1460",
          },
        ];

        const outcomes = yield* Effect.forEach(cases, ({ open, input }) => restackWith(open, input), {
          concurrency: 1,
        });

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
