import { CallerClass } from "@cogwork/contracts";
import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import { TestClock } from "effect/testing";

import { type CredentialAccount, CredentialStore } from "../connections/credential-store";
import * as RequestBudget from "../request-budget";
import { RequestCaller } from "../request-budget";
import { runCriticalCaller } from "../testing/request-caller";
import { sourceFailure } from "../triggers/provider-trigger-source";
import { LinearClient, layer } from "./client";
import type { GraphQlVariables } from "./client-transport";

const account: CredentialAccount = {
  key: "ENG",
  issueTracker: "linear",
  organization: null,
  tokenEnv: "LINEAR_API_KEY",
  clientCredentials: null,
  oauthClientId: null,
};

const ref = { team: "ENG", account };

const credentials = Layer.mock(CredentialStore, {
  bearerToken: () => Effect.succeed({ source: "env", token: Redacted.make("lin_api_key"), identity: null }),
  invalidate: () => Effect.void,
});

const clientLayer = layer.pipe(
  Layer.provide(credentials),
  Layer.provide(RequestBudget.layer),
  Layer.merge(runCriticalCaller),
);

const decodeGraphqlRequest = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({ query: Schema.String, variables: Schema.Record(Schema.String, Schema.Json) }),
  ),
);
const graphqlRequestOf = (init: RequestInit | undefined) =>
  Option.getOrThrow(decodeGraphqlRequest(init?.body));

