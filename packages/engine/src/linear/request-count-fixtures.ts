import { IssueTrackerType, SourceControlType, WorkspaceConfig, WorkspaceId } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import { CredentialStore } from "../connections/credential-store";
import type { RegisteredWorkspace } from "../projects/projector";
import * as RequestBudget from "../request-budget";
import type { ProviderResponder } from "../testing/provider-request-counting";
import { isoMillis } from "../time";
import { layer } from "./client";

const pageSize = 100;

export const fakeLinearWorkspace: RegisteredWorkspace = {
  source: "test",
  repository: "acme/example",
  contributions: [],
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("linear-workspace"),
    displayName: "Linear workspace",
    checkoutPath: "/repos/linear",
    issueTracker: { type: IssueTrackerType.make("linear"), connectionId: "unbound", teams: ["AUD"] },
    sourceControl: { type: SourceControlType.make("github"), connectionId: "unbound" },
    linearHistory: false,
  }),
};

export const fakeLinearClientLayer = layer.pipe(
  Layer.provide(
    Layer.mock(CredentialStore, {
      bearerToken: () => Effect.succeed({ source: "env", token: Redacted.make("token"), identity: null }),
    }),
  ),
  Layer.provide(RequestBudget.layer),
);

export interface FakeLinearIssue {
  readonly identifier: string;
  readonly createdAtMillis: number;
  readonly updatedAtMillis: number;
  readonly labels: ReadonlyArray<string>;
  readonly blockerIds: ReadonlyArray<string>;
  readonly comments: number;
  readonly commentedAtMillis: number;
}

export type FakeLinear = Map<string, FakeLinearIssue>;

const Since = Schema.Struct({ gte: Schema.String });

const ChangeFilter = Schema.Struct({
  updatedAt: Schema.optional(Since),
  comments: Schema.optional(Schema.Struct({ some: Schema.Struct({ createdAt: Since }) })),
});

const IssueFilter = Schema.Struct({
  ...ChangeFilter.fields,
  labels: Schema.optional(Schema.Struct({ name: Schema.Struct({ eq: Schema.String }) })),
  or: Schema.optional(Schema.Array(ChangeFilter)),
  hasBlockingRelations: Schema.optional(Schema.Struct({ eq: Schema.Boolean })),
});

const GraphqlRequest = Schema.Struct({
  query: Schema.String,
  variables: Schema.Struct({
    id: Schema.optional(Schema.String),
    after: Schema.optional(Schema.NullOr(Schema.String)),
    filter: Schema.optional(IssueFilter),
  }),
});

type GraphqlRequest = typeof GraphqlRequest.Type;
type IssueFilter = typeof IssueFilter.Type;
type ChangeFilter = typeof ChangeFilter.Type;

const decodeGraphqlRequest = Schema.decodeUnknownOption(Schema.fromJsonString(GraphqlRequest));

const uuidOf = (identifier: string) => `uuid-${identifier}`;

const commentNodes = (issue: FakeLinearIssue) =>
  Array.from({ length: issue.comments }, (_, index) => ({
    id: `${issue.identifier}-comment-${issue.comments - index}`,
    body: `Comment ${issue.comments - index}`,
    createdAt: isoMillis(index === 0 ? issue.commentedAtMillis : issue.createdAtMillis),
    user: { id: "member", active: true, guest: false, app: false, admin: false },
  }));

const latestCommentReads: ReadonlyArray<
  readonly [string, (nodes: ReturnType<typeof commentNodes>) => ReturnType<typeof commentNodes>]
> = [
  ["latestComment: comments(first: 1", (nodes) => nodes.slice(0, 1)],
  ["latestComment: comments(last: 1", (nodes) => nodes.slice(-1)],
];

const blockerRelation = (identifier: string) => ({
  type: "blocks",
  issue: { identifier, state: { type: "unstarted" } },
});

const listedIssueNode = (linear: FakeLinear) => (issue: FakeLinearIssue) => ({
  id: uuidOf(issue.identifier),
  identifier: issue.identifier,
  title: issue.identifier,
  url: `https://linear.app/acme/issue/${issue.identifier}`,
  description: "Body",
  priority: 3,
  createdAt: isoMillis(issue.createdAtMillis),
  updatedAt: isoMillis(issue.updatedAtMillis),
  labels: { nodes: issue.labels.map((name) => ({ name })) },
  assignee: null,
  state: { name: "Todo", type: "unstarted" },
  inverseRelations: {
    nodes: issue.blockerIds.filter((identifier) => linear.has(identifier)).map(blockerRelation),
    pageInfo: { hasNextPage: false, endCursor: null },
  },
});

