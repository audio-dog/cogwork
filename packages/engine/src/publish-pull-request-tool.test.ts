import { keyOf } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";

import { GitError } from "./git";
import {
  ahead,
  budgetCredential,
  callPublish,
  content,
  publicationTools,
  publishExecutor,
  publishWith,
  writeKey,
} from "./publish-pull-request-tool-fixtures";
import {
  belowBranch,
  issue,
  mergedBelow,
  openBelow,
  openPullRequest,
  runBranch,
  stackedOnBelow,
} from "./pull-request-publication-fixtures";
import * as RequestBudget from "./request-budget";
import type { PullRequestState } from "./source-control";
import { memoryLayer as workflowArtifactStoreLayer, WorkflowArtifactStore } from "./workflow-artifact-store";

const rejectedPush = new GitError({ command: "git push", message: "push rejected", retryable: false });
const closedBelow: PullRequestState = { state: "closed", headBranch: belowBranch, baseBranch: "main" };

describe("publish-pull-request engine tool", () => {
  it.effect("pushes the Run's branch and opens one pull request against the Workspace base branch", () =>
    Effect.gen(function* () {
      const published = yield* publishWith({}, content);

      assert.deepStrictEqual(published.result, {
        status: "published",
        number: 1500,
        url: "https://github.com/owner/repo/pull/1500",
        base: "main",
        created: true,
        stack: null,
      });
      assert.deepStrictEqual(published.pushed, [runBranch]);
      assert.deepStrictEqual(
        published.opened.map(({ headBranch, baseBranch, title, body, origin }) => ({
          headBranch,
          baseBranch,
          title,
          body,
          writeKey: origin.writeKey,
        })),
        [{ headBranch: runBranch, baseBranch: "main", ...content, writeKey }],
      );
      assert.deepStrictEqual(
        published.artifacts.map(({ kind, url, origin }) => ({
          kind,
          url,
          item: origin.item,
          writeKey: origin.writeKey,
        })),
        [
          {
            kind: "PullRequestOpened",
            url: "https://github.com/owner/repo/pull/1500",
            item: keyOf(issue),
            writeKey,
          },
        ],
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("pushes to an open pull request without a title or a body and opens nothing", () =>
    Effect.gen(function* () {
      const published = yield* publishWith({ existing: openPullRequest }, {});

      assert.deepStrictEqual(published, {
        result: {
          status: "published",
          number: 1490,
          url: "https://github.com/owner/repo/pull/1490",
          base: "main",
          created: false,
          stack: null,
        },
        pushed: [runBranch],
        opened: [],
        artifacts: [],
      });
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("returns the step and the reason of a failure, and opens nothing after it", () =>
    Effect.gen(function* () {
      const cases = [
        {
          scenario: { pushFailure: rejectedPush },
          input: content,
          expected: { step: "push", reason: "push rejected" },
          pushed: [runBranch],
        },
        {
          scenario: { divergence: { ahead: 0, behind: 0 } },
          input: content,
          expected: { step: "push", reason: `head ${runBranch} is not ahead of origin/main` },
          pushed: [],
        },
        {
          scenario: {
            stackedOn: stackedOnBelow,
            divergenceByBase: { main: ahead, [belowBranch]: { ahead: 0, behind: 0 } },
          },
          input: content,
          expected: { step: "push", reason: `head ${runBranch} is not ahead of origin/${belowBranch}` },
          pushed: [],
        },
        {
          scenario: { stackedOn: stackedOnBelow, below: { ...openBelow, headBranch: "production" } },
          input: content,
          expected: {
            step: "base",
            reason: `the pull request #1400 that the Work item is stacked on has head production, not the branch ${belowBranch} that the Engine cut from`,
          },
          pushed: [],
        },
        {
          scenario: { stackedOn: stackedOnBelow, below: closedBelow },
          input: content,
          expected: {
            step: "base",
            reason: "the pull request #1400 that the Work item is stacked on is closed without a merge",
          },
          pushed: [],
        },
        {
          scenario: { branch: "my-feature" },
          input: content,
          expected: {
            step: "push",
            reason:
              "branch my-feature does not belong to #1445, so the tool does not open a pull request from it",
          },
          pushed: [],
        },
        {
          scenario: { existing: { ...openPullRequest, headBranch: "my-feature" } },
          input: {},
          expected: {
            step: "find",
            reason: `the open pull request #1490 has head my-feature, not this Run's branch ${runBranch}`,
          },
          pushed: [],
        },
        {
          scenario: {},
          input: { title: "  ", body: "Closes #1445" },
          expected: {
            step: "input",
            reason: "a non-blank title and a body are required to open a pull request",
          },
          pushed: [],
        },
        {
          scenario: {},
          input: { title: "Publish the pull request" },
          expected: {
            step: "input",
            reason: "a non-blank title and a body are required to open a pull request",
          },
          pushed: [],
        },
      ] as const;

      const outcomes = yield* Effect.forEach(cases, ({ scenario, input }) => publishWith(scenario, input), {
        concurrency: 1,
      });

      assert.deepStrictEqual(
        outcomes.map(({ result, opened, artifacts }) => ({ result, opened, artifacts })),
        cases.map(({ expected }) => ({
          result: { status: "failed", ...expected },
          opened: [],
          artifacts: [],
        })),
      );
      assert.deepStrictEqual(
        outcomes.map(({ pushed }) => pushed),
        cases.map(({ pushed }) => [...pushed]),
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("returns rate-limited with the reset time when the request budget stops the tool", () =>
    Effect.gen(function* () {
      const budget = yield* RequestBudget.make;
      yield* budget.observe(budgetCredential, {
        resource: "core",
        limit: 5000,
        remaining: 0,
        resetAtMillis: 600_000,
      });

      const published = yield* publishWith({ findBudget: budget }, content);

      assert.deepStrictEqual(published.result, {
        status: "failed",
        step: "find",
        reason: `rate-limited: the request budget of ${budgetCredential} stops run-critical requests until 1970-01-01T00:10:00.000Z`,
      });
      assert.deepStrictEqual(published.pushed, []);
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("opens a stacked Work item's pull request on the branch below, then stacks it one time", () =>
    Effect.gen(function* () {
      const { tools, opened, stacked } = yield* publicationTools({ stackedOn: stackedOnBelow });

      const result = yield* callPublish(tools, content);

      assert.deepStrictEqual(
        {
          result,
          bases: (yield* Ref.get(opened)).map(({ baseBranch }) => baseBranch),
          stacked: yield* Ref.get(stacked),
        },
        {
          result: {
            status: "published",
            number: 1500,
            url: "https://github.com/owner/repo/pull/1500",
            base: belowBranch,
            created: true,
            stack: 7,
          },
          bases: [belowBranch],
          stacked: [[1400, 1500]],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("opens on the base the pull request below had when that pull request is merged", () =>
    Effect.gen(function* () {
      const { tools, opened, stacked } = yield* publicationTools({
        stackedOn: stackedOnBelow,
        below: mergedBelow,
      });

      const result = yield* callPublish(tools, content);

      assert.deepStrictEqual(
        {
          result,
          bases: (yield* Ref.get(opened)).map(({ baseBranch }) => baseBranch),
          stacked: yield* Ref.get(stacked),
        },
        {
          result: {
            status: "published",
            number: 1500,
            url: "https://github.com/owner/repo/pull/1500",
            base: "1399-lower",
            created: true,
            stack: null,
          },
          bases: ["1399-lower"],
          stacked: [],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("names the base found and the base expected, then publishes after the agent corrects it", () =>
    Effect.gen(function* () {
      const { tools, existing, stacked, recorder } = yield* publicationTools({
        stackedOn: stackedOnBelow,
        existing: openPullRequest,
      });

      const wrongBase = yield* callPublish(tools, {});
      const pushedBeforeCorrection = (yield* Ref.get(recorder.pushedBranches)).length;
      yield* Ref.set(existing, { ...openPullRequest, baseBranch: belowBranch });
      const corrected = yield* callPublish(tools, {});

      assert.deepStrictEqual(
        { wrongBase, pushedBeforeCorrection, corrected, stacked: yield* Ref.get(stacked) },
        {
          wrongBase: {
            status: "failed",
            step: "base",
            reason: `the open pull request #1490 has base main, but the expected base is ${belowBranch}`,
          },
          pushedBeforeCorrection: 0,
          corrected: {
            status: "published",
            number: 1490,
            url: "https://github.com/owner/repo/pull/1490",
            base: belowBranch,
            created: false,
            stack: 7,
          },
          stacked: [[1400, 1490]],
        },
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );

  it.effect("fails at the stack step with the pull request open, and a second call opens no second one", () =>
    Effect.gen(function* () {
      const { tools, opened, stacked } = yield* publicationTools({
        stackedOn: stackedOnBelow,
        stackFailsOnce: true,
      });

      const first = yield* callPublish(tools, content);
      const second = yield* callPublish(tools, content);

      assert.deepStrictEqual(
        {
          first,
          second,
          opened: (yield* Ref.get(opened)).length,
          stacked: yield* Ref.get(stacked),
        },
        {
          first: { status: "failed", step: "stack", reason: "GitHub refused the stack" },
          second: {
            status: "published",
            number: 1500,
            url: "https://github.com/owner/repo/pull/1500",
            base: belowBranch,
            created: false,
            stack: 7,
          },
          opened: 1,
          stacked: [
            [1400, 1500],
            [1400, 1500],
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

      const pending = Promise.resolve(publishExecutor(tools)(content));
      yield* Deferred.await(openGate.opening);
      const stopping = yield* Effect.forkChild(Scope.close(runScope, Exit.void));
      yield* Effect.yieldNow;
      yield* Deferred.succeed(openGate.release, undefined);
      yield* Fiber.join(stopping);
      yield* Effect.promise(() => pending.catch(() => undefined));

      assert.deepStrictEqual(
        (yield* (yield* WorkflowArtifactStore).all).map(({ kind, url }) => ({ kind, url })),
        [{ kind: "PullRequestOpened", url: "https://github.com/owner/repo/pull/1500" }],
      );
    }).pipe(Effect.provide(workflowArtifactStoreLayer)),
  );
});
