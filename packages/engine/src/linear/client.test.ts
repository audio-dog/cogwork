import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import { afterEach, vi } from "vitest";

import { type CredentialAccount, CredentialStore } from "../credential-store";
import { LinearClient, layer } from "./client";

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
});

const graphqlResponse = (data: unknown) => Response.json({ data });

const decodeGraphqlRequest = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({ query: Schema.String, variables: Schema.Record(Schema.String, Schema.Unknown) }),
  ),
);
const graphqlRequestOf = (init: RequestInit | undefined) =>
  Option.getOrThrow(decodeGraphqlRequest(String(init?.body)));

const usersPage = (nodes: ReadonlyArray<unknown>, endCursor: string | null) =>
  graphqlResponse({ users: { nodes, pageInfo: { hasNextPage: endCursor !== null, endCursor } } });

interface HistoryEntry {
  readonly createdAt: string;
  readonly addedLabels: ReadonlyArray<{ readonly name: string }> | null;
}

const stubHistory = (nodes: ReadonlyArray<HistoryEntry>) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        graphqlResponse({ issue: { history: { nodes, pageInfo: { hasNextPage: false, endCursor: null } } } }),
      ),
    ),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("LinearClient.listActiveUsers", () => {
  it.effect("collects active users from every page", () => {
    const requests: Array<{ readonly query: string; readonly variables: Record<string, unknown> }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof globalThis.fetch>((_input, init) => {
        const request = graphqlRequestOf(init);
        requests.push(request);
        return Promise.resolve(
          request.variables.after === "cursor-1"
            ? usersPage([{ id: "user-2", name: "Ada Lovelace", displayName: "ada" }], null)
            : usersPage([{ id: "user-1", name: "Taylor Steele", displayName: "taylor.steele" }], "cursor-1"),
        );
      }),
    );

    return Effect.gen(function* () {
      const users = yield* (yield* LinearClient).listActiveUsers(ref);

      assert.deepStrictEqual(
        users.map(({ id }) => id),
        ["user-1", "user-2"],
      );
      assert.include(requests[0]?.query, "active: { eq: true }");
    }).pipe(Effect.provide(layer.pipe(Layer.provide(credentials))));
  });
});

describe("LinearClient.issueAssignees", () => {
  it.effect("reads an issue that does not exist as having no assignees", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(graphqlResponse({ issue: null }))),
    );

    return Effect.gen(function* () {
      const assignees = yield* (yield* LinearClient).issueAssignees(ref, "ENG-404");

      assert.deepStrictEqual(assignees, []);
    }).pipe(Effect.provide(layer.pipe(Layer.provide(credentials))));
  });
});

describe("LinearClient.listTeams", () => {
  it.effect("collects every team page by key and name without a configured team", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof globalThis.fetch>((_input, init) => {
        const { variables } = graphqlRequestOf(init);
        const page =
          variables.after === "cursor-1"
            ? {
                nodes: [{ id: "team-2", key: "ENG", name: "Engineering" }],
                hasNextPage: false,
                endCursor: null,
              }
            : {
                nodes: [{ id: "team-1", key: "PROD", name: "Platform" }],
                hasNextPage: true,
                endCursor: "cursor-1",
              };
        return Promise.resolve(
          graphqlResponse({
            teams: {
              nodes: page.nodes,
              pageInfo: { hasNextPage: page.hasNextPage, hasPreviousPage: false, endCursor: page.endCursor },
            },
          }),
        );
      }),
    );

    return Effect.gen(function* () {
      const teams = yield* (yield* LinearClient).listTeams({ account });

      assert.deepStrictEqual(teams, [
        { key: "PROD", name: "Platform" },
        { key: "ENG", name: "Engineering" },
      ]);
    }).pipe(Effect.provide(layer.pipe(Layer.provide(credentials))));
  });
});

describe("LinearClient.readTriggerIssue", () => {
  it.effect("gives the identifiers of open blocks relations from every relation page", () => {
    const relation = (type: string, identifier: string, state: string) => ({
      type,
      issue: { identifier, state: { type: state } },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof globalThis.fetch>((_input, init) => {
        const { variables } = graphqlRequestOf(init);
        const relations =
          variables.after === "cursor-1"
            ? {
                nodes: [relation("blocks", "ENG-4", "unstarted"), relation("blocks", "ENG-5", "canceled")],
                pageInfo: { hasNextPage: false, endCursor: null },
              }
            : {
                nodes: [
                  relation("blocks", "ENG-2", "started"),
                  relation("blocks", "ENG-3", "completed"),
                  relation("related", "ENG-6", "started"),
                ],
                pageInfo: { hasNextPage: true, endCursor: "cursor-1" },
              };
        return Promise.resolve(
          graphqlResponse({
            issue: {
              id: "issue-7",
              identifier: "ENG-7",
              title: "Blocked issue",
              url: "https://linear.app/acme/issue/ENG-7",
              labels: { nodes: [] },
              state: { name: "Todo", type: "unstarted" },
              inverseRelations: relations,
            },
          }),
        );
      }),
    );

    return Effect.gen(function* () {
      const issue = yield* (yield* LinearClient).readTriggerIssue(ref, "ENG-7");

      assert.deepStrictEqual(issue?.openBlockerIds, ["ENG-2", "ENG-4"]);
    }).pipe(Effect.provide(layer.pipe(Layer.provide(credentials))));
  });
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
    }).pipe(Effect.provide(layer.pipe(Layer.provide(credentials)))),
  );
});
