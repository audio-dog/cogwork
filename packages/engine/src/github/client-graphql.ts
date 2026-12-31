import { GitHubIssueFieldId, TrimmedNonEmptyString } from "@cogwork/contracts";
import * as Schema from "effect/Schema";

import type { GitHubRepoRef, RawIssuePullReference } from "./client";

const GraphQlResponse = Schema.Struct({
  data: Schema.optional(Schema.Unknown),
  errors: Schema.optional(Schema.NullOr(Schema.Array(Schema.Struct({ message: Schema.String })))),
});
export type GraphQlPayload = typeof GraphQlResponse.Type;
export const decodeGraphQl = Schema.decodeUnknownEffect(GraphQlResponse);
const PageInfo = Schema.Struct({
  hasNextPage: Schema.Boolean,
  endCursor: Schema.NullOr(Schema.String),
});

const ClosingReferencesPull = Schema.Struct({
  number: Schema.Finite,
  closingIssuesReferences: Schema.Struct({
    nodes: Schema.Array(
      Schema.NullOr(
        Schema.Struct({
          number: Schema.Finite,
          repository: Schema.NullOr(Schema.Struct({ nameWithOwner: Schema.String })),
        }),
      ),
    ),
  }),
});

const ClosingReferencesPayload = Schema.Struct({
  repository: Schema.NullOr(
    Schema.Struct({
      pullRequests: Schema.Struct({
        pageInfo: PageInfo,
        nodes: Schema.Array(Schema.NullOr(ClosingReferencesPull)),
      }),
    }),
  ),
});
export const decodeClosingReferences = Schema.decodeUnknownEffect(ClosingReferencesPayload);

const PullClosingReferencesPayload = Schema.Struct({
  repository: Schema.NullOr(Schema.Record(Schema.String, Schema.NullOr(ClosingReferencesPull))),
});
export const decodePullClosingReferences = Schema.decodeUnknownEffect(PullClosingReferencesPayload);

const IssuePullReferenceSource = Schema.Struct({
  body: Schema.optional(Schema.NullOr(Schema.String)),
  merged: Schema.optional(Schema.Boolean),
  repository: Schema.optional(Schema.Struct({ nameWithOwner: Schema.String })),
});

const IssuePullReferencesPayload = Schema.Struct({
  repository: Schema.NullOr(
    Schema.Struct({
      issue: Schema.NullOr(
        Schema.Struct({
          timelineItems: Schema.Struct({
            pageInfo: PageInfo,
            nodes: Schema.Array(Schema.NullOr(Schema.Struct({ source: IssuePullReferenceSource }))),
          }),
        }),
      ),
    }),
  ),
});
export const decodeIssuePullReferences = Schema.decodeUnknownEffect(IssuePullReferencesPayload);

const GraphQlIssueFieldId = Schema.FiniteFromString.pipe(Schema.decodeTo(GitHubIssueFieldId));
const IssueFieldValueNode = Schema.Struct({
  __typename: Schema.String,
  name: Schema.optionalKey(TrimmedNonEmptyString),
  field: Schema.optionalKey(
    Schema.NullOr(
      Schema.Struct({
        fullDatabaseId: Schema.optionalKey(GraphQlIssueFieldId),
      }),
    ),
  ),
});
const IssueFieldValuePageInfo = Schema.Struct({
  hasNextPage: Schema.Boolean,
  endCursor: Schema.NullOr(Schema.String),
});
const IssueFieldValues = Schema.Struct({
  pageInfo: IssueFieldValuePageInfo,
  nodes: Schema.Array(Schema.NullOr(IssueFieldValueNode)),
});
const IssueFieldValueIssue = Schema.Struct({
  id: Schema.String,
  number: Schema.Finite,
  issueFieldValues: IssueFieldValues,
});
const IssueFieldValuesPayload = Schema.Struct({
  nodes: Schema.Array(Schema.NullOr(IssueFieldValueIssue)),
});
const IssueFieldValuePagesPayload = Schema.Record(Schema.String, Schema.NullOr(IssueFieldValueIssue));
export const decodeIssueFieldValues = Schema.decodeUnknownEffect(IssueFieldValuesPayload);
export const decodeIssueFieldValuePages = Schema.decodeUnknownEffect(IssueFieldValuePagesPayload);

const issueFieldValuePageSelection = (after: string) => `
  id
  number
  issueFieldValues(first: 100${after}) {
    pageInfo { hasNextPage endCursor }
    nodes {
      __typename
      ... on IssueFieldSingleSelectValue {
        name
        field { ... on IssueFieldSingleSelect { fullDatabaseId } }
      }
    }
  }`;

