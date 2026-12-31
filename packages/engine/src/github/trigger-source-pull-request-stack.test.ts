import { Cause, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import type { CheckRun } from "../ci";
import { type ConditionState, isConditionState, type TriggerEvent } from "../trigger-source";
import { GitHubClient, type GitHubClientService, type RawPull } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import {
  pullClientLayer,
  pullDetail,
  registryState,
  subscription,
  trustedPull,
} from "./trigger-source-fixtures";

const behindBase = subscription("github.pull-request-stack-behind-base", "stack-behind-base");

interface Layer {
  readonly number: number;
  readonly behind?: boolean;
  readonly checks?: "passing" | "absent";
  readonly mergeableState?: string;
  readonly author?: string;
  readonly head?: string;
  readonly baseTip?: string;
}

const baseRefOf = (layers: ReadonlyArray<Layer>, index: number) => {
  const below = layers[index - 1];
  return below === undefined ? "main" : `branch-${below.number}`;
};

const headOf = ({ number, head }: Layer) => head ?? `head-${number}`;

const passingCheck: CheckRun = {
  name: "test",
  status: "completed",
  conclusion: "success",
  startedAtMillis: 2_500,
  detailsUrl: null,
  outputTitle: null,
  outputSummary: null,
};

const worldOf = (read: () => ReadonlyArray<Layer>, stacked = true) => {
  const listed = (): Array<RawPull> =>
    read().map((layer, index, layers) => ({
      ...trustedPull,
      number: layer.number,
      authorLogin: layer.author ?? "cogwork[bot]",
      headSha: headOf(layer),
      headRef: `branch-${layer.number}`,
      baseRef: baseRefOf(layers, index),
      stack: stacked ? { number: 3, position: index + 1, size: layers.length } : undefined,
    }));
  const layerWith = (holds: (layer: Layer) => boolean) => read().find(holds);
  const tipOf = (branch: string) => {
    const layer = layerWith(({ number }) => `branch-${number}` === branch);
    return layer === undefined ? (read()[0]?.baseTip ?? `tip-of-${branch}`) : headOf(layer);
  };
  return {
    listPulls: () => Effect.succeed(listed()),
    getPull: (_target, number) => {
      const pull = listed().find((candidate) => candidate.number === number);
      const mergeableState = layerWith((layer) => layer.number === number)?.mergeableState ?? "clean";
      return Effect.succeed(pullDetail(number, mergeableState, pull));
    },
    branchTip: (_target, branch) => Effect.succeed(tipOf(branch)),
    listCheckRuns: (_target, sha) =>
      Effect.succeed(layerWith((layer) => headOf(layer) === sha)?.checks === "absent" ? [] : [passingCheck]),
    containsCommit: (_target, headSha) =>
      Effect.succeed(layerWith((layer) => headOf(layer) === headSha)?.behind !== true),
    stackPullRequests: () => Effect.succeed(read().map(({ number }) => number)),
    listReviews: () => Effect.succeed([]),
  } satisfies Partial<GitHubClientService>;
};

const pullConditions = ({ key, conditions }: ConditionState) =>
  WorkItemRef.guards.PullRequest(key)
    ? conditions.map(({ revision, atMillis }) => ({ pull: key.number, revision, atMillis }))
    : [];

const conditionsByPull = (reports: Iterable<ConditionState | TriggerEvent>) =>
  [...reports].flatMap((report) => (isConditionState(report) ? pullConditions(report) : []));

const observedPolls = Effect.fn("test.observedPolls")(function* (polls: number, between: () => void) {
  const client = yield* GitHubClient;
  const reports = yield* Ref.make<ReadonlyArray<ConditionState | TriggerEvent>>([]);
  const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
  const observing = yield* source.observe([behindBase]).pipe(
    Stream.runForEach((report) => Ref.update(reports, (current) => [...current, report])),
    Effect.forkChild({ startImmediately: true }),
  );
  yield* Effect.yieldNow;
  yield* Effect.forEach(
    Array.from({ length: polls - 1 }),
    () => Effect.sync(between).pipe(Effect.andThen(TestClock.adjust("60 seconds"))),
    { concurrency: 1, discard: true },
  );
  yield* Fiber.interrupt(observing);
  return conditionsByPull(yield* Ref.get(reports));
});

const noChange = () => undefined;

const waitingPulls = Effect.fn("test.waitingPulls")(function* () {
  const conditions = yield* observedPolls(1, noChange);
  return conditions.map(({ pull }) => pull);
});

describe("pull request stack behind its base", () => {
  it.effect.each([
    {
      case: "reports the green bottom pull request that is behind, for a pull request above with no check run",
      layers: [{ number: 5, behind: true }, { number: 6 }, { number: 10, checks: "absent" as const }],
      waiting: [5],
    },
    {
      case: "reports the bottom pull request for a dirty pull request above",
      layers: [
        { number: 5, behind: true },
        { number: 6, behind: true, mergeableState: "dirty" },
      ],
      waiting: [5],
    },
    {
      case: "reports the lowest pull request that is behind when the ones below hold their base",
      layers: [
        { number: 5 },
        { number: 6, behind: true },
        { number: 10, behind: true, checks: "absent" as const },
      ],
      waiting: [6],
    },
    {
      case: "reports nothing for a healthy stack that is behind its base",
      layers: [
        { number: 5, behind: true },
        { number: 6, behind: true },
      ],
      waiting: [],
    },
    {
      case: "reports nothing for a pull request above the one that stops the stack",
      layers: [
        { number: 5, mergeableState: "dirty" },
        { number: 6, behind: true },
      ],
      waiting: [],
    },
    {
      case: "reports nothing while the lowest pull request that is behind is from another person",
      layers: [
        { number: 5, behind: true, author: "maintainer" },
        { number: 6, behind: true, checks: "absent" as const },
      ],
      waiting: [],
    },
  ])("$case", ({ layers, waiting }) =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* waitingPulls(), waiting);
    }).pipe(Effect.provide(pullClientLayer(worldOf(() => layers)))),
  );

  it.effect("reports nothing for a pull request in no stack that has no check run", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* waitingPulls(), []);
    }).pipe(
      Effect.provide(pullClientLayer(worldOf(() => [{ number: 5, behind: true, checks: "absent" }], false))),
    ),
  );

  const waiting: Layer = { number: 5, behind: true, checks: "absent" };
  const moves: ReadonlyArray<Layer> = [
    { number: 5, behind: true, checks: "absent", head: "pushed" },
    { number: 5, behind: true, checks: "absent", head: "pushed", baseTip: "main-2" },
  ];
  const moving: Array<Layer> = [];

  it.effect("gives a new revision for a new head, and a newer time only for a new base tip", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(10_000);
      moving.splice(0, moving.length, waiting);
      const pending = [...moves];
      const conditions = yield* observedPolls(3, () => {
        moving.splice(0, 1, ...pending.splice(0, 1));
      });

      assert.deepStrictEqual(conditions, [
        { pull: 5, revision: "stack-behind-base:head-5:tip-of-main", atMillis: 3_000 },
        { pull: 5, revision: "stack-behind-base:pushed:tip-of-main", atMillis: 3_000 },
        { pull: 5, revision: "stack-behind-base:pushed:main-2", atMillis: 130_000 },
      ]);
    }).pipe(Effect.provide(pullClientLayer(worldOf(() => moving)))),
  );

  const written: Array<Layer> = [];

  it.effect("keeps the condition in the read of one pull request after an engine write", () =>
    Effect.gen(function* () {
      written.splice(0, written.length, waiting, { number: 6, checks: "absent" });
      const client = yield* GitHubClient;
      const reports = yield* Ref.make<ReadonlyArray<ConditionState | TriggerEvent>>([]);
      const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
      const observing = yield* source.observe([behindBase]).pipe(
        Stream.runForEach((report) => Ref.update(reports, (current) => [...current, report])),
        Effect.forkChild({ startImmediately: true }),
      );
      yield* Effect.yieldNow;
      written.splice(0, 1, { number: 5, behind: true, head: "pushed" });

      yield* source.readNow!(
        WorkItemRef.cases.PullRequest.make({
          workspace: registryState.workspaces[0]!.config.id,
          number: 5,
        }),
      );
      yield* TestClock.adjust("1 second");
      yield* Fiber.interrupt(observing);

      assert.strictEqual(
        conditionsByPull(yield* Ref.get(reports)).at(-1)?.revision,
        "stack-behind-base:pushed:tip-of-main",
      );
    }).pipe(Effect.provide(pullClientLayer(worldOf(() => written)))),
  );

  it.effect.each([
    { case: "while the pull request is behind", behind: true, holds: true },
    { case: "no longer when its head holds the base tip", behind: false, holds: false },
  ])("still holds after a Run $case", ({ behind, holds }) =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
      const event: TriggerEvent = {
        key: WorkItemRef.cases.PullRequest.make({
          workspace: registryState.workspaces[0]!.config.id,
          number: 5,
        }),
        workspace: registryState.workspaces[0]!.config.id,
        entry: behindBase.entry,
        revision: "stack-behind-base:head-5:tip-of-main",
        atMillis: 3_000,
        cause: Cause.cases.Unknown.make({}),
      };

      assert.strictEqual(yield* source.stillHolds!(event, behindBase), holds);
    }).pipe(
      Effect.provide(
        pullClientLayer(
          worldOf(() => [
            { number: 5, behind },
            { number: 6, checks: "absent" },
          ]),
        ),
      ),
    ),
  );
});
