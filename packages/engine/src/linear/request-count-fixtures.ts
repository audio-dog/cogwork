import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import type { ProviderResponder } from "../testing/provider-request-counting";
import { isoMillis } from "../time";

const pageSize = 100;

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

const IssueFilter = Schema.Struct({
  labels: Schema.optional(Schema.Struct({ name: Schema.Struct({ eq: Schema.String }) })),
  updatedAt: Schema.optional(Schema.Struct({ gte: Schema.String })),
  id: Schema.optional(Schema.Struct({ in: Schema.Array(Schema.String) })),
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

const decodeGraphqlRequest = Schema.decodeUnknownOption(Schema.fromJsonString(GraphqlRequest));

const uuidOf = (identifier: string) => `uuid-${identifier}`;

const commentNodes = (issue: FakeLinearIssue) =>
  Array.from({ length: issue.comments }, (_, index) => ({
    id: `${issue.identifier}-comment-${index}`,
    body: `Comment ${index}`,
    createdAt: isoMillis(issue.commentedAtMillis),
    user: { id: "member", active: true, guest: false, app: false, admin: false },
  }));

const blockerRelation = (identifier: string) => ({
  type: "blocks",
  issue: { identifier, state: { type: "unstarted" } },
});

const issueNode = (linear: FakeLinear) => (issue: FakeLinearIssue) => ({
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
  latestComment: { nodes: commentNodes(issue).slice(-1) },
  inverseRelations: {
    nodes: issue.blockerIds.filter((identifier) => linear.has(identifier)).map(blockerRelation),
    pageInfo: { hasNextPage: false, endCursor: null },
  },
});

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

const filterRules: ReadonlyArray<
  (filter: IssueFilter, linear: FakeLinear) => (issue: FakeLinearIssue) => boolean
> = [
  ({ labels }) =>
    (issue) =>
      labels === undefined || issue.labels.includes(labels.name.eq),
  ({ updatedAt }) =>
    (issue) =>
      updatedAt === undefined || issue.updatedAtMillis >= Date.parse(updatedAt.gte),
  ({ id }) =>
    (issue) =>
      id === undefined || id.in.includes(uuidOf(issue.identifier)),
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
  (field: (issue: FakeLinearIssue, request: GraphqlRequest, linear: FakeLinear) => Schema.Json): Operation =>
  (linear, request) => ({
    issue: Option.getOrNull(
      Option.map(issueOf(linear, request.variables.id), (issue) => field(issue, request, linear)),
    ),
  });

const operations: ReadonlyArray<readonly [string, Operation]> = [
  [
    "query TeamsByKey(",
    (linear, { variables }) => ({
      teams: {
        nodes: [
          { issues: pageOf(matching(linear, variables.filter).map(issueNode(linear)), variables.after) },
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
  ["query TriggerIssue(", issueOperation((issue, _request, linear) => issueNode(linear)(issue))],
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
