import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import type { GitHubRepoRef } from "./client";
import { numberAliasesQuery, numberAliasesVariables } from "./client-graphql";
import { millisFromIso } from "./client-responses";
import { type GitHubTransport, toUnavailable } from "./client-transport";

export const blockedIssuesPerQuery = 50;

const Blocker = Schema.Struct({
  number: Schema.Finite,
  state: Schema.Literals(["OPEN", "CLOSED"]),
  repository: Schema.Struct({ nameWithOwner: Schema.String }),
});

const Actor = Schema.Struct({ __typename: Schema.String, login: Schema.String });

const LabeledEvent = Schema.Struct({
  createdAt: Schema.String,
  actor: Schema.NullOr(Actor),
  label: Schema.Struct({ name: Schema.String, updatedAt: Schema.NullOr(Schema.String) }),
});

const BlockedIssue = Schema.Struct({
  number: Schema.Finite,
  blockedBy: Schema.Struct({
    pageInfo: Schema.Struct({ hasNextPage: Schema.Boolean }),
    nodes: Schema.Array(Schema.NullOr(Blocker)),
  }),
  timelineItems: Schema.Struct({
    pageInfo: Schema.Struct({ hasPreviousPage: Schema.Boolean }),
    nodes: Schema.Array(Schema.NullOr(LabeledEvent)),
  }),
});

const decodeBlockedIssues = Schema.decodeUnknownEffect(
  Schema.Struct({ repository: Schema.NullOr(Schema.Record(Schema.String, Schema.NullOr(BlockedIssue))) }),
);

const blockedIssueFields = `
      number
      blockedBy(first: 100) {
        pageInfo { hasNextPage }
        nodes { number state repository { nameWithOwner } }
      }
      timelineItems(itemTypes: [LABELED_EVENT], last: 100) {
        pageInfo { hasPreviousPage }
        nodes { ... on LabeledEvent { createdAt actor { __typename login } label { name updatedAt } } }
      }`;

const isWhole = ({ blockedBy, timelineItems }: typeof BlockedIssue.Type) =>
  !blockedBy.pageInfo.hasNextPage &&
  !timelineItems.pageInfo.hasPreviousPage &&
  !blockedBy.nodes.includes(null) &&
  !timelineItems.nodes.includes(null);

// GraphQL gives the login of a bot without the suffix of REST, and a person can have that login.
const restLoginOf = ({ __typename, login }: typeof Actor.Type) =>
  __typename === "Bot" ? `${login}[bot]` : login;

const labelEvent = ({ createdAt, actor, label }: typeof LabeledEvent.Type) => ({
  labelName: label.name,
  actorLogin: actor && restLoginOf(actor),
  createdAtMillis: millisFromIso(createdAt),
  labelChangedLater: label.updatedAt === null || millisFromIso(label.updatedAt) > millisFromIso(createdAt),
});

const rawBlockedIssue = ({ number, blockedBy, timelineItems }: typeof BlockedIssue.Type) => ({
  number,
  openBlockers: blockedBy.nodes
    .filter(Predicate.isNotNull)
    .filter(({ state }) => state === "OPEN")
    .map((blocker) => ({ number: blocker.number, repository: blocker.repository.nameWithOwner })),
  labelEvents: timelineItems.nodes.filter(Predicate.isNotNull).map(labelEvent),
});

export type RawBlockedIssue = ReturnType<typeof rawBlockedIssue>;

export const make = ({ graphql }: GitHubTransport) => ({
  listBlockedIssues: Effect.fn("github.listBlockedIssues")(function* (
    repo: GitHubRepoRef,
    numbers: ReadonlyArray<number>,
  ) {
    const data = yield* graphql(
      repo,
      numberAliasesQuery("BlockedIssues", "issue", blockedIssueFields, numbers.length),
      numberAliasesVariables(repo, numbers),
    );
    const { repository } = yield* Effect.mapError(decodeBlockedIssues(data), toUnavailable);
    return Object.values(repository ?? {})
      .filter(Predicate.isNotNull)
      .filter(isWhole)
      .map(rawBlockedIssue);
  }),
});
