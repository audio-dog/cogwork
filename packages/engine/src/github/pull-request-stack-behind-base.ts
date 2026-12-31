import { Cause, keyOf, WorkflowCatalogKey, type WorkItemKey, WorkItemRef } from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as HashMap from "effect/HashMap";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";

import type { RegisteredWorkspace } from "../projector";
import { isolateProviderItemRead } from "../provider-trigger-source";
import type { ConditionState, TriggerSubscription } from "../trigger-source";
import type { GitHubClientService, GitHubRepoRef, RawPull } from "./client";
import type { PollStackReads } from "./pull-request-behind-merged";
import { checkFactsOf, type KeptRead, stackReadsOf } from "./pull-request-read-plan";

export const stackBehindBaseKey = WorkflowCatalogKey.make("github.pull-request-stack-behind-base");

interface SeenBaseTip {
  readonly baseTip: string;
  readonly atMillis: number;
}

export type SeenBaseTips = HashMap.HashMap<WorkItemKey, SeenBaseTip>;

export type BaseTips = ReadonlyMap<string | undefined, string>;

type StackCondition = ConditionState["conditions"][number];

export interface StackRepository {
  readonly client: GitHubClientService;
  readonly target: GitHubRepoRef;
  readonly workspace: RegisteredWorkspace["config"]["id"];
  readonly openPulls: ReadonlyArray<RawPull>;
  readonly baseTips: BaseTips;
  readonly stackPullRequests: PollStackReads["stackPullRequests"];
}

export const stopsStack = ({ checks, mergeableState }: Pick<KeptRead, "checks" | "mergeableState">) =>
  checks.absent || mergeableState === "dirty";

export const observesStackBehindBase = (selected: ReadonlyArray<TriggerSubscription>) =>
  selected.some(({ entry }) => entry === stackBehindBaseKey);

const ownStacked = (actorLogin: string) => (pull: RawPull) =>
  pull.authorLogin === actorLogin && pull.stack != null;

const lacksBaseTip =
  ({ client, target, baseTips }: StackRepository) =>
  (layer: RawPull) => {
    const baseTip = baseTips.get(layer.baseRef);
    return baseTip === undefined
      ? Effect.succeed(false)
      : Effect.map(client.containsCommit(target, layer.headSha, baseTip), (holds) => !holds);
  };

// A layer above cannot take a base that has not taken its own base, so only the lowest one that is behind waits.
export const lowestBehindOfStack = Effect.fn("GitHubPullRequestTriggerSource.lowestBehindOfStack")(function* (
  repository: StackRepository,
  stack: number,
  stopped: ReadonlySet<number>,
) {
  const open = new Map(repository.openPulls.map((pull) => [pull.number, pull]));
  const layers = (yield* repository.stackPullRequests(stack)).flatMap((number) => open.get(number) ?? []);
  const highestStopped = layers.findLastIndex(({ number }) => stopped.has(number));
  return yield* Effect.findFirst(layers.slice(0, highestStopped + 1), lacksBaseTip(repository));
});

const baseTipSeenAt =
  (item: WorkItemKey, baseTip: string, firstSeenAtMillis: number, now: number) => (seen: SeenBaseTips) => {
    const known = Option.getOrUndefined(HashMap.get(seen, item));
    if (known?.baseTip === baseTip) return [known.atMillis, seen] as const;
    // A daemon restart forgets the tips it saw; dating them now would wake every parked pull request.
    const atMillis = known === undefined ? firstSeenAtMillis : now;
    return [atMillis, HashMap.set(seen, item, { baseTip, atMillis })] as const;
  };

const datedByBaseTip =
  ({ workspace, baseTips }: StackRepository, seen: Ref.Ref<SeenBaseTips>, now: number) =>
  (pull: RawPull) => {
    const baseTip = baseTips.get(pull.baseRef);
    if (baseTip === undefined) return Effect.succeed([]);
    const item = keyOf(
      WorkItemRef.cases.PullRequest.make({ workspace, number: pull.number }, { disableChecks: true }),
    );
    return Ref.modify(seen, baseTipSeenAt(item, baseTip, pull.updatedAtMillis, now)).pipe(
      Effect.map((atMillis) => [{ pull, baseTip, atMillis }]),
    );
  };

