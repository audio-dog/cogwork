import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import type { ProviderResponder } from "../testing/provider-request-counting";
import { isoMillis } from "../time";

const repository = "acme/example";
const apiRoot = `https://api.github.com/repos/${repository}`;
const pageSize = 100;

export interface FakeGitHubItem {
  readonly number: number;
  readonly createdAtMillis: number;
  readonly updatedAtMillis: number;
  readonly headSha: string;
  readonly labels: ReadonlyArray<string>;
  readonly blockers: ReadonlyArray<number>;
  readonly closes: ReadonlyArray<number>;
  readonly comments: number;
  readonly draft?: boolean;
}

export interface FakeGitHub {
  readonly pulls: Map<number, FakeGitHubItem>;
  readonly issues: Map<number, FakeGitHubItem>;
}

interface Reply {
  readonly body: Schema.Json;
  readonly link: string | null;
}

const authorOf = (number: number) => `member-${number % 4}`;

const createdAt = (item: FakeGitHubItem) => item.createdAtMillis;
const updatedAt = (item: FakeGitHubItem) => item.updatedAtMillis;

const sortedAsListed = (items: Iterable<FakeGitHubItem>, url: URL) => {
  const field = url.searchParams.get("sort") === "updated" ? updatedAt : createdAt;
  const order = url.searchParams.get("direction") === "asc" ? 1 : -1;
  return [...items].toSorted((left, right) => order * (field(left) - field(right)));
};

const nextPageLink = (url: URL, page: number) => {
  const next = new URL(url);
  next.searchParams.set("page", String(page + 1));
  return `<${next}>; rel="next"`;
};

const listPage = (
  items: ReadonlyArray<FakeGitHubItem>,
  url: URL,
  json: (item: FakeGitHubItem) => Schema.Json,
): Reply => {
  const page = Number(url.searchParams.get("page") ?? 1);
  const start = (page - 1) * pageSize;
  const more = start + pageSize < items.length;
  return {
    body: items.slice(start, start + pageSize).map(json),
    link: more ? nextPageLink(url, page) : null,
  };
};

const pullJson = (pull: FakeGitHubItem) => ({
  number: pull.number,
  title: `Pull request ${pull.number}`,
  html_url: `https://github.com/${repository}/pull/${pull.number}`,
  user: { login: authorOf(pull.number) },
  draft: pull.draft ?? false,
  head: { sha: pull.headSha, ref: `${pull.number}-work`, repo: { full_name: repository } },
  base: { sha: "base-sha", ref: "main" },
  author_association: "MEMBER",
  created_at: isoMillis(pull.createdAtMillis),
  updated_at: isoMillis(pull.updatedAtMillis),
});

const pullDetailJson = (pull: FakeGitHubItem) => ({
  number: pull.number,
  title: `Pull request ${pull.number}`,
  body: "Body",
  user: { login: authorOf(pull.number) },
  head: { sha: pull.headSha, ref: `${pull.number}-work`, repo: { full_name: repository } },
  base: { sha: "base-sha", ref: "main" },
  author_association: "MEMBER",
  updated_at: isoMillis(pull.updatedAtMillis),
  mergeable_state: "clean",
  state: "open",
  merged: false,
});

const issueJson = (issue: FakeGitHubItem) => ({
  node_id: `I_${issue.number}`,
  number: issue.number,
  title: `Issue ${issue.number}`,
  html_url: `https://github.com/${repository}/issues/${issue.number}`,
  labels: issue.labels.map((name) => ({ name })),
  assignees: [],
  issue_dependencies_summary: { blocked_by: issue.blockers.length },
  body: "Body",
  state: "open",
  created_at: isoMillis(issue.createdAtMillis),
  updated_at: isoMillis(issue.updatedAtMillis),
  user: { login: authorOf(issue.number) },
});

const commentsJson = (item: FakeGitHubItem) =>
  Array.from({ length: item.comments }, (_, index) => ({
    id: item.number * 1_000 + index,
    body: `Comment ${index}`,
    created_at: isoMillis(item.updatedAtMillis),
    author_association: "MEMBER",
    user: { login: authorOf(index), type: "User" },
  }));