const issueNode = (linear: FakeLinear, query: string) => (issue: FakeLinearIssue) => {
  const node = listedIssueNode(linear)(issue);
  const latest = latestCommentReads.find(([selection]) => query.includes(selection));
  return latest === undefined ? node : { ...node, latestComment: { nodes: latest[1](commentNodes(issue)) } };
};

const pageOf = <A extends Schema.Json>(items: ReadonlyArray<A>, after: string | null | undefined) => {
  const start = Number(after ?? 0);
  const end = start + pageSize;
  const more = end < items.length;
  return {
    nodes: items.slice(start, end),
    pageInfo: { hasNextPage: more, endCursor: more ? String(end) : null },
  };
};

const blocksAnother = (linear: FakeLinear, identifier: string) =>
  [...linear.values()].some(({ blockerIds }) => blockerIds.includes(identifier));

const sinceRules: ReadonlyArray<(filter: ChangeFilter) => (issue: FakeLinearIssue) => boolean> = [
  ({ updatedAt }) =>
    (issue) =>
      updatedAt === undefined || issue.updatedAtMillis >= Date.parse(updatedAt.gte),
  ({ comments }) =>
    (issue) =>
      comments === undefined ||
      (issue.comments > 0 && issue.commentedAtMillis >= Date.parse(comments.some.createdAt.gte)),
];

const changedSince = (filter: ChangeFilter) => (issue: FakeLinearIssue) =>
  sinceRules.every((rule) => rule(filter)(issue));

const filterRules: ReadonlyArray<
  (filter: IssueFilter, linear: FakeLinear) => (issue: FakeLinearIssue) => boolean
> = [
  ({ labels }) =>
    (issue) =>
      labels === undefined || issue.labels.includes(labels.name.eq),
  changedSince,
  ({ or }) =>
    (issue) =>
      or === undefined || or.some((filter) => changedSince(filter)(issue)),
  ({ hasBlockingRelations }, linear) =>
    (issue) =>
      hasBlockingRelations === undefined || blocksAnother(linear, issue.identifier),
];

const matching = (linear: FakeLinear, filter: IssueFilter = {}) =>
  [...linear.values()].filter((issue) => filterRules.every((rule) => rule(filter, linear)(issue)));

const issueOf = (linear: FakeLinear, id: string | undefined) =>
  Option.fromUndefinedOr(
    [...linear.values()].find(({ identifier }) => id === identifier || id === uuidOf(identifier)),
  );

const historyNodes = (issue: FakeLinearIssue) => [
  { createdAt: isoMillis(issue.createdAtMillis), addedLabels: issue.labels.map((name) => ({ name })) },
];

type Operation = (linear: FakeLinear, request: GraphqlRequest) => Schema.Json;

const issueOperation =
  (field: (issue: FakeLinearIssue, request: GraphqlRequest) => Schema.Json): Operation =>
  (linear, request) => ({
    issue: Option.getOrNull(
      Option.map(issueOf(linear, request.variables.id), (issue) => field(issue, request)),
    ),
  });

const operations: ReadonlyArray<readonly [string, Operation]> = [
  [
    "query TeamsByKey(",
    (linear, { query, variables }) => ({
      teams: {
        nodes: [
          {
            issues: pageOf(matching(linear, variables.filter).map(issueNode(linear, query)), variables.after),
          },
        ],
      },
    }),
  ],
  [
    "query ChangedBlockers(",
    (linear, { variables }) => ({
      issues: pageOf(
        matching(linear, variables.filter).map(({ identifier }) => ({ identifier })),
        variables.after,
      ),
    }),
  ],
  [
    "query IssueComments(",
    issueOperation((issue, { variables }) => ({
      description: "Body",
      comments: pageOf(commentNodes(issue), variables.after),
    })),
  ],
  [
    "query IssueHistory(",
    issueOperation((issue, { variables }) => ({ history: pageOf(historyNodes(issue), variables.after) })),
  ],
];

const unknownOperation = (query: string) =>
  Response.json({ errors: [{ message: `Unknown operation: ${query.slice(0, 80)}` }] });

export const fakeLinear =
  (linear: FakeLinear): ProviderResponder =>
  (_request, body) => {
    const graphql = Option.getOrThrow(decodeGraphqlRequest(body));
    return Option.match(Option.fromUndefinedOr(operations.find(([name]) => graphql.query.includes(name))), {
      onNone: () => unknownOperation(graphql.query),
      onSome: ([, operation]) => Response.json({ data: operation(linear, graphql) }),
    });
  };