const conditionOf = (pull: RawPull, baseTip: string, atMillis: number): StackCondition => ({
  entry: stackBehindBaseKey,
  parameters: [],
  revision: `stack-behind-base:${pull.headSha}:${baseTip}`,
  cause: Cause.cases.Unknown.make({}),
  atMillis,
});

export const stackConditionsOf = Effect.fn("GitHubPullRequestTriggerSource.stackConditionsOf")(function* (
  repository: StackRepository,
  actorLogin: string,
  seen: Ref.Ref<SeenBaseTips>,
  now: number,
  waiting: ReadonlySet<number>,
) {
  const dated = yield* Effect.forEach(
    repository.openPulls.filter(ownStacked(actorLogin)),
    datedByBaseTip(repository, seen, now),
    { concurrency: 1 },
  );
  return dated
    .flat()
    .flatMap(({ pull, baseTip, atMillis }) =>
      waiting.has(pull.number) ? [{ pull, condition: conditionOf(pull, baseTip, atMillis) }] : [],
    );
});

const stopsStackNow = Effect.fn("GitHubPullRequestTriggerSource.stopsStackNow")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  pull: RawPull,
) {
  const checks = checkFactsOf(yield* client.listCheckRuns(target, pull.headSha));
  const { mergeableState } = yield* client.getPull(target, pull.number);
  return stopsStack({ checks, mergeableState });
});

export const stackConditionNow = Effect.fn("GitHubPullRequestTriggerSource.stackConditionNow")(function* (
  repository: Omit<StackRepository, "baseTips">,
  selected: ReadonlyArray<TriggerSubscription>,
  pull: RawPull,
  actorLogin: string,
  seen: Ref.Ref<SeenBaseTips>,
  now: number,
) {
  const applies = observesStackBehindBase(selected) && ownStacked(actorLogin)(pull);
  if (!applies || pull.stack == null) return [];
  const { client, target, openPulls } = repository;
  const layers = openPulls.filter((open) => open.stack?.number === pull.stack?.number);
  const stopped = yield* Effect.filter(layers, (layer) => stopsStackNow(client, target, layer), {
    concurrency: 1,
  });
  if (stopped.length === 0) return [];
  const baseTips: BaseTips = new Map(
    yield* Effect.forEach(
      layers.flatMap(({ baseRef }) => (baseRef === undefined ? [] : [baseRef])),
      (baseRef) => Effect.map(client.branchTip(target, baseRef), (tip) => [baseRef, tip] as const),
      { concurrency: 1 },
    ),
  );
  const reads = { ...repository, baseTips };
  const lowest = yield* lowestBehindOfStack(
    reads,
    pull.stack.number,
    new Set(stopped.map(({ number }) => number)),
  );
  if (Option.getOrUndefined(lowest)?.number !== pull.number) return [];
  const added = yield* stackConditionsOf(reads, actorLogin, seen, now, new Set([pull.number]));
  return added.map(({ condition }) => condition);
});

const stackLabel = (stack: number) => `stack #${stack}`;

export const pollStackConditions = Effect.fn("GitHubPullRequestTriggerSource.pollStackConditions")(function* (
  repository: StackRepository,
  actorLogin: string,
  seen: Ref.Ref<SeenBaseTips>,
  now: number,
  facts: ReadonlyArray<KeptRead>,
) {
  const stopped = new Set(facts.flatMap((read) => (stopsStack(read) ? [read.number] : [])));
  const [lowest, failures] = Arr.separate(
    yield* Effect.forEach(
      stackReadsOf(repository.openPulls.filter(({ number }) => stopped.has(number))),
      (stack) =>
        isolateProviderItemRead(
          { source: "github", workspace: repository.workspace, item: stackLabel(stack) },
          Effect.map(lowestBehindOfStack(repository, stack, stopped), Option.toArray),
        ),
      { concurrency: 1 },
    ),
  );
  const waiting = new Set(lowest.flat().map(({ number }) => number));
  const failedStacks = new Set(failures.map(({ item }) => item));
  return {
    added: yield* stackConditionsOf(repository, actorLogin, seen, now, waiting),
    unread: repository.openPulls.filter(
      ({ stack }) => stack != null && failedStacks.has(stackLabel(stack.number)),
    ),
    failures: failures.map(({ message }) => message),
  };
});