const stubGraphql = (dataFor: (variables: GraphQlVariables) => Schema.Json) => {
  const fetch = vi.fn<typeof globalThis.fetch>((_input, init) =>
    Promise.resolve(Response.json({ data: dataFor(graphqlRequestOf(init).variables) })),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

const usersPage = (nodes: Schema.JsonArray, endCursor: string | null) => ({
  users: { nodes, pageInfo: { hasNextPage: endCursor !== null, endCursor } },
});

const teamsPage = (nodes: Schema.JsonArray, endCursor: string | null) => ({
  teams: { nodes, pageInfo: { hasNextPage: endCursor !== null, hasPreviousPage: false, endCursor } },
});

const relation = (type: string, identifier: string, state: string) => ({
  type,
  issue: { identifier, state: { type: state } },
});

const relationsPage = (nodes: Schema.JsonArray, endCursor: string | null) => ({
  nodes,
  pageInfo: { hasNextPage: endCursor !== null, endCursor },
});

type HistoryEntry = {
  readonly createdAt: string;
  readonly addedLabels: ReadonlyArray<{ readonly name: string }> | null;
};

const stubHistory = (nodes: ReadonlyArray<HistoryEntry>) =>
  stubGraphql(() => ({ issue: { history: { nodes, pageInfo: { hasNextPage: false, endCursor: null } } } }));

afterEach(() => {
  vi.unstubAllGlobals();
});

interface ThrottledCase {
  readonly name: string;
  readonly clock: number;
  readonly headers: Record<string, string>;
  readonly retryAfterMillis: number;
}

describe("LinearClient.listActiveUsers", () => {
  it.effect("collects active users from every page", () =>
    Effect.gen(function* () {
      const fetch = stubGraphql((variables) =>
        variables.after === "cursor-1"
          ? usersPage([{ id: "user-2", name: "Ada Lovelace", displayName: "ada" }], null)
          : usersPage([{ id: "user-1", name: "Taylor Steele", displayName: "taylor.steele" }], "cursor-1"),
      );

      const users = yield* (yield* LinearClient).listActiveUsers(ref);

      assert.deepStrictEqual(
        users.map(({ id }) => id),
        ["user-1", "user-2"],
      );
      assert.include(graphqlRequestOf(fetch.mock.calls[0]?.[1]).query, "active: { eq: true }");
    }).pipe(Effect.provide(clientLayer)),
  );
});

describe("LinearClient.issueAssignees", () => {
  it.effect("reads an issue that does not exist as having no assignees", () =>
    Effect.gen(function* () {
      stubGraphql(() => ({ issue: null }));

      const assignees = yield* (yield* LinearClient).issueAssignees(ref, "ENG-404");

      assert.deepStrictEqual(assignees, []);
    }).pipe(Effect.provide(clientLayer)),
  );
});

describe("LinearClient.listTeams", () => {
  it.effect("collects every team page by key and name without a configured team", () =>
    Effect.gen(function* () {
      stubGraphql((variables) =>
        variables.after === "cursor-1"
          ? teamsPage([{ id: "team-2", key: "ENG", name: "Engineering" }], null)
          : teamsPage([{ id: "team-1", key: "PROD", name: "Platform" }], "cursor-1"),
      );

      const teams = yield* (yield* LinearClient).listTeams({ account });

      assert.deepStrictEqual(teams, [
        { key: "PROD", name: "Platform" },
        { key: "ENG", name: "Engineering" },
      ]);
    }).pipe(Effect.provide(clientLayer)),
  );
});

describe("LinearClient.readTriggerIssue", () => {
  it.effect("gives the identifiers of open blocks relations from every relation page", () =>
    Effect.gen(function* () {
      stubGraphql((variables) => ({
        issue: {
          id: "issue-7",
          identifier: "ENG-7",
          title: "Blocked issue",
          url: "https://linear.app/acme/issue/ENG-7",
          labels: { nodes: [] },
          state: { name: "Todo", type: "unstarted" },
          inverseRelations:
            variables.after === "cursor-1"
              ? relationsPage(
                  [relation("blocks", "ENG-4", "unstarted"), relation("blocks", "ENG-5", "canceled")],
                  null,
                )
              : relationsPage(
                  [
                    relation("blocks", "ENG-2", "started"),
                    relation("blocks", "ENG-3", "completed"),
                    relation("related", "ENG-6", "started"),
                  ],
                  "cursor-1",
                ),
        },
      }));

      const issue = yield* (yield* LinearClient).readTriggerIssue(ref, "ENG-7");

      assert.deepStrictEqual(issue?.openBlockerIds, ["ENG-2", "ENG-4"]);
    }).pipe(Effect.provide(clientLayer)),
  );
});

describe("Linear label history", () => {
  it.effect("finds when a label was applied among history entries that added no labels", () =>
    Effect.gen(function* () {
      stubHistory([
        { createdAt: "2026-11-17T23:52:41.102Z", addedLabels: null },
        { createdAt: "2026-11-17T23:52:51.256Z", addedLabels: [{ name: "needs-triage" }] },
        { createdAt: "2026-11-17T23:53:02.000Z", addedLabels: null },
      ]);
      const client = yield* LinearClient;

      const appliedAt = yield* client.labelAppliedAt(ref, "ENG-7", "needs-triage");

      assert.strictEqual(appliedAt, Date.parse("2026-11-17T23:52:51.256Z"));
    }).pipe(Effect.provide(clientLayer)),
  );
});

const lowBudgetHeaders = {
  "x-ratelimit-requests-limit": "5000",
  "x-ratelimit-requests-remaining": "100",
  "x-ratelimit-requests-reset": "600000",
};

interface StubbedResponse {
  readonly query: string;
  readonly data: Schema.Json;
  readonly headers?: Record<string, string>;
  readonly status?: number;
}

const anyRequest = "";

const stubResponses = (responses: ReadonlyArray<StubbedResponse>) => {
  const stubbedFor = (query: string) =>
    responses.find((response) => query.includes(response.query)) ?? { data: null, headers: {} };
  const toResponse = ({ data, headers, status }: Omit<StubbedResponse, "query">) =>
    Response.json({ data }, { headers, status });
  const fetch = vi.fn<typeof globalThis.fetch>((_input, init) =>
    Promise.resolve(toResponse(stubbedFor(graphqlRequestOf(init).query))),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

const triggerPollRefusal = (client: LinearClient["Service"]) =>
  Effect.flip(
    client.issueAssignees(ref, "ENG-1").pipe(Effect.provideService(RequestCaller, "trigger-poll")),
  ).pipe(Effect.map((refused) => [refused.reason, refused.retryAfterMillis]));

const createdIssue = {
  id: "issue-1",
  identifier: "ENG-9",
  url: "https://linear.app/acme/issue/ENG-9",
  sharedAccess: { sharedWithUsers: [] },
  reactions: [],
};

describe("Linear request budget", () => {
  it.effect("holds a Trigger poll read below the reserve that a Linear response reports", () =>
    Effect.gen(function* () {
      const fetch = stubResponses([{ query: anyRequest, data: { issue: null }, headers: lowBudgetHeaders }]);
      const client = yield* LinearClient;

      yield* client.issueAssignees(ref, "ENG-1");
      const refused = yield* triggerPollRefusal(client);
      yield* client.issueAssignees(ref, "ENG-1");

      assert.deepStrictEqual(refused, ["rate-limited", 600_000]);
      assert.strictEqual(fetch.mock.calls.length, 2);
    }).pipe(Effect.provide(clientLayer)),
  );

  it.effect("reads the budget from the response of a typed SDK read", () =>
    Effect.gen(function* () {
      stubResponses([
        {
          query: anyRequest,
          data: teamsPage([{ key: "ENG", name: "Engineering" }], null),
          headers: lowBudgetHeaders,
        },
      ]);
      const client = yield* LinearClient;

      yield* client.listTeams(ref);

      assert.deepStrictEqual(yield* triggerPollRefusal(client), ["rate-limited", 600_000]);
    }).pipe(Effect.provide(clientLayer)),
  );

  it.effect("reads the budget from the lazy fetch that follows a typed SDK write", () =>
    Effect.gen(function* () {
      stubResponses([
        { query: "TeamsByKey", data: { teams: { nodes: [{ id: "team-1", states: { nodes: [] } }] } } },
        {
          query: "issueCreate(",
          data: { issueCreate: { success: true, lastSyncId: 1, issue: { id: "issue-1" } } },
        },
        { query: "issue(id:", data: { issue: createdIssue }, headers: lowBudgetHeaders },
      ]);
      const client = yield* LinearClient;

      const created = yield* client.createIssue(ref, { title: "Follow-up", body: "", labels: [] });

      assert.strictEqual(created.identifier, "ENG-9");
      assert.deepStrictEqual(yield* triggerPollRefusal(client), ["rate-limited", 600_000]);
    }).pipe(Effect.provide(clientLayer)),
  );

  it.effect.each([
    { status: 429, reason: "rate-limited" },
    { status: 401, reason: "auth" },
  ])("reports a typed SDK read that Linear answers with $status as $reason", ({ status, reason }) =>
    Effect.gen(function* () {
      stubResponses([{ query: anyRequest, data: null, status }]);
      const client = yield* LinearClient;

      const failure = yield* Effect.flip(client.listTeams(ref));

      assert.strictEqual(failure.reason, reason);
    }).pipe(Effect.provide(clientLayer)),
  );

  it.effect.each(CallerClass.literals)(
    "stops %s reads for no more than one hour after a far reset",
    (caller) =>
      Effect.gen(function* () {
        stubResponses([
          {
            query: anyRequest,
            data: { issue: null },
            headers: {
              "x-ratelimit-requests-limit": "5000",
              "x-ratelimit-requests-remaining": "0",
              "x-ratelimit-requests-reset": String(Number.MAX_SAFE_INTEGER),
            },
          },
        ]);
        const client = yield* LinearClient;

        yield* client.issueAssignees(ref, "ENG-1");
        yield* TestClock.adjust("3599999 millis");
        const refused = yield* Effect.flip(
          client.issueAssignees(ref, "ENG-1").pipe(Effect.provideService(RequestCaller, caller)),
        );
        assert.deepStrictEqual([refused.reason, refused.retryAfterMillis], ["rate-limited", 1]);
        yield* TestClock.adjust("1 milli");
        yield* client.issueAssignees(ref, "ENG-1").pipe(Effect.provideService(RequestCaller, caller));
      }).pipe(Effect.provide(clientLayer)),
  );

  it.effect("keeps the budget when a Linear response reports more remaining than its limit", () =>
    Effect.gen(function* () {
      const respond = (headers: Record<string, string>) =>
        Response.json({ data: { issue: null } }, { headers });
      const fetch = vi
        .fn<typeof globalThis.fetch>(() => Promise.resolve(respond({})))
        .mockResolvedValueOnce(respond(lowBudgetHeaders))
        .mockResolvedValueOnce(respond({ ...lowBudgetHeaders, "x-ratelimit-requests-remaining": "5001" }));
      vi.stubGlobal("fetch", fetch);
      const client = yield* LinearClient;

      yield* client.issueAssignees(ref, "ENG-1");
      yield* client.issueAssignees(ref, "ENG-1");

      assert.deepStrictEqual(yield* triggerPollRefusal(client).pipe(Effect.orElseSucceed(() => "sent")), [
        "rate-limited",
        600_000,
      ]);
    }).pipe(Effect.provide(clientLayer)),
  );

  it.effect.each<ThrottledCase>([
    {
      name: "a huge retry-after",
      clock: 0,
      headers: { "retry-after": "1e306" },
      retryAfterMillis: 60_000,
    },
    {
      name: "a far retry-after",
      clock: 0,
      headers: { "retry-after": "86400000" },
      retryAfterMillis: 3_600_000,
    },
    { name: "a negative retry-after", clock: 0, headers: { "retry-after": "-5" }, retryAfterMillis: 60_000 },
    {
      name: "a fractional retry-after",
      clock: 0,
      headers: { "retry-after": "0.0005" },
      retryAfterMillis: 60_000,
    },
    {
      name: "a fractional reset behind an unreadable retry-after",
      clock: 0,
      headers: { "retry-after": "soon", "x-ratelimit-requests-reset": "600000.5" },
      retryAfterMillis: 600_001,
    },
    {
      name: "a reset in the past",
      clock: 600_000,
      headers: { "x-ratelimit-requests-reset": "1000" },
      retryAfterMillis: 60_000,
    },
  ])("reports a whole wait of no more than one hour for $name", ({ clock, headers, retryAfterMillis }) =>
    Effect.gen(function* () {
      stubResponses([{ query: anyRequest, data: null, status: 429, headers }]);
      yield* TestClock.adjust(clock);
      const client = yield* LinearClient;

      const throttled = yield* Effect.flip(client.issueAssignees(ref, "ENG-1"));
      const refused = yield* Effect.flip(client.issueAssignees(ref, "ENG-1"));

      assert.deepStrictEqual(
        [
          throttled.reason,
          throttled.retryAfterMillis,
          sourceFailure("linear", throttled).retryAfterMillis,
          refused.retryAfterMillis,
        ],
        ["rate-limited", retryAfterMillis, retryAfterMillis, retryAfterMillis],
      );
    }).pipe(Effect.provide(clientLayer)),
  );
});
