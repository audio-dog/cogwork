import type { WorkspaceId } from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import { providerModifiedSinceGraceMillis, providerPollInterval } from "../provider-trigger-source";
import type { LinearClientService } from "./client";
import type { LabelledIssue } from "./client-issue-mapping";
import { isResolvedState, issuePageSize } from "./client-queries";
import type { LinearTeamRef } from "./client-transport";

interface LabelScope {
  readonly label: string;
  readonly assigneeIds: ReadonlyArray<string> | undefined;
}

interface LabelledLevel {
  readonly items: ReadonlyMap<string, LabelledIssue>;
  readonly changedSinceMillis: number;
  readonly passAfter: string | null;
  readonly passSeen: ReadonlySet<string>;
}

const designTargetIssues = 10_000;
const fullPassPolls = Duration.toMillis(Duration.minutes(15)) / Duration.toMillis(providerPollInterval);
const rollingPagesPerPoll = Math.ceil(designTargetIssues / issuePageSize / fullPassPolls);

const holdsLabel = (scope: LabelScope) => (issue: LabelledIssue) => {
  const assigned = scope.assigneeIds?.some((id) => issue.assignees.includes(id)) ?? true;
  return !isResolvedState(issue.stateType) && issue.labels.includes(scope.label) && assigned;
};

const keyed = (issues: ReadonlyArray<LabelledIssue>) =>
  issues.map((issue) => [issue.identifier, issue] as const);

const passStep =
  (pageLimit: number, cursor: { readonly read: number }) =>
  <P extends { readonly after: string | null }>(page: P) => {
    const read = cursor.read + 1;
    const morePages = page.after !== null && read < pageLimit;
    const next = morePages ? Option.some({ after: page.after, read }) : Option.none();
    return [[page], next] as const;
  };

const withLevel = (key: string, level: LabelledLevel) => (levels: ReadonlyMap<string, LabelledLevel>) =>
  new Map(levels).set(key, level);

export const labelledReadsOf = (client: LinearClientService) => {
  const levels = Ref.makeUnsafe<ReadonlyMap<string, LabelledLevel>>(new Map());

  const readPass = (target: LinearTeamRef, scope: LabelScope, after: string | null, pageLimit: number) =>
    Stream.paginate({ after, read: 0 }, (cursor) =>
      Effect.map(
        client.labelledIssuePage(target, scope.label, scope.assigneeIds, cursor.after),
        passStep(pageLimit, cursor),
      ),
    ).pipe(Stream.runCollect);

  const seed = Effect.fn("linear.seedLabelled")(function* (
    target: LinearTeamRef,
    scope: LabelScope,
    startedAtMillis: number,
  ) {
    const pages = yield* readPass(target, scope, null, Number.POSITIVE_INFINITY);
    return {
      items: new Map(keyed(pages.flatMap(({ issues }) => issues))),
      changedSinceMillis: startedAtMillis,
      passAfter: null,
      passSeen: new Set(),
    } satisfies LabelledLevel;
  });

  const blockedByChange = Effect.fn("linear.blockedByChange")(function* (
    target: LinearTeamRef,
    level: LabelledLevel,
    sinceMillis: number,
  ) {
    const blocked = [...level.items.values()].filter(({ blockerIds }) => blockerIds.length > 0);
    if (blocked.length === 0) return [];
    const changedBlockers = new Set(yield* client.blockersChangedSince(target, sinceMillis));
    return blocked.filter(({ blockerIds }) => blockerIds.some((id) => changedBlockers.has(id)));
  });

  const advance = Effect.fn("linear.advanceLabelled")(function* (
    target: LinearTeamRef,
    scope: LabelScope,
    level: LabelledLevel,
    startedAtMillis: number,
  ) {
    const pages = yield* readPass(target, scope, level.passAfter, rollingPagesPerPoll);
    const passed = pages.flatMap(({ issues }) => issues);
    const passAfter = pages.at(-1)?.after ?? null;
    const readWholeSet = level.passAfter === null && passAfter === null;
    if (readWholeSet) {
      return { ...level, items: new Map(keyed(passed)), changedSinceMillis: startedAtMillis };
    }

    const sinceMillis = level.changedSinceMillis - providerModifiedSinceGraceMillis;
    const changed = yield* client.issuesChangedSince(target, sinceMillis);
    const dependents = yield* blockedByChange(target, level, sinceMillis);
    const reread =
      dependents.length === 0
        ? []
        : yield* client.issuesById(
            target,
            dependents.map(({ id }) => id),
          );

    const fresh = [...changed, ...reread];
    const holds = holdsLabel(scope);
    const gone = new Set(fresh.flatMap((issue) => (holds(issue) ? [] : [issue.identifier])));
    const held = fresh.filter(holds);
    const items = new Map([
      ...[...level.items, ...keyed(passed)].filter(([identifier]) => !gone.has(identifier)),
      ...keyed(held),
    ]);
    const passSeen = new Set([
      ...level.passSeen,
      ...[...passed, ...held].map(({ identifier }) => identifier),
    ]);
    const passComplete = passAfter === null;
    return {
      items: passComplete ? new Map([...items].filter(([identifier]) => passSeen.has(identifier))) : items,
      changedSinceMillis: startedAtMillis,
      passAfter,
      passSeen: passComplete ? new Set() : passSeen,
    } satisfies LabelledLevel;
  });

  const restartPass = (key: string, level: LabelledLevel) =>
    Ref.update(levels, withLevel(key, { ...level, passAfter: null, passSeen: new Set() }));

  return Effect.fn("linear.readLabelled")(function* (
    workspace: WorkspaceId,
    target: LinearTeamRef,
    scope: LabelScope,
  ) {
    const assignees = scope.assigneeIds?.join("\n") ?? "any";
    const key = [workspace, target.account.key, target.team, scope.label, assignees].join("\u0000");
    const startedAtMillis = yield* Clock.currentTimeMillis;
    const known = (yield* Ref.get(levels)).get(key);
    const level =
      known === undefined
        ? yield* seed(target, scope, startedAtMillis)
        : yield* advance(target, scope, known, startedAtMillis).pipe(
            Effect.tapError(() => restartPass(key, known)),
          );
    yield* Ref.update(levels, withLevel(key, level));
    return [...level.items.values()];
  });
};