export const issueFieldValuesQuery = `
query IssueFieldValues($ids: [ID!]!) {
  nodes(ids: $ids) {
    ... on Issue {
      ${issueFieldValuePageSelection("")}
    }
  }
}`;

export const issueFieldValuePagesQuery = (count: number) => {
  const variables = Array.from(
    { length: count },
    (_, index) => `$id${index}: ID!, $cursor${index}: String!`,
  ).join(", ");
  const issues = Array.from(
    { length: count },
    (_, index) => `
  issue${index}: node(id: $id${index}) {
    ... on Issue {
      ${issueFieldValuePageSelection(`, after: $cursor${index}`)}
    }
  }`,
  ).join("");
  return `query IssueFieldValuePages(${variables}) {${issues}\n}`;
};

const closingReferencesFields = `
        number
        closingIssuesReferences(first: 100) {
          nodes { number repository { nameWithOwner } }
        }`;

export const closingReferencesQuery = `
query ClosingReferences($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(first: 100, after: $cursor, states: OPEN) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {${closingReferencesFields}
      }
    }
  }
}`;

export const pullAliasesPerQuery = 100;

export const numberAliasesQuery = (
  operation: string,
  field: "issue" | "pullRequest",
  selection: string,
  count: number,
) => {
  const indexes = Array.from({ length: count }, (_, index) => index);
  const variables = indexes.map((index) => `, $number${index}: Int!`).join("");
  const items = indexes
    .map((index) => `    ${field}${index}: ${field}(number: $number${index}) {${selection}\n    }`)
    .join("\n");
  return `
query ${operation}($owner: String!, $name: String!${variables}) {
  repository(owner: $owner, name: $name) {
${items}
  }
}`;
};

export const pullClosingReferencesQuery = (count: number) =>
  numberAliasesQuery("PullClosingReferences", "pullRequest", closingReferencesFields, count);

const pullStateFields = `
      number
      state
      headRefName
      baseRefName
      mergedAt
      mergeCommit { oid }`;

export const pullStatesQuery = (count: number) =>
  numberAliasesQuery("PullStates", "pullRequest", pullStateFields, count);

export const numberAliasesVariables = (repo: GitHubRepoRef, numbers: ReadonlyArray<number>) =>
  Object.fromEntries([
    ["owner", repo.owner],
    ["name", repo.name],
    ...numbers.map((number, index) => [`number${index}`, number] as const),
  ]);

export const issuePullReferencesQuery = `
query IssuePullReferences($owner: String!, $name: String!, $number: Int!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      timelineItems(first: 100, after: $cursor, itemTypes: [CROSS_REFERENCED_EVENT]) {
        pageInfo { hasNextPage endCursor }
        nodes {
          ... on CrossReferencedEvent {
            source {
              ... on PullRequest {
                body
                merged
                repository { nameWithOwner }
              }
            }
          }
        }
      }
    }
  }
}`;

const issuePullReference = (
  source: typeof IssuePullReferenceSource.Type | undefined,
): ReadonlyArray<RawIssuePullReference> => {
  if (source?.body === undefined || source.merged === undefined || source.repository === undefined) {
    return [];
  }
  return [{ body: source.body ?? "", merged: source.merged, repository: source.repository.nameWithOwner }];
};

export const issuePullReferencesPage = (payload: typeof IssuePullReferencesPayload.Type) => {
  const timeline = payload.repository?.issue?.timelineItems;
  const references = (timeline?.nodes ?? []).flatMap((event) => issuePullReference(event?.source));
  const nextCursor = timeline?.pageInfo.hasNextPage ? timeline.pageInfo.endCursor : null;
  return { references, nextCursor };
};

const sameRepository = (left: string, right: string) => left.toLowerCase() === right.toLowerCase();

const closingIssueNumbers = (pull: typeof ClosingReferencesPull.Type, nameWithOwner: string) =>
  pull.closingIssuesReferences.nodes.flatMap((issue) =>
    issue?.repository && sameRepository(issue.repository.nameWithOwner, nameWithOwner) ? [issue.number] : [],
  );

const closingReferencesOf = (
  repo: GitHubRepoRef,
  pulls: ReadonlyArray<typeof ClosingReferencesPull.Type | null>,
) => {
  const nameWithOwner = `${repo.owner}/${repo.name}`;
  return new Map(
    pulls.flatMap((pull) => (pull ? [[pull.number, closingIssueNumbers(pull, nameWithOwner)] as const] : [])),
  );
};