const labelEventsJson = (issue: FakeGitHubItem) =>
  issue.labels.map((name, index) => ({
    id: issue.number * 100 + index,
    event: "labeled",
    label: { name },
    actor: { login: "maintainer" },
    created_at: isoMillis(issue.createdAtMillis),
  }));

const blockersJson = (issue: FakeGitHubItem) =>
  issue.blockers.map((number) => ({ number, state: "open", repository_url: apiRoot }));

const passingChecks = {
  check_runs: [
    {
      name: "test",
      status: "completed",
      conclusion: "success",
      started_at: "2026-11-01T00:00:00Z",
      completed_at: "2026-11-01T00:01:00Z",
    },
  ],
};

const listsIssue = (url: URL) => {
  const label = url.searchParams.get("labels");
  const since = Date.parse(url.searchParams.get("since") ?? "1970-01-01T00:00:00Z");
  return (issue: FakeGitHubItem) =>
    (label === null || issue.labels.includes(label)) && issue.updatedAtMillis >= since;
};

const closingReferences = (pull: FakeGitHubItem) => ({
  number: pull.number,
  closingIssuesReferences: {
    nodes: pull.closes.map((number) => ({ number, repository: { nameWithOwner: repository } })),
  },
});

const GraphqlRequest = Schema.Struct({
  query: Schema.String,
  variables: Schema.Record(Schema.String, Schema.NullOr(Schema.Union([Schema.String, Schema.Finite]))),
});

type GraphqlRequest = typeof GraphqlRequest.Type;

const decodeGraphqlRequest = Schema.decodeUnknownOption(Schema.fromJsonString(GraphqlRequest));

const closingReferencePage = (github: FakeGitHub, { variables }: GraphqlRequest) => {
  const start = Number(variables.cursor ?? 0);
  const pulls = [...github.pulls.values()].toSorted((left, right) => createdAt(left) - createdAt(right));
  const end = start + pageSize;
  const more = end < pulls.length;
  return {
    pullRequests: {
      pageInfo: { hasNextPage: more, endCursor: more ? String(end) : null },
      nodes: pulls.slice(start, end).map(closingReferences),
    },
  };
};

const aliasPattern = /(\w+): (?:pullRequest|issue)\(number: \$(\w+)\)/g;

export const numberAliases = <V>(query: string, variables: Readonly<Record<string, V>>) =>
  [...query.matchAll(aliasPattern)].map(
    ([, alias = "", variable = ""]) => [alias, variables[variable]] as const,
  );

const namedPullReferences = (github: FakeGitHub, { query, variables }: GraphqlRequest) =>
  Object.fromEntries(
    numberAliases(query, variables).map(([alias, number]) => [
      alias,
      Option.getOrNull(
        Option.map(Option.fromUndefinedOr(github.pulls.get(Number(number))), closingReferences),
      ),
    ]),
  );

const blockedIssue = (issue: FakeGitHubItem) => ({
  number: issue.number,
  blockedBy: {
    pageInfo: { hasNextPage: false },
    nodes: issue.blockers.map((number) => ({
      number,
      state: "OPEN",
      repository: { nameWithOwner: repository },
    })),
  },
  timelineItems: {
    pageInfo: { hasPreviousPage: false },
    nodes: issue.labels.map((name) => ({
      createdAt: isoMillis(issue.createdAtMillis),
      actor: { __typename: "User", login: "maintainer" },
      label: { name, updatedAt: isoMillis(0) },
    })),
  },
});

const namedIssues = (github: FakeGitHub, { query, variables }: GraphqlRequest) =>
  Object.fromEntries(
    numberAliases(query, variables).map(([alias, number]) => [
      alias,
      Option.getOrNull(Option.map(Option.fromUndefinedOr(github.issues.get(Number(number))), blockedIssue)),
    ]),
  );

const graphqlOperations = [
  { operation: "query ClosingReferences(", answer: closingReferencePage },
  { operation: "query BlockedIssues(", answer: namedIssues },
];

const graphqlResponse = (github: FakeGitHub, request: GraphqlRequest) => {
  const known = graphqlOperations.find(({ operation }) => request.query.includes(operation));
  const answer = known?.answer ?? namedPullReferences;
  return Response.json({ data: { repository: answer(github, request) } });
};

type ItemsOf = (github: FakeGitHub) => Map<number, FakeGitHubItem>;

