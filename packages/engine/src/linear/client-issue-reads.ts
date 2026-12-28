import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";

import type { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { RequestCaller } from "../request-budget";
import { toUnavailable, unavailable, withPaginationDeadline } from "./client-errors";
import {
  blockerIdentifiers,
  continuationCursor,
  type LabelledIssue,
  millisFromIso,
  openBlockerIdentifiers,
  toObservedIssue,
  toRawIssue,
} from "./client-issue-mapping";
import {
  changedBlockersQuery,
  coordinatedTeamIssuesQuery,
  decodeChangedBlockers,
  decodeHistory,
  issueHistoryQuery,
  issueRelationsQuery,
  teamIssuesQuery,
  openIssuesFilter,
  type TeamQuery,
  teamIdPattern,
  uncompletedIssuesFilter,
} from "./client-queries";
import {
  decodeIssueRelations,
  type IssueNode,
  type IssuesTeamNode,
  type RelationNode,
  type RelationPaginationState,
} from "./client-schemas";
import type { GraphQlVariables, LinearTeamRef, LinearTransport } from "./client-transport";

export interface CoordinationScope {
  readonly actorUserId: string;
  readonly ledgerMarker: string;
  readonly proposalMarker: string;
}

const updatedSince = (millis: number) => ({
  updatedAt: { gte: DateTime.formatIso(DateTime.makeUnsafe(millis)) },
});

const changedSince = (millis: number) => ({
  or: [updatedSince(millis), { comments: { some: { createdAt: updatedSince(millis).updatedAt } } }],
});

const labelledIssueOf = (
  issue: typeof IssueNode.Type,
  relations: ReadonlyArray<typeof RelationNode.Type>,
): LabelledIssue => {
  const { body: _description, ...raw } = toRawIssue(issue, openBlockerIdentifiers(relations));
  return { ...raw, blockerIds: blockerIdentifiers(relations) };
};

export const make = ({ rawData }: LinearTransport) => {
  const loadRelationPage = Effect.fn("linear.loadRelationPage")(function* (
    ref: LinearTeamRef,
    issueId: string,
    after: string,
  ) {
    const data = yield* rawData(ref, issueRelationsQuery, { id: issueId, after });
    const payload = yield* Effect.mapError(decodeIssueRelations(data), toUnavailable);
    if (!payload.issue) return yield* unavailable(`Linear issue not found: ${issueId}`);
    return payload.issue.inverseRelations;
  });

  const continueRelations = Effect.fn("linear.continueRelations")(function* (
    ref: LinearTeamRef,
    issue: typeof IssueNode.Type,
    cursor: RelationPaginationState,
  ) {
    const page = yield* loadRelationPage(ref, issue.id, cursor.after);
    const next = yield* continuationCursor(page.pageInfo, issue.identifier);
    const cursorRepeated = Option.exists(next, (after) => cursor.seen.has(after));
    if (cursorRepeated) {
      return yield* unavailable(`Linear relation cursor did not advance: ${issue.identifier}`);
    }
    const nextCursor = Option.map(
      next,
      (after) =>
        ({
          after,
          seen: new Set([...cursor.seen, after]),
        }) satisfies RelationPaginationState,
    );
    return [page.nodes, nextCursor] satisfies readonly [
      ReadonlyArray<typeof RelationNode.Type>,
      Option.Option<RelationPaginationState>,
    ];
  });

  const blockerRelationsOf = Effect.fn("linear.blockerRelationsOf")(function* (
    ref: LinearTeamRef,
    issue: typeof IssueNode.Type,
  ) {
    const firstPage = issue.inverseRelations;
    if (!firstPage) return [];
    const firstCursor = yield* continuationCursor(firstPage.pageInfo, issue.identifier);
    const initialCursor = Option.map(
      firstCursor,
      (after) => ({ after, seen: new Set([after]) }) satisfies RelationPaginationState,
    );
    const remaining = yield* withPaginationDeadline(
      "relation",
      Stream.fromIterable(Option.toArray(initialCursor)).pipe(
        Stream.flatMap((cursor) =>
          Stream.paginate<
            RelationPaginationState,
            typeof RelationNode.Type,
            IssueTrackerError,
            RequestCaller
          >(cursor, (current) => continueRelations(ref, issue, current)),
        ),
        Stream.runCollect,
      ),
    );
    return [...firstPage.nodes, ...remaining];
  });

  const openBlockersOf = (ref: LinearTeamRef, issue: typeof IssueNode.Type) =>
    Effect.map(blockerRelationsOf(ref, issue), openBlockerIdentifiers);

  const loadTeam = <A>(ref: LinearTeamRef, query: TeamQuery<A>, extraVariables: GraphQlVariables = {}) =>
    Effect.gen(function* () {
      const route = teamIdPattern.test(ref.team) ? query.byId : query.byKey;
      const teamVariables = route.variables(ref.team);
      const data = yield* rawData(ref, route.document, { ...teamVariables, ...extraVariables });
      const team = yield* route.decode(data);
      if (!team) {
        return yield* unavailable(`Linear team not found: ${ref.team}`);
      }
      return team;
    });

  const observeIssues = Effect.fn("linear.observeIssues")(function* (
    ref: LinearTeamRef,
    coordination: CoordinationScope | null,
  ) {
    return yield* observeMatching(ref, coordination, uncompletedIssuesFilter);
  });

  const observeOpenIssuesSince = Effect.fn("linear.observeOpenIssuesSince")(function* (
    ref: LinearTeamRef,
    sinceMillis: number,
    assigneeIds: ReadonlyArray<string> | undefined,
  ) {
    const openFilter = openIssuesFilter(assigneeIds);
    const changedFilter = updatedSince(sinceMillis);
    return yield* observeMatching(ref, null, { ...openFilter, ...changedFilter });
  });

  const readIssuePage = Effect.fn("linear.readIssuePage")(function* (
    ref: LinearTeamRef,
    filter: GraphQlVariables,
    after: string | null,
  ) {
    const team = yield* loadTeam(ref, teamIssuesQuery, { filter, after });
    const issues = yield* Effect.forEach(
      team.issues.nodes,
      (issue) => Effect.map(blockerRelationsOf(ref, issue), (relations) => labelledIssueOf(issue, relations)),
      { concurrency: 1 },
    );
    const next = yield* continuationCursor(team.issues.pageInfo, ref.team, "issue");
    return { issues, after: Option.getOrNull(next) };
  });

  const readAllIssues = (ref: LinearTeamRef, filter: GraphQlVariables) =>
    Stream.paginate(null, (after: string | null) =>
      Effect.map(
        readIssuePage(ref, filter, after),
        (page) => [page.issues, Option.fromNullOr(page.after)] as const,
      ),
    ).pipe(Stream.runCollect);

  const labelledIssuePage = Effect.fn("linear.labelledIssuePage")(function* (
    ref: LinearTeamRef,
    label: string,
    assigneeIds: ReadonlyArray<string> | undefined,
    after: string | null,
  ) {
    const openFilter = openIssuesFilter(assigneeIds);
    const filter = { ...openFilter, labels: { name: { eq: label } } };
    return yield* readIssuePage(ref, filter, after);
  });

  const issuesChangedSince = Effect.fn("linear.issuesChangedSince")(function* (
    ref: LinearTeamRef,
    sinceMillis: number,
  ) {
    return yield* readAllIssues(ref, changedSince(sinceMillis));
  });

  const issuesById = Effect.fn("linear.issuesById")(function* (
    ref: LinearTeamRef,
    ids: ReadonlyArray<string>,
  ) {
    return yield* readAllIssues(ref, { id: { in: ids } });
  });

  const loadChangedBlockers = Effect.fn("linear.loadChangedBlockers")(function* (
    ref: LinearTeamRef,
    sinceMillis: number,
    after: string | null,
  ) {
    const changedFilter = updatedSince(sinceMillis);
    const data = yield* rawData(ref, changedBlockersQuery, {
      filter: { ...changedFilter, hasBlockingRelations: { eq: true } },
      after,
    });
    const { issues } = yield* Effect.mapError(decodeChangedBlockers(data), toUnavailable);
    const next = yield* continuationCursor(issues.pageInfo, ref.team, "changed blocker");
    return [issues.nodes.map(({ identifier }) => identifier), next] as const;
  });

  const blockersChangedSince = Effect.fn("linear.blockersChangedSince")(function* (
    ref: LinearTeamRef,
    sinceMillis: number,
  ) {
    return yield* Stream.paginate(null, (after: string | null) =>
      loadChangedBlockers(ref, sinceMillis, after),
    ).pipe(Stream.runCollect);
  });

  const observeMatching = Effect.fn("linear.observeMatching")(function* (
    ref: LinearTeamRef,
    coordination: CoordinationScope | null,
    filter: GraphQlVariables,
  ) {
    const query = coordination ? coordinatedTeamIssuesQuery : teamIssuesQuery;
    const scopeVariables: GraphQlVariables = coordination
      ? {
          bot: coordination.actorUserId,
          ledger: coordination.ledgerMarker,
          proposal: coordination.proposalMarker,
        }
      : {};
    const loadPage = (after: string | null) => loadTeam(ref, query, { ...scopeVariables, filter, after });
    const issues = yield* Stream.paginate<
      string | null,
      typeof IssueNode.Type,
      IssueTrackerError,
      RequestCaller
    >(null, (after) =>
      Effect.gen(function* () {
        const team: typeof IssuesTeamNode.Type = yield* loadPage(after);
        const page = team.issues.pageInfo;
        const next: Option.Option<string> = page.hasNextPage
          ? Option.fromNullOr(page.endCursor)
          : Option.none();
        return [team.issues.nodes, next] satisfies readonly [
          ReadonlyArray<typeof IssueNode.Type>,
          Option.Option<string>,
        ];
      }),
    ).pipe(Stream.runCollect);
    return yield* Effect.forEach(
      issues,
      (issue) =>
        Effect.map(openBlockersOf(ref, issue), (openBlockerIds) => toObservedIssue(issue, openBlockerIds)),
      { concurrency: 1 },
    );
  });

  const labelAppliedAt = Effect.fn("linear.labelAppliedAt")(function* (
    ref: LinearTeamRef,
    issueId: string,
    label: string,
  ) {
    const collect: (
      after?: string | null,
    ) => Effect.Effect<ReadonlyArray<number>, IssueTrackerError, RequestCaller> = Effect.fn(
      "linear.collectLabelHistory",
    )(function* (after = null) {
      const data = yield* rawData(ref, issueHistoryQuery, { id: issueId, after });
      const payload = yield* Effect.mapError(decodeHistory(data), toUnavailable);
      const history = payload.issue?.history;
      if (!history) return [];
      const current = history.nodes.flatMap((entry) =>
        entry.addedLabels?.some(({ name }) => name === label) ? [millisFromIso(entry.createdAt)] : [],
      );
      if (!history.pageInfo.hasNextPage) return current;
      const cursor = history.pageInfo.endCursor;
      if (cursor === null) return yield* unavailable(`Linear label history page missing cursor: ${issueId}`);
      return [...current, ...(yield* collect(cursor))];
    });
    const applied = yield* withPaginationDeadline("label history", collect());
    return applied.at(-1) ?? null;
  });

  return {
    openBlockersOf,
    loadTeam,
    observeIssues,
    observeOpenIssuesSince,
    labelledIssuePage,
    issuesChangedSince,
    issuesById,
    blockersChangedSince,
    labelAppliedAt,
  };
};
