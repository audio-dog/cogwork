import { BranchName, keyOf } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";

import { GitError } from "./git";
import {
  blocker,
  blockerBranch,
  callPublish,
  content,
  executorOf,
  ownPullRequest,
  publicationTools,
  publishWith,
  rateLimited,
  sibling,
  siblingBranch,
  urlOf,
  writeKey,
} from "./publish-pull-request-tool-fixtures";
import { issue, openPullRequestIn, runBranch } from "./pull-request-publication-fixtures";
import { memoryLayer as workflowArtifactStoreLayer, WorkflowArtifactStore } from "./workflow-artifact-store";

const rejectedPush = new GitError({ command: "git push", message: "push rejected", retryable: false });
const staleLease = new GitError({
  command: "git push",
  message: `the remote branch ${runBranch} has a commit that the last fetch did not see`,
  retryable: false,
});
const staleRecord = { pullRequest: 1400, headBranch: BranchName.make(blockerBranch), stack: 7 };

const publicationsOf = Effect.fn("test.publicationsOf")(function* () {
  return (yield* (yield* WorkflowArtifactStore).all).flatMap(({ origin, publication, issue: number }) =>
    publication ? [{ issue: number, writeKey: origin.writeKey, ...publication }] : [],
  );
});

describe("publish-pull-request engine tool", () => {
  it.effect("opens one pull request on the Workspace base branch and records the publication", () =>
    Effect.gen(function* () {
      const published = yield* publishWith({}, content);

      assert.deepStrictEqual(
        {
          result: published.result,
          pushed: published.pushed,
          writes: published.writes,
          artifacts: published.artifacts.map(({ kind, origin, publication }) => ({
            kind,
            item: origin.item,
            writeKey: origin.writeKey,
            publication,
          })),
        },
        {
          result: {
            status: "published",
            number: 1500,
            url: urlOf(1500),
            created: true,
            base: "main",
            stack: null,
          },
          pushed: [runBranch],
          writes: [`open ${runBranch} on main`],
          artifacts: [
            { kind: "PullRequestOpened", item: keyOf(issue), writeKey, publication: undefined },
            {
              kind: "PullRequestUpdated",
              item: keyOf(issue),
              writeKey: `${writeKey}:publication`,
              publication: { base: "main", stack: null, cutFrom: "cut-main" },
            },
          ],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect(
    "with no base, publishes on the current top of the blockers' stack, not the top at the Claim",
    () =>
      Effect.gen(function* () {
        const published = yield* publishWith(
          { open: [blocker, sibling], blockers: ["#1400"], stackedOn: staleRecord },
          content,
        );

        assert.deepStrictEqual(
          { result: published.result, writes: published.writes },
          {
            result: {
              status: "published",
              number: 1500,
              url: urlOf(1500),
              created: true,
              base: siblingBranch,
              stack: 7,
            },
            writes: [`open ${runBranch} on ${siblingBranch}`, "stack #1500 above #1450"],
          },
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect(
    "replays the stale record: the item fails before it publishes, a sibling publishes on top, and the retry publishes on the new top with no second stack",
    () =>
      Effect.gen(function* () {
        const { tools, open, writes } = yield* publicationTools({
          open: [{ ...blocker, stack: null }],
          blockers: ["#1400"],
          stackedOn: { ...staleRecord, stack: null },
          pushFailsOnce: rejectedPush,
        });

        const failed = yield* callPublish(tools, content);
        yield* Ref.set(open, [blocker, sibling]);
        const retried = yield* callPublish(tools, content);

        assert.deepStrictEqual(
          {
            failed,
            retried,
            writes: yield* Ref.get(writes),
            stacks: [...new Set((yield* Ref.get(open)).map(({ stack }) => stack?.number ?? null))],
          },
          {
            failed: { status: "failed", step: "push", reason: "push rejected", reached: [] },
            retried: {
              status: "published",
              number: 1500,
              url: urlOf(1500),
              created: true,
              base: siblingBranch,
              stack: 7,
            },
            writes: [`open ${runBranch} on ${siblingBranch}`, "stack #1500 above #1450"],
            stacks: [7],
          },
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("with a base, publishes on it and places the pull request in that base's stack", () =>
    Effect.gen(function* () {
      const lone = openPullRequestIn(1420, "1420-lone", null);
      const cases = [
        {
          base: siblingBranch,
          writes: [`open ${runBranch} on ${siblingBranch}`, "stack #1500 above #1450"],
          stack: 7,
        },
        {
          base: "1420-lone",
          writes: [`open ${runBranch} on 1420-lone`, "stack #1500 above #1420"],
          stack: 99,
        },
      ];

      const outcomes = yield* Effect.forEach(
        cases,
        ({ base }) =>
          publishWith({ open: [blocker, sibling, lone], blockers: ["#1400"] }, { ...content, base }),
        { concurrency: 1 },
      );

      assert.deepStrictEqual(
        outcomes.map(({ result, writes }) => ({ result, writes })),
        cases.map(({ base, writes, stack }) => ({
          result: { status: "published", number: 1500, url: urlOf(1500), created: true, base, stack },
          writes,
        })),
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("moves its own open pull request that is in no stack to the base that the agent names", () =>
    Effect.gen(function* () {
      const published = yield* publishWith(
        { open: [blocker, sibling, ownPullRequest({ baseBranch: blockerBranch })], blockers: ["#1400"] },
        { base: siblingBranch },
      );

      assert.deepStrictEqual(
        { result: published.result, writes: published.writes, pushed: published.pushed },
        {
          result: {
            status: "published",
            number: 1490,
            url: urlOf(1490),
            headBranch: runBranch,
            baseBranch: blockerBranch,
            created: false,
            base: siblingBranch,
            stack: 7,
          },
          writes: [`base #1490 ${siblingBranch}`, "stack #1490 above #1450"],
          pushed: [runBranch],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("keeps the base of its own pull request that is already in the blockers' stack", () =>
    Effect.gen(function* () {
      const inStackOfThree = (position: number) => ({ number: 7, position, size: 3 });
      const placed = ownPullRequest({ baseBranch: blockerBranch, stack: inStackOfThree(2) });
      const above = openPullRequestIn(1495, "1495-above", inStackOfThree(3), runBranch);

      const published = yield* publishWith(
        { open: [{ ...blocker, stack: inStackOfThree(1) }, placed, above], blockers: ["#1400"] },
        {},
      );

      assert.deepStrictEqual(
        { result: published.result, writes: published.writes, pushed: published.pushed },
        {
          result: {
            status: "published",
            number: 1490,
            url: urlOf(1490),
            headBranch: runBranch,
            baseBranch: blockerBranch,
            created: false,
            base: blockerBranch,
            stack: 7,
          },
          writes: [],
          pushed: [runBranch],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect(
    "pushes with a lease when the agent asks for force, and returns the cause when the lease fails",
    () =>
      Effect.gen(function* () {
        const forced = yield* publicationTools({ open: [ownPullRequest()] });
        const forcedResult = yield* callPublish(forced.tools, { force: true });
        const stale = yield* publishWith(
          { open: [ownPullRequest()], forcePushFailure: staleLease },
          { force: true },
        );

        assert.deepStrictEqual(
          {
            forced: forcedResult,
            leasePushed: yield* Ref.get(forced.recorder.forcePushedBranches),
            plainPushed: (yield* Ref.get(forced.recorder.pushedBranches)).length,
            stale: stale.result,
          },
          {
            forced: {
              status: "published",
              number: 1490,
              url: urlOf(1490),
              headBranch: runBranch,
              baseBranch: "main",
              created: false,
              base: "main",
              stack: null,
            },
            leasePushed: [runBranch],
            plainPushed: 0,
            stale: { status: "failed", step: "push", reason: staleLease.message, reached: [] },
          },
        );
      }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("refuses a pull request that another person opened, and changes nothing", () =>
    Effect.gen(function* () {
      const published = yield* publishWith(
        { open: [ownPullRequest({ author: "person", byConnectedAccount: false })] },
        { base: "main" },
      );

      assert.deepStrictEqual(published, {
        result: {
          status: "failed",
          step: "author",
          reason:
            "pull request #1490 was opened by person, not by the connected account, so the tool changes nothing on it",
          reached: [],
        },
        pushed: [],
        writes: [],
        artifacts: [],
      });
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("returns each failure as data with its step, its reason, and the steps it completed", () =>
    Effect.gen(function* () {
      const otherStack = openPullRequestIn(1410, "1410-other", { number: 8, position: 1, size: 1 });
      const stackedElsewhere = ownPullRequest({
        baseBranch: "1300-elsewhere",
        stack: { number: 3, position: 2, size: 2 },
      });
      const cases = [
        {
          scenario: { divergence: { ahead: 0, behind: 0 } },
          input: content,
          expected: {
            status: "failed",
            step: "push",
            reason: `head ${runBranch} is not ahead of origin/main`,
            reached: [],
          },
        },
        {
          scenario: { branch: "my-feature" },
          input: content,
          expected: {
            status: "failed",
            step: "push",
            reason:
              "branch my-feature does not belong to #1445, so the tool does not open a pull request from it",
            reached: [],
          },
        },
        {
          scenario: {},
          input: { title: "Publish the pull request" },
          expected: {
            status: "failed",
            step: "input",
            reason: "a non-blank title and a body are required to open a pull request",
            reached: [],
          },
        },
        {
          scenario: {},
          input: { ...content, base: "nowhere" },
          expected: {
            status: "failed",
            step: "base",
            reason:
              "no open pull request has head nowhere: name the Workspace base branch main or the head branch of an open pull request",
            reached: [],
          },
        },
        {
          scenario: { open: [blocker, otherStack], blockers: ["#1400", "#1410"] },
          input: content,
          expected: {
            status: "failed",
            step: "base",
            reason:
              "the pull requests of the blockers are in 2 stacks, with tops #1400, #1410: name the base",
            reached: [],
          },
        },
        {
          scenario: { open: [blocker, stackedElsewhere] },
          input: { base: blockerBranch },
          expected: {
            status: "failed",
            step: "stack",
            reason:
              "pull request #1490 is in stack 3 on base 1300-elsewhere, and GitHub takes a pull request out of a stack only when it unstacks the whole stack",
            reached: [],
          },
        },
        {
          scenario: { openFailure: rateLimited },
          input: content,
          expected: {
            status: "rate-limited",
            step: "find",
            reason: rateLimited.message,
            retryAt: "1970-01-01T00:10:00.000Z",
            reached: [],
          },
        },
      ];

      const outcomes = yield* Effect.forEach(cases, ({ scenario, input }) => publishWith(scenario, input), {
        concurrency: 1,
      });

      assert.deepStrictEqual(
        outcomes.map(({ result, writes, artifacts }) => ({ result, writes, artifacts })),
        cases.map(({ expected }) => ({ result: expected, writes: [], artifacts: [] })),
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("fails at the stack step with the pull request open, and a second call opens no second one", () =>
    Effect.gen(function* () {
      const { tools, writes } = yield* publicationTools({
        open: [blocker],
        blockers: ["#1400"],
        stackFailsOnce: true,
      });

      const first = yield* callPublish(tools, content);
      const second = yield* callPublish(tools, content);

      assert.deepStrictEqual(
        { first, second, writes: yield* Ref.get(writes), publications: yield* publicationsOf() },
        {
          first: {
            status: "failed",
            step: "stack",
            reason: "GitHub refused the stack",
            reached: ["push", "open"],
          },
          second: {
            status: "published",
            number: 1500,
            url: urlOf(1500),
            headBranch: runBranch,
            baseBranch: blockerBranch,
            created: false,
            base: blockerBranch,
            stack: 7,
          },
          writes: [`open ${runBranch} on ${blockerBranch}`, "stack #1500 above #1400"],
          publications: [
            {
              issue: "#1500",
              writeKey: `${writeKey}:publication`,
              base: blockerBranch,
              stack: 7,
              cutFrom: "cut-blocker",
            },
          ],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("records a pull request it opened when the Run stops during the call", () =>
    Effect.gen(function* () {
      const openGate = { opening: yield* Deferred.make<void>(), release: yield* Deferred.make<void>() };
      const runScope = yield* Scope.make();
      const { tools } = yield* publicationTools({ openGate }).pipe(Scope.provide(runScope));

      const pending = Promise.resolve(executorOf(tools, "publish-pull-request")(content));
      yield* Deferred.await(openGate.opening);
      const stopping = yield* Effect.forkChild(Scope.close(runScope, Exit.void));
      yield* Effect.yieldNow;
      yield* Deferred.succeed(openGate.release, undefined);
      yield* Fiber.join(stopping);
      yield* Effect.promise(() => pending.catch(() => undefined));

      assert.deepStrictEqual(
        (yield* (yield* WorkflowArtifactStore).all).map(({ kind, url }) => ({ kind, url })),
        [{ kind: "PullRequestOpened", url: urlOf(1500) }],
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );
});
