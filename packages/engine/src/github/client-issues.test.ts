import { GitHubIssueFieldId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { vi } from "vitest";

import { GitHubClient } from "./client";
import { fetchLayer, issueResponse, jsonResponse, repo, withFetchClient } from "./client-fixtures";

const priorityFieldId = GitHubIssueFieldId.make(42);
const secondaryFieldId = GitHubIssueFieldId.make(43);

describe("GitHub issue reads", () => {
  it.effect("reads the number and repository of an issue's open blockers", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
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

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const blockers = yield* client.listOpenBlockers(repo, 287);

      assert.deepStrictEqual(blockers, [
        { number: 1050, repository: "colonylabs/cogwork" },
        { number: 5, repository: "other-org/lib" },
      ]);
      const [input, init] = fetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      assert.strictEqual(
        new URL(new Request(input, init).url).pathname,
        "/repos/colonylabs/cogwork/issues/287/dependencies/blocked_by",
      );
    }).pipe(Effect.provide(fetchLayer(fetch)));
  });
});

describe("GitHub client", () => {
  it.effect("lists every open issue across GitHub pages", () => {
    const issue = (number: number) => ({
      node_id: `I_issue_${number}`,
      number,
      title: `issue ${number}`,
      labels: [],
      body: null,
      state: "open",
      created_at: "2026-09-09T12:00:00Z",
    });
    const firstPage = Array.from({ length: 100 }, (_, index) => issue(index + 1));
    const fetch = vi.fn<typeof globalThis.fetch>((input) => {
      const url = input instanceof Request ? input.url : String(input);
      const page = new URL(url).searchParams.get("page");
      return Promise.resolve(jsonResponse(page === "1" ? firstPage : [issue(101)]));
    });

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const issues = yield* client.listIssues(repo);
      assert.strictEqual(issues.length, 101);
      assert.strictEqual(issues.at(-1)?.number, 101);
      assert.strictEqual(issues.at(-1)?.nodeId, "I_issue_101");
      assert.deepStrictEqual(
        fetch.mock.calls.map(([input]) =>
          new URL(input instanceof Request ? input.url : String(input)).searchParams.get("page"),
        ),
        ["1", "2"],
      );
    }).pipe(withFetchClient(fetch));
  });

  it.effect("lists open and closed issues carrying one label", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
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

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const issues = yield* client.listIssues(repo, { state: "all", label: "origin:selfperf" });
      const request = new URL(new Request(fetch.mock.calls[0]?.[0] ?? "").url);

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
    }).pipe(withFetchClient(fetch));
  });

  it.effect("finds one issue by body marker", () => {
    const marker = "<!-- cogwork:write key=create-key -->";
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        jsonResponse({
          items: [
            { ...issueResponse(415), body: "<!-- cogwork:write key=another-create-key -->" },
            { ...issueResponse(416), body: marker },
          ],
        }),
      ),
    );

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const issue = yield* client.findIssueWithMarker(repo, marker);
      const [input] = fetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new URL(input instanceof Request ? input.url : String(input));

      assert.strictEqual(issue?.number, 416);
      assert.strictEqual(request.pathname, "/search/issues");
      assert.strictEqual(
        request.searchParams.get("q"),
        `repo:colonylabs/cogwork is:issue in:body "${marker}"`,
      );
      assert.strictEqual(request.searchParams.get("per_page"), "100");
    }).pipe(withFetchClient(fetch));
  });

  it.effect("refreshes a body marker search after an earlier miss", () => {
    const marker = "<!-- cogwork:write key=create-key -->";
    const fetch = vi.fn<typeof globalThis.fetch>((input, init) => {
      const request = new Request(input, init);
      if (fetch.mock.calls.length === 1) {
        return Promise.resolve(jsonResponse({ items: [] }, 200, { etag: '"empty"' }));
      }
      return Promise.resolve(
        request.headers.has("if-none-match")
          ? new Response(null, { status: 304 })
          : jsonResponse({ items: [{ ...issueResponse(416), body: marker }] }),
      );
    });

    return Effect.gen(function* () {
      const client = yield* GitHubClient;

      assert.isNull(yield* client.findIssueWithMarker(repo, marker));
      assert.strictEqual((yield* client.findIssueWithMarker(repo, marker))?.number, 416);
    }).pipe(withFetchClient(fetch));
  });

  it.effect("rejects issue history without state and creation time", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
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

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(client.listIssues(repo, { state: "all" }));
      assert.strictEqual(error.reason, "unavailable");
    }).pipe(withFetchClient(fetch));
  });

  it.effect("lists issue field values in one GraphQL request and keeps partial results", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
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

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      assert.deepStrictEqual(
        yield* client.listIssueFieldValues(repo, ["I_issue_454", "I_missing"]),
        new Map([[454, new Map([[priorityFieldId, "Urgent"]])]]),
      );
      assert.strictEqual(fetch.mock.calls.length, 1);
      const [input, init] = fetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new Request(input, init);
      assert.strictEqual(request.url, "https://api.github.com/graphql");
      const body = yield* Effect.promise(() => request.json());
      assert.deepStrictEqual(body.variables, { ids: ["I_issue_454", "I_missing"] });
    }).pipe(withFetchClient(fetch));
  });

  it.effect("lists every issue field value page", () => {
    const fetch = vi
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

    return Effect.gen(function* () {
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
      assert.strictEqual(fetch.mock.calls.length, 2);
      const bodies = yield* Effect.forEach(
        fetch.mock.calls,
        ([input, init]) => {
          const request = new Request(input, init);
          return Effect.promise(() => request.json());
        },
        { concurrency: 1 },
      );
      assert.deepStrictEqual(
        bodies.map(({ variables }) => variables),
        [{ ids: ["I_issue_454"] }, { id0: "I_issue_454", cursor0: "cursor-454" }],
      );
    }).pipe(withFetchClient(fetch));
  });

  it.effect("lists compatible organization issue fields by stable ID", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        jsonResponse([
          { id: 42, name: "Priority", data_type: "single_select" },
          { id: 43, name: "Target date", data_type: "date" },
        ]),
      ),
    );

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      assert.deepStrictEqual(yield* client.listPriorityFields(repo), [{ id: 42, name: "Priority" }]);
      const [input, init] = fetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new Request(input, init);
      assert.strictEqual(request.url, "https://api.github.com/orgs/colonylabs/issue-fields");
      assert.strictEqual(request.headers.get("x-github-api-version"), "2026-03-10");
    }).pipe(withFetchClient(fetch));
  });

  it.effect("names the permission needed when the issue field catalog is unavailable", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(jsonResponse({ message: "Resource not accessible by integration" }, 403)),
    );

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(client.listPriorityFields(repo));
      assert.include(error.message, "read:org or Issue Fields read permission");
      assert.isFalse(error.retryable ?? true);
    }).pipe(withFetchClient(fetch));
  });

  it.effect.each([
    ["collaborators", "/collaborators", (client: GitHubClient["Service"]) => client.listCollaborators(repo)],
    ["assignable users", "/assignees", (client: GitHubClient["Service"]) => client.listAssignees(repo)],
  ] as const)("lists %s from every page", ([, path, list]) => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({ login: `user-${index}` }));
    const fetch = vi.fn<typeof globalThis.fetch>((input) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (!url.pathname.endsWith(path)) return Promise.resolve(jsonResponse([], 404));
      return Promise.resolve(
        jsonResponse(url.searchParams.get("page") === "1" ? firstPage : [{ login: "user-100" }]),
      );
    });

    return Effect.gen(function* () {
      const users = yield* list(yield* GitHubClient);
      assert.lengthOf(users, 101);
      assert.strictEqual(users.at(-1), "user-100");
      assert.strictEqual(fetch.mock.calls.length, 2);
    }).pipe(withFetchClient(fetch));
  });

  it.effect("lists repository labels from every page", () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      name: `label-${index}`,
      color: "ededed",
    }));
    const fetch = vi.fn<typeof globalThis.fetch>((input) => {
      const url = input instanceof Request ? input.url : String(input);
      const page = new URL(url).searchParams.get("page");
      return Promise.resolve(jsonResponse(page === "1" ? firstPage : [{ name: "needs-triage" }]));
    });

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const labels = yield* client.listLabels(repo);
      assert.lengthOf(labels, 101);
      assert.strictEqual(labels.at(-1), "needs-triage");
      assert.strictEqual(fetch.mock.calls.length, 2);
    }).pipe(withFetchClient(fetch));
  });
});