const pullsOf: ItemsOf = (github) => github.pulls;
const issuesOf: ItemsOf = (github) => github.issues;
const issuesOrPullsOf: ItemsOf = (github) => new Map([...github.pulls, ...github.issues]);

type Route = (github: FakeGitHub, url: URL, number: number) => Option.Option<Reply>;

const reply = (body: Schema.Json): Option.Option<Reply> => Option.some({ body, link: null });

const itemReply =
  (items: ItemsOf, json: (item: FakeGitHubItem) => Schema.Json): Route =>
  (github, _url, number) =>
    Option.map(Option.fromUndefinedOr(items(github).get(number)), (item) => ({
      body: json(item),
      link: null,
    }));

const getRoutes: ReadonlyArray<readonly [RegExp, Route]> = [
  [/^\/user$/, () => reply({ login: "cogwork[bot]" })],
  [
    /^\/repos\/acme\/example\/pulls$/,
    (github, url) => Option.some(listPage(sortedAsListed(github.pulls.values(), url), url, pullJson)),
  ],
  [/^\/repos\/acme\/example\/pulls\/(\d+)$/, itemReply(pullsOf, pullDetailJson)],
  [/^\/repos\/acme\/example\/pulls\/\d+\/(?:comments|reviews)$/, () => reply([])],
  [/^\/repos\/acme\/example\/git\/ref\/heads\/main$/, () => reply({ object: { sha: "main-1" } })],
  [/^\/repos\/acme\/example\/collaborators\/[^/]+\/permission$/, () => reply({ permission: "write" })],
  [/^\/repos\/acme\/example\/commits\/[^/]+\/check-runs$/, () => reply(passingChecks)],
  [
    /^\/repos\/acme\/example\/issues$/,
    (github, url) =>
      Option.some(
        listPage(sortedAsListed([...github.issues.values()].filter(listsIssue(url)), url), url, issueJson),
      ),
  ],
  [/^\/repos\/acme\/example\/issues\/(\d+)$/, itemReply(issuesOf, issueJson)],
  [/^\/repos\/acme\/example\/issues\/(\d+)\/comments$/, itemReply(issuesOrPullsOf, commentsJson)],
  [/^\/repos\/acme\/example\/issues\/(\d+)\/events$/, itemReply(issuesOf, labelEventsJson)],
  [/^\/repos\/acme\/example\/issues\/(\d+)\/dependencies\/blocked_by$/, itemReply(issuesOf, blockersJson)],
];

const encodeJson = Schema.encodeUnknownOption(Schema.fromJsonString(Schema.Json));

const fnvOffset = 2_166_136_261;
const fnvPrime = 16_777_619;

const etagOf = ({ body }: Reply) => {
  const text = Option.getOrThrow(encodeJson(body));
  const hash = Array.from(text).reduce(
    (current, character) => Math.imul(current ^ (character.codePointAt(0) ?? 0), fnvPrime) >>> 0,
    fnvOffset,
  );
  return `"${hash.toString(16)}-${text.length}"`;
};

const replyHeaders = (etag: string, link: string | null) => {
  const headers = new Headers({ etag });
  if (link !== null) headers.set("link", link);
  return headers;
};

const conditionalResponse = (request: Request, sent: Reply) => {
  const etag = etagOf(sent);
  if (request.headers.get("if-none-match") === etag)
    return new Response(null, { status: 304, headers: { etag } });
  return Response.json(sent.body, { headers: replyHeaders(etag, sent.link) });
};

const notFound = (request: Request) =>
  Response.json({ message: `Not Found: ${request.method} ${request.url}` }, { status: 404 });

const routedReply = (github: FakeGitHub, url: URL) =>
  Option.flatMap(
    Option.fromUndefinedOr(getRoutes.find(([pattern]) => pattern.test(url.pathname))),
    ([pattern, route]) => route(github, url, Number(pattern.exec(url.pathname)?.[1])),
  );

export const fakeGitHub =
  (github: FakeGitHub): ProviderResponder =>
  (request, body) => {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/graphql") {
      return graphqlResponse(github, Option.getOrThrow(decodeGraphqlRequest(body)));
    }
    return Option.match(routedReply(github, url), {
      onNone: () => notFound(request),
      onSome: (sent) => conditionalResponse(request, sent),
    });
  };
