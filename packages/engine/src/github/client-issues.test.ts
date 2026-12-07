import { GitHubIssueFieldId } from "@cogwork/contracts";
import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { GitHubClient } from "./client";
import {
  fetchLayer,
  issueResponse,
  jsonResponse,
  pageOf,
  repo,
  requestUrl,
  withFetchClient,
} from "./client-fixtures";

const priorityFieldId = GitHubIssueFieldId.make(42);
const secondaryFieldId = GitHubIssueFieldId.make(43);

describe("GitHub issue reads", () => {
  const blockersFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse([
        { number: 1050, state: "open", repository_url: "https://api.github.com/repos/colonylabs/cogwork" },
        {
          number: 1049,
          state: "closed",
          repository_url: "https://api.github.com/repos/colonylabs/cogwork",
        },
        { number: 5, state: "open", repository_url: "https://api.github.com/repos/other-org/lib" },
      ]),
    ),
  );

  it.effect("reads the number and repository of an issue's open blockers", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const blockers = yield* client.listOpenBlockers(repo, 287);

      assert.deepStrictEqual(blockers, [
        { number: 1050, repository: "colonylabs/cogwork" },
        { number: 5, repository: "other-org/lib" },
      ]);
      const [input, init] = blockersFetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      assert.strictEqual(
        new URL(new Request(input, init).url).pathname,
        "/repos/colonylabs/cogwork/issues/287/dependencies/blocked_by",
      );
    }).pipe(Effect.provide(fetchLayer(blockersFetch))),
  );
});

