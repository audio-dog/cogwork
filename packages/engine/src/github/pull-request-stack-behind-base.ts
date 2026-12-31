import { Cause, keyOf, WorkflowCatalogKey, type WorkItemKey, WorkItemRef } from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as HashMap from "effect/HashMap";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";

import type { RegisteredWorkspace } from "../projector";
import { isolateProviderItemRead } from "../provider-trigger-source";
import type { ConditionState, TriggerSubscription } from "../trigger-source";
import type { GitHubClientService, GitHubRepoRef, RawPull } from "./client";
import type { PollStackReads } from "./pull-request-behind-merged";
import { conflictStartOf } from "./pull-request-conflicts";
import {
  type BaseTips,
  checkFactsOf,
  type KeptRead,
  readBaseTips,
  stackReadsOf,
} from "./pull-request-read-plan";

export const stackBehindBaseKey = WorkflowCatalogKey.make("github.pull-request-stack-behind-base");

const checkStartGrace = Duration.toMillis("5 minutes");

export type SeenWaits = HashMap.HashMap<WorkItemKey, { readonly atMillis: number } | null>;

interface StackRepository {
  readonly client: GitHubClientService;
  readonly target: GitHubRepoRef;
  readonly workspace: RegisteredWorkspace["config"];
  readonly actorLogin: string;
  readonly openPulls: ReadonlyArray<RawPull>;
  readonly stackPullRequests: PollStackReads["stackPullRequests"];
  readonly seen: Ref.Ref<SeenWaits>;
}

interface BasedRepository extends StackRepository {
  readonly baseTips: BaseTips;
}

type CheckedPull = Pick<KeptRead, "number" | "updatedAtMillis" | "checks" | "mergeableState">;

const stoppedIn = (line: ReadonlyArray<CheckedPull>, pushedBefore: number) => {
  const checked = line.some(({ checks }) => !checks.absent);
  const stops = ({ checks, mergeableState, updatedAtMillis }: CheckedPull) => {
    const missingCheck = checked && checks.absent && updatedAtMillis <= pushedBefore;
    return missingCheck || mergeableState === "dirty";
  };
  return new Set(line.flatMap((pull) => (stops(pull) ? [pull.number] : [])));
};

export const observesStackBehindBase = (
  selected: ReadonlyArray<TriggerSubscription>,
  workspace: RegisteredWorkspace["config"],
) => !workspace.linearHistory && selected.some(({ entry }) => entry === stackBehindBaseKey);

const itemOf = ({ workspace }: StackRepository, number: number) =>
  keyOf(WorkItemRef.cases.PullRequest.make({ workspace: workspace.id, number }, { disableChecks: true }));

const rememberHeldBase = (seen: Ref.Ref<SeenWaits>, item: WorkItemKey) =>
  Ref.update(seen, (waits) => HashMap.set(waits, item, null));

const lacksBaseTip = (repository: BasedRepository) => (pull: RawPull) => {
  const { client, target, baseTips, seen } = repository;
  const baseTip = baseTips.get(pull.baseRef);
  if (baseTip === undefined) return Effect.succeed(false);
  return client.containsCommit(target, pull.headSha, baseTip).pipe(
    Effect.tap((holds) => (holds ? rememberHeldBase(seen, itemOf(repository, pull.number)) : Effect.void)),
    Effect.map((holds) => !holds),
  );
};

const waitingPullOf = Effect.fn("GitHubPullRequestTriggerSource.waitingPullOf")(function* (
  repository: BasedRepository,
  stack: number,
  stopped: ReadonlySet<number>,
) {
  const open = new Map(repository.openPulls.map((pull) => [pull.number, pull]));
  const line = (yield* repository.stackPullRequests(stack)).flatMap((number) => open.get(number) ?? []);
  const reach = line.slice(0, line.findLastIndex(({ number }) => stopped.has(number)) + 1);
  const bottomLast = [...reach.slice(1), ...reach.slice(0, 1)];
  return yield* Effect.findFirst(
    bottomLast.filter(({ authorLogin }) => authorLogin === repository.actorLogin),
    lacksBaseTip(repository),
  );
});

const conditionOf = (pull: RawPull, baseTip: string, atMillis: number) =>
  ({
    entry: stackBehindBaseKey,
    parameters: [],
    revision: `stack-behind-base:${pull.headSha}:${baseTip}`,
    cause: Cause.cases.Unknown.make({}),
    atMillis,
  }) satisfies ConditionState["conditions"][number];

const waitDatedAt = (item: WorkItemKey, firstSeenAtMillis: number, now: number) => (seen: SeenWaits) => {
  const atMillis = conflictStartOf(seen, item, firstSeenAtMillis, now);
  return [atMillis, HashMap.set(seen, item, { atMillis })] as const;
};

const notWaiting = (item: WorkItemKey) => (seen: SeenWaits) =>
  HashMap.has(seen, item) ? seen : HashMap.set(seen, item, null);