export const closingReferencesFor = (repo: GitHubRepoRef, payload: typeof ClosingReferencesPayload.Type) =>
  closingReferencesOf(repo, payload.repository?.pullRequests.nodes ?? []);

const PullStateBranches = {
  number: Schema.Finite,
  headRefName: Schema.String,
  baseRefName: Schema.String,
};

export const PullStateNode = Schema.Union([
  Schema.Struct({ ...PullStateBranches, state: Schema.Literal("OPEN") }),
  Schema.Struct({ ...PullStateBranches, state: Schema.Literal("CLOSED") }),
  Schema.Struct({
    ...PullStateBranches,
    state: Schema.Literal("MERGED"),
    mergedAt: Schema.String,
    mergeCommit: Schema.Struct({ oid: Schema.String }),
  }),
]).pipe(Schema.toTaggedUnion("state"));

const PullStatesPayload = Schema.Struct({
  repository: Schema.NullOr(Schema.Record(Schema.String, Schema.NullOr(PullStateNode))),
});
export type PullStateNode = typeof PullStateNode.Type;
export type PullStatesPayload = typeof PullStatesPayload.Type;
export const decodePullStates = Schema.decodeUnknownEffect(PullStatesPayload);

export const pullClosingReferencesFor = (
  repo: GitHubRepoRef,
  payload: typeof PullClosingReferencesPayload.Type,
) => closingReferencesOf(repo, Object.values(payload.repository ?? {}));

export const closingReferencesCursor = (payload: typeof ClosingReferencesPayload.Type) => {
  const page = payload.repository?.pullRequests.pageInfo;
  return page?.hasNextPage ? page.endCursor : null;
};

export const graphQlData = (
  decoded: GraphQlPayload,
): { readonly ok: true; readonly data: unknown } | { readonly ok: false; readonly message: string } => {
  if (decoded.data != null) return { ok: true, data: decoded.data };
  return {
    ok: false,
    message:
      decoded.errors && decoded.errors.length > 0
        ? `GitHub GraphQL error: ${decoded.errors.map((error) => error.message).join("; ")}`
        : "GitHub GraphQL returned no data",
  };
};

const issueFieldEntries = (
  value: typeof IssueFieldValueNode.Type,
): ReadonlyArray<readonly [GitHubIssueFieldId, string]> => {
  if (value.__typename !== "IssueFieldSingleSelectValue" || !value.name) return [];
  const fieldId = value.field?.fullDatabaseId;
  return fieldId ? [[fieldId, value.name]] : [];
};

const issueFieldValues = (values: ReadonlyArray<typeof IssueFieldValueNode.Type | null>) =>
  new Map(values.flatMap((value) => (value ? issueFieldEntries(value) : [])));

export interface IssueFieldValueState {
  readonly nodeId: string;
  readonly number: number;
  readonly values: ReadonlyMap<GitHubIssueFieldId, string>;
  readonly cursor: string | null;
}

const issueFieldValueCursor = (pageInfo: typeof IssueFieldValuePageInfo.Type) =>
  pageInfo.hasNextPage ? pageInfo.endCursor : null;

export const issueFieldValueState = (
  issue: typeof IssueFieldValueIssue.Type,
  previous: ReadonlyMap<GitHubIssueFieldId, string>,
): IssueFieldValueState => ({
  nodeId: issue.id,
  number: issue.number,
  values: new Map([...previous, ...issueFieldValues(issue.issueFieldValues.nodes)]),
  cursor: issueFieldValueCursor(issue.issueFieldValues.pageInfo),
});

const completedIssueFieldValueState = (state: IssueFieldValueState): IssueFieldValueState => ({
  ...state,
  cursor: null,
});

export const continuedIssueFieldValueState = (
  state: IssueFieldValueState,
  issue: typeof IssueFieldValueIssue.Type | null | undefined,
) => {
  if (!issue) return completedIssueFieldValueState(state);
  return issueFieldValueState(issue, state.values);
};

export const issueFieldValuePageVariables = (states: ReadonlyArray<IssueFieldValueState>) =>
  Object.fromEntries(
    states.flatMap((state, index) => [
      [`id${index}`, state.nodeId],
      [`cursor${index}`, state.cursor],
    ]),
  );

export const issueFieldValuesByIssue = (states: ReadonlyArray<IssueFieldValueState>) =>
  new Map(states.map((state) => [state.number, state.values] as const));