describe("GitHub client", () => {
  const issue = (number: number) => ({
    node_id: `I_issue_${number}`,
    number,
    title: `issue ${number}`,
    labels: [],
    body: null,
    state: "open",
    created_at: "2026-09-09T12:00:00Z",
  });
  const firstIssuePage = Array.from({ length: 100 }, (_, index) => issue(index + 1));
  const issuePagesFetch = vi.fn<typeof globalThis.fetch>((input) =>
    Promise.resolve(jsonResponse(pageOf(input) === "1" ? firstIssuePage : [issue(101)])),
  );

  it.effect("lists every open issue across GitHub pages", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const issues = yield* client.listIssues(repo);
      assert.strictEqual(issues.length, 101);
      assert.strictEqual(issues.at(-1)?.number, 101);
      assert.strictEqual(issues.at(-1)?.nodeId, "I_issue_101");
      assert.deepStrictEqual(
        issuePagesFetch.mock.calls.map(([input]) => pageOf(input)),
        ["1", "2"],
      );
    }).pipe(withFetchClient(issuePagesFetch)),
  );

  const labelledIssuesFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse([
        {
          node_id: "I_issue_416",
          number: 416,
          title: "Performance regression",
          body: "<!-- cogwork:selfperf fingerprint=daemon.heap-headroom.below -->",
          state: "closed",
          created_at: "2026-09-09T12:00:00Z",
          labels: ["origin:selfperf"],
        },
      ]),
    ),
  );

  it.effect("lists open and closed issues carrying one label", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const issues = yield* client.listIssues(repo, { state: "all", label: "origin:selfperf" });
      const request = new URL(new Request(labelledIssuesFetch.mock.calls[0]?.[0] ?? "").url);

      assert.strictEqual(request.searchParams.get("state"), "all");
      assert.strictEqual(request.searchParams.get("labels"), "origin:selfperf");
      assert.deepStrictEqual(issues, [
        {
          nodeId: "I_issue_416",
          number: 416,
          title: "Performance regression",
          url: "https://github.com/colonylabs/cogwork/issues/416",
          labels: ["origin:selfperf"],
          assignees: [],
          isPullRequest: false,
          openBlockers: 0,
          body: "<!-- cogwork:selfperf fingerprint=daemon.heap-headroom.below -->",
          state: "closed",
          createdAtMillis: Date.UTC(2026, 8, 9, 12),
          updatedAtMillis: Date.UTC(2026, 8, 9, 12),
          authorLogin: undefined,
        },
      ]);
    }).pipe(withFetchClient(labelledIssuesFetch)),
  );

  const marker = "<!-- cogwork:write key=create-key -->";
  const markerSearchFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse({
        items: [
          issueResponse(415, [], "<!-- cogwork:write key=another-create-key -->"),
          issueResponse(416, [], marker),
        ],
      }),
    ),
  );

  it.effect("finds one issue by body marker", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const issue = yield* client.findIssueWithMarker(repo, marker);
      const [input] = markerSearchFetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = requestUrl(input);

      assert.strictEqual(issue?.number, 416);
      assert.strictEqual(request.pathname, "/search/issues");
      assert.strictEqual(
        request.searchParams.get("q"),
        `repo:colonylabs/cogwork is:issue in:body "${marker}"`,
      );
      assert.strictEqual(request.searchParams.get("per_page"), "100");
    }).pipe(withFetchClient(markerSearchFetch)),
  );

  const markerSearchAfterMissFetch = vi
    .fn<typeof globalThis.fetch>((input, init) =>
      Promise.resolve(
        new Request(input, init).headers.has("if-none-match")
          ? new Response(null, { status: 304 })
          : jsonResponse({ items: [issueResponse(416, [], marker)] }),
      ),
    )
    .mockResolvedValueOnce(jsonResponse({ items: [] }, 200, { etag: '"empty"' }));

  it.effect("refreshes a body marker search after an earlier miss", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;

      assert.isNull(yield* client.findIssueWithMarker(repo, marker));
      assert.strictEqual((yield* client.findIssueWithMarker(repo, marker))?.number, 416);
    }).pipe(withFetchClient(markerSearchAfterMissFetch)),
  );

  const incompleteIssueFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse([
        {
          node_id: "I_issue_416",
          number: 416,
          title: "Performance regression",
          labels: [],
          body: null,
        },
      ]),
    ),
  );

  it.effect("rejects issue history without state and creation time", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(client.listIssues(repo, { state: "all" }));
      assert.strictEqual(error.reason, "unavailable");
    }).pipe(withFetchClient(incompleteIssueFetch)),
  );

  const issueFieldValuesFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse({
        data: {
          nodes: [
            {
              id: "I_issue_454",
              number: 454,
              issueFieldValues: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: [
                  {
                    __typename: "IssueFieldSingleSelectValue",
                    name: "Urgent",
                    field: { fullDatabaseId: "42" },
                  },
                  { __typename: "IssueFieldDateValue" },
                ],
              },
            },
            null,
          ],
        },
      }),
    ),
  );

  it.effect("lists issue field values in one GraphQL request and keeps partial results", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      assert.deepStrictEqual(
        yield* client.listIssueFieldValues(repo, ["I_issue_454", "I_missing"]),
        new Map([[454, new Map([[priorityFieldId, "Urgent"]])]]),
      );
      assert.strictEqual(issueFieldValuesFetch.mock.calls.length, 1);
      const [input, init] = issueFieldValuesFetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new Request(input, init);
      assert.strictEqual(request.url, "https://api.github.com/graphql");
      const body = yield* Effect.promise(() => request.json());
      assert.deepStrictEqual(body.variables, { ids: ["I_issue_454", "I_missing"] });
    }).pipe(withFetchClient(issueFieldValuesFetch)),
  );

  const issueFieldValuePagesFetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(
      jsonResponse({
        data: {
          nodes: [
            {
              id: "I_issue_454",
              number: 454,
              issueFieldValues: {
                pageInfo: { hasNextPage: true, endCursor: "cursor-454" },
                nodes: [
                  {
                    __typename: "IssueFieldSingleSelectValue",
                    name: "High",
                    field: { fullDatabaseId: "43" },
                  },
                ],
              },
            },
          ],
        },
      }),
    )
    .mockResolvedValueOnce(
      jsonResponse({
        data: {
          issue0: {
            id: "I_issue_454",
            number: 454,
            issueFieldValues: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  __typename: "IssueFieldSingleSelectValue",
                  name: "Urgent",
                  field: { fullDatabaseId: "42" },
                },
              ],
            },
          },
        },
      }),
    );

  it.effect("lists every issue field value page", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      assert.deepStrictEqual(
        yield* client.listIssueFieldValues(repo, ["I_issue_454"]),
        new Map([
          [
            454,
            new Map([
              [secondaryFieldId, "High"],
              [priorityFieldId, "Urgent"],
            ]),
          ],
        ]),
      );
      assert.strictEqual(issueFieldValuePagesFetch.mock.calls.length, 2);
      const bodies = yield* Effect.forEach(
        issueFieldValuePagesFetch.mock.calls,
        ([input, init]) => Effect.promise(() => new Request(input, init).json()),
        { concurrency: 1 },
      );
      assert.deepStrictEqual(
        bodies.map(({ variables }) => variables),
        [{ ids: ["I_issue_454"] }, { id0: "I_issue_454", cursor0: "cursor-454" }],
      );
    }).pipe(withFetchClient(issueFieldValuePagesFetch)),
  );

  const issueFieldCatalogFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse([
        { id: 42, name: "Priority", data_type: "single_select" },
        { id: 43, name: "Target date", data_type: "date" },
      ]),
    ),
  );

  it.effect("lists compatible organization issue fields by stable ID", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      assert.deepStrictEqual(yield* client.listPriorityFields(repo), [{ id: 42, name: "Priority" }]);
      const [input, init] = issueFieldCatalogFetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new Request(input, init);
      assert.strictEqual(request.url, "https://api.github.com/orgs/colonylabs/issue-fields");
      assert.strictEqual(request.headers.get("x-github-api-version"), "2026-03-10");
    }).pipe(withFetchClient(issueFieldCatalogFetch)),
  );

  const forbiddenCatalogFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(jsonResponse({ message: "Resource not accessible by integration" }, 403)),
  );

  it.effect("names the permission needed when the issue field catalog is unavailable", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(client.listPriorityFields(repo));
      assert.include(error.message, "read:org or Issue Fields read permission");
      assert.isFalse(error.retryable ?? true);
    }).pipe(withFetchClient(forbiddenCatalogFetch)),
  );

  const firstUserPage = Array.from({ length: 100 }, (_, index) => ({ login: `user-${index}` }));
  const userPageResponse = (input: RequestInfo | URL, path: string) => {
    const url = requestUrl(input);
    if (!url.pathname.endsWith(path)) return jsonResponse([], 404);
    return jsonResponse(url.searchParams.get("page") === "1" ? firstUserPage : [{ login: "user-100" }]);
  };
  const userPagesFetch = (path: string) =>
    vi.fn<typeof globalThis.fetch>((input) => Promise.resolve(userPageResponse(input, path)));

  it.effect.each([
    [
      "collaborators",
      userPagesFetch("/collaborators"),
      (client: GitHubClient["Service"]) => client.listCollaborators(repo),
    ],
    [
      "assignable users",
      userPagesFetch("/assignees"),
      (client: GitHubClient["Service"]) => client.listAssignees(repo),
    ],
  ] as const)("lists %s from every page", ([, fetch, list]) =>
    Effect.gen(function* () {
      const users = yield* list(yield* GitHubClient);
      assert.lengthOf(users, 101);
      assert.strictEqual(users.at(-1), "user-100");
      assert.strictEqual(fetch.mock.calls.length, 2);
    }).pipe(withFetchClient(fetch)),
  );

  const firstLabelPage = Array.from({ length: 100 }, (_, index) => ({
    name: `label-${index}`,
    color: "ededed",
  }));
  const labelPagesFetch = vi.fn<typeof globalThis.fetch>((input) =>
    Promise.resolve(jsonResponse(pageOf(input) === "1" ? firstLabelPage : [{ name: "needs-triage" }])),
  );

  it.effect("lists repository labels from every page", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const labels = yield* client.listLabels(repo);
      assert.lengthOf(labels, 101);
      assert.strictEqual(labels.at(-1), "needs-triage");
      assert.strictEqual(labelPagesFetch.mock.calls.length, 2);
    }).pipe(withFetchClient(labelPagesFetch)),
  );

  const issueComment = (id: number) => ({
    id,
    body: `comment ${id}`,
    created_at: "2026-09-09T12:00:00Z",
    author_association: "MEMBER",
    user: { login: "maintainer", type: "User" },
  });
  const commentPage = (thread: ReadonlyArray<number>, page: number) =>
    thread.slice((page - 1) * 100, page * 100);
  const commentPageEtag = (comments: ReadonlyArray<number>) => `"comments-${comments.join(",")}"`;
  const commentPageHeaders = (thread: ReadonlyArray<number>, page: number) => {
    const headers = new Headers({ etag: commentPageEtag(commentPage(thread, page)) });
    if (thread.length <= page * 100) return headers;
    headers.set(
      "link",
      `<https://api.github.com/repos/colonylabs/cogwork/issues/850/comments?per_page=100&page=${page + 1}>; rel="next"`,
    );
    return headers;
  };
  const conditionalResponse = (request: Request, thread: ReadonlyArray<number>, page: number) =>
    request.headers.get("if-none-match") === commentPageHeaders(thread, page).get("etag")
      ? new Response(null, { status: 304 })
      : jsonResponse(commentPage(thread, page).map(issueComment), 200, commentPageHeaders(thread, page));
  const conditionalCommentFetch = (thread: ReadonlyArray<number>) =>
    vi.fn<typeof globalThis.fetch>((input, init) =>
      Promise.resolve(conditionalResponse(new Request(input, init), thread, Number(pageOf(input) ?? 1))),
    );
  const conditionalReads = (fetch: ReturnType<typeof conditionalCommentFetch>) =>
    fetch.mock.calls.map(([input, init]) => [
      pageOf(input) ?? "1",
      new Request(input, init).headers.has("if-none-match"),
    ]);

  const unchangedThread = [1];
  const unchangedThreadFetch = conditionalCommentFetch(unchangedThread);

  it.effect("reads an unchanged trigger comment page again as a 304 with its known comments", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const first = yield* client.listTriggerComments(repo, 850);
      const second = yield* client.listTriggerComments(repo, 850);

      assert.deepStrictEqual(
        [first, second].map((comments) => comments.map(({ body }) => body)),
        [["comment 1"], ["comment 1"]],
      );
      assert.deepStrictEqual(conditionalReads(unchangedThreadFetch), [
        ["1", false],
        ["1", true],
      ]);
    }).pipe(withFetchClient(unchangedThreadFetch)),
  );

  const growingThread = Array.from({ length: 100 }, (_, index) => index + 1);
  const growingThreadFetch = conditionalCommentFetch(growingThread);

  it.effect("reads a comment added after an unchanged full comment page", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      yield* client.listTriggerComments(repo, 850);
      growingThread.push(101);
      const comments = yield* client.listTriggerComments(repo, 850);

      assert.strictEqual(comments.at(-1)?.body, "comment 101");
      assert.deepStrictEqual(conditionalReads(growingThreadFetch).slice(2), [
        ["1", true],
        ["2", true],
      ]);
    }).pipe(withFetchClient(growingThreadFetch)),
  );
});