const stackConditionOf = (repository: BasedRepository, now: number, waiting: ReadonlySet<number>) =>
  Effect.fn("GitHubPullRequestTriggerSource.stackConditionOf")(function* (pull: RawPull) {
    const item = itemOf(repository, pull.number);
    const awaitedTip = waiting.has(pull.number) ? repository.baseTips.get(pull.baseRef) : undefined;
    if (awaitedTip === undefined) {
      yield* Ref.update(repository.seen, notWaiting(item));
      return [];
    }
    const atMillis = yield* Ref.modify(repository.seen, waitDatedAt(item, pull.updatedAtMillis, now));
    return [{ pull, condition: conditionOf(pull, awaitedTip, atMillis) }];
  });

const stackConditionsOf = Effect.fn("GitHubPullRequestTriggerSource.stackConditionsOf")(function* (
  repository: BasedRepository,
  now: number,
  waiting: ReadonlySet<number>,
) {
  const added = yield* Effect.forEach(
    repository.openPulls.filter(
      ({ authorLogin, stack }) => authorLogin === repository.actorLogin && stack != null,
    ),
    stackConditionOf(repository, now, waiting),
    { concurrency: 1 },
  );
  return added.flat();
});

const stackLabel = (stack: number) => `stack #${stack}`;

const stoppedStackOf =
  (openPulls: ReadonlyArray<RawPull>, reads: ReadonlyMap<number, KeptRead>, pushedBefore: number) =>
  (stack: number) => {
    const line = openPulls.flatMap((pull) =>
      pull.stack?.number === stack ? (reads.get(pull.number) ?? []) : [],
    );
    return { stack, stopped: stoppedIn(line, pushedBefore) };
  };

export const pollStackConditions = Effect.fn("GitHubPullRequestTriggerSource.pollStackConditions")(function* (
  repository: BasedRepository,
  now: number,
  reads: ReadonlyMap<number, KeptRead>,
) {
  const stacks = stackReadsOf(repository.openPulls)
    .map(stoppedStackOf(repository.openPulls, reads, now - checkStartGrace))
    .filter(({ stopped }) => stopped.size > 0);
  const [waiting, failures] = Arr.separate(
    yield* Effect.forEach(
      stacks,
      ({ stack, stopped }) =>
        isolateProviderItemRead(
          { source: "github", workspace: repository.workspace.id, item: stackLabel(stack) },
          Effect.map(waitingPullOf(repository, stack, stopped), Option.toArray),
        ),
      { concurrency: 1 },
    ),
  );
  const failedStacks = new Set(failures.map(({ item }) => item));
  return {
    added: yield* stackConditionsOf(repository, now, new Set(waiting.flat().map(({ number }) => number))),
    unread: repository.openPulls.filter(
      ({ stack }) => stack != null && failedStacks.has(stackLabel(stack.number)),
    ),
    failures: failures.map(({ message }) => message),
  };
});

const checkedNow = Effect.fn("GitHubPullRequestTriggerSource.checkedNow")(function* (
  client: GitHubClientService,
  target: GitHubRepoRef,
  { number, headSha, updatedAtMillis }: RawPull,
) {
  const checks = checkFactsOf(yield* client.listCheckRuns(target, headSha));
  const { mergeableState } = yield* client.getPull(target, number);
  return { number, updatedAtMillis, checks, mergeableState };
});

export const stackConditionNow = Effect.fn("GitHubPullRequestTriggerSource.stackConditionNow")(function* (
  repository: StackRepository,
  selected: ReadonlyArray<TriggerSubscription>,
  pull: RawPull,
  now: number,
  settledOnly: boolean,
) {
  const { client, target, workspace, actorLogin, openPulls } = repository;
  const observed = observesStackBehindBase(selected, workspace) && pull.authorLogin === actorLogin;
  const stack = observed ? pull.stack : undefined;
  if (stack == null) return [];
  const ownTips = yield* readBaseTips(client, target, [pull]);
  if (!(yield* lacksBaseTip({ ...repository, baseTips: ownTips })(pull))) return [];
  const line = openPulls.filter((open) => open.stack?.number === stack.number);
  const checked = yield* Effect.forEach(line, (open) => checkedNow(client, target, open), { concurrency: 1 });
  const stopped = stoppedIn(checked, settledOnly ? now - checkStartGrace : Number.POSITIVE_INFINITY);
  if (stopped.size === 0) return [];
  const baseTips = yield* readBaseTips(client, target, line);
  const based = { ...repository, baseTips };
  const waiting = yield* waitingPullOf(based, stack.number, stopped);
  if (Option.getOrUndefined(waiting)?.number !== pull.number) return [];
  const added = yield* stackConditionsOf(based, now, new Set([pull.number]));
  return added.flatMap((entry) => (entry.pull.number === pull.number ? [entry.condition] : []));
});
