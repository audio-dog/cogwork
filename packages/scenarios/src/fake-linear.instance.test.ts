import { ConnectionFailure, ConnectionId, IssueTrackerError } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { LinearVerbs } from "./abilities/linear.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { CommandError } from "./daemon-client.ts";
import { askOf } from "./fake-linear-probe.mjs";
import { type FakeLinear, makeFakeLinear } from "./fake-linear.mjs";
import { registerWorkspace } from "./registered-workspace.ts";
import { rejectionOf } from "./rejection-of.ts";
import type { Cogwork } from "./start-cogwork.mjs";

type LinearCogwork = Cogwork & LinearVerbs;

const key = "lin_api_acme";
const connectionId = ConnectionId.make("linear/default");
const teams = [
  { key: "ENG", name: "Engineering" },
  { key: "DES", name: "Design" },
];
const createdAt = "2026-12-16T10:00:00.000Z";

const establishWith = ({ send }: LinearCogwork, given: string) =>
  send("EstablishConnection", {
    establishment: {
      system: "linear" as const,
      account: "default",
      source: { _tag: "ApiKey" as const, key: given },
    },
  });

const teamsReader = Effect.fn("teamsReader")(function* (cogwork: LinearCogwork) {
  const { id } = yield* Effect.promise(() => registerWorkspace(cogwork));
  if (id === undefined) return assert.fail("The registration gave no ID.");
  return () => cogwork.send("GetLinearTeams", { workspace: id, connection: connectionId });
});

type ReadTeams = Effect.Success<ReturnType<typeof teamsReader>>;

const readConnection = Effect.fn("readConnection")(function* ({ send }: LinearCogwork) {
  const { connections } = yield* Effect.promise(() => send("GetConnections"));
  const item = connections.find(({ system }) => system === "linear");
  return { id: item?.connection?.id, readiness: item?.readiness._tag };
});

const failureOf = Effect.fn("failureOf")(function* <A>(start: () => Promise<A>) {
  const rejection = yield* rejectionOf(start);
  assert.instanceOf(rejection, CommandError);
  return rejection;
});

const checkTeamsFail = Effect.fn("checkTeamsFail")(function* (
  readTeams: ReadTeams,
  reason: IssueTrackerError["reason"],
) {
  const { cause } = yield* failureOf(readTeams);
  assert.instanceOf(cause, IssueTrackerError);
  assert.strictEqual(cause.reason, reason);
});

const addTeams = Effect.fn("addTeams")(function* (linear: FakeLinear) {
  for (const team of teams) yield* Effect.promise(() => linear.team(team));
});

const checkConnection = Effect.fn("checkConnection")(function* (
  cogwork: LinearCogwork,
  readTeams: ReadTeams,
) {
  const { linear } = cogwork;
  const { cause } = yield* failureOf(() => establishWith(cogwork, "lin_api_unknown"));
  assert.instanceOf(cause, ConnectionFailure);
  assert.include(cause.message, "Authentication required");
  assert.strictEqual((yield* readConnection(cogwork)).id, undefined);

  yield* Effect.promise(() => linear.workspace({ key, name: "Acme", account: "Sam Rivera" }));
  yield* addTeams(linear);
  yield* Effect.promise(() => establishWith(cogwork, key));
  assert.deepStrictEqual(yield* readConnection(cogwork), { id: connectionId, readiness: "Ready" });
  assert.deepStrictEqual(yield* Effect.promise(readTeams), teams);
});

const checkFailures = Effect.fn("checkFailures")(function* ({ linear }: LinearCogwork, readTeams: ReadTeams) {
  yield* Effect.promise(() => linear.answer(500));
  yield* checkTeamsFail(readTeams, "unavailable");
  yield* Effect.promise(() => linear.answer(200));
  assert.deepStrictEqual(yield* Effect.promise(readTeams), teams);
  yield* Effect.promise(() => linear.revokeKey(key));
  yield* checkTeamsFail(readTeams, "auth");
});

const startFake = Effect.fn("startFake")(function* () {
  const linear = makeFakeLinear(() => Date.parse(createdAt));
  yield* Effect.promise(() => linear.workspace({ key, name: "Acme Labs", account: "Sam Rivera" }));
  yield* addTeams(linear);
  const send = askOf(linear.handle, key);
  const ask = (...given: Parameters<typeof send>) => Effect.promise(() => send(...given));
  return { linear, ask };
});

describe("the fake Linear", () => {
  it.live("[AS-2317] gives the engine the workspace of a key and its teams, and rejects each other key", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork<LinearVerbs>();
      const { linear } = cogwork;
      const readTeams = yield* teamsReader(cogwork);
      yield* checkConnection(cogwork, readTeams);
      yield* checkFailures(cogwork, readTeams);
      const requests = linear.requests();
      assert.deepInclude(requests, { operation: "viewer", variables: {}, key: "lin_api_unknown" });
      assert.deepInclude(requests, { operation: "teams", variables: { first: 250, after: null }, key });
      assert.deepStrictEqual(linear.unanswered, []);
    }),
  );

  it.effect("[AS-2317] answers the reads of an issue, and names an operation that it does not answer", () =>
    Effect.gen(function* () {
      const { linear, ask } = yield* startFake();
      const { url, ...added } = yield* Effect.promise(() =>
        linear.issue({ team: "ENG", number: 42, title: "The export stops", state: "In Progress" }),
      );
      assert.deepStrictEqual(added, { key: "ENG-42" });
      assert.strictEqual(url, "https://linear.app/acme-labs/issue/ENG-42");

      const { viewer } = (yield* ask("viewer")).data;
      assert.deepInclude(viewer, { name: "Sam Rivera", displayName: "Sam Rivera" });
      const { organization } = (yield* ask("organization")).data;
      assert.deepInclude(organization, { name: "Acme Labs", urlKey: "acme-labs" });

      const { issue } = (yield* ask("TriggerIssue", { id: "ENG-42" })).data;
      assert.deepInclude(issue, {
        identifier: "ENG-42",
        title: "The export stops",
        url,
        state: { name: "In Progress", type: "started" },
        createdAt,
        updatedAt: createdAt,
      });
      const comments = yield* ask("IssueComments", { id: issue.id, after: null });
      assert.deepNestedInclude(comments, { "data.issue.description": null, "data.issue.comments.nodes": [] });
      const history = yield* ask("IssueHistory", { id: issue.id, after: null });
      assert.deepNestedInclude(history, { "data.issue.history.nodes": [] });

      const { errors } = yield* ask("IssueLabelByName", { id: issue.id, label: "bug" });
      assert.include(errors[0]?.message, "IssueLabelByName");
      yield* ask("TeamsByKey", { key: "ENG", label: "bug" });
      assert.deepStrictEqual(linear.unanswered, [
        "IssueLabelByName",
        "TeamsByKey: The fake Linear does not know the variable `label`.",
      ]);
    }),
  );

  it.effect("[AS-2317] gives the issues of a team that a filter of the Triggers selects", () =>
    Effect.gen(function* () {
      const { linear, ask } = yield* startFake();
      yield* Effect.promise(() => linear.issue({ team: "ENG", number: 1, title: "Open" }));
      yield* Effect.promise(() => linear.issue({ team: "ENG", number: 2, title: "Closed", state: "Done" }));
      const { id } = (yield* ask("TriggerIssue", { id: "ENG-2" })).data.issue;
      const since = { updatedAt: { gte: createdAt } };
      const later = { updatedAt: { gte: "2026-12-16T10:00:01.000Z" } };
      const cases = [
        { filter: since, issues: ["ENG-1", "ENG-2"] },
        { filter: later, issues: [] },
        { filter: { ...since, state: { type: { nin: ["completed", "canceled"] } } }, issues: ["ENG-1"] },
        { filter: { or: [later, { id: { in: [id] } }] }, issues: ["ENG-2"] },
        { filter: { ...since, labels: { name: { eq: "bug" } } }, issues: [] },
        { filter: { ...since, assignee: { id: { in: ["sam"] } } }, issues: [] },
      ];
      for (const { filter, issues } of cases) {
        const { nodes } = (yield* ask("TeamsByKey", { key: "ENG", filter, after: null })).data.teams;
        const listed = nodes.flatMap((team) => team.issues.nodes.map(({ identifier }) => identifier));
        assert.deepStrictEqual(listed, issues);
      }
      const byKey = (yield* ask("TeamsByKey", { key: "ENG" })).data.teams.nodes[0];
      const byId = (yield* ask("TeamById", { id: byKey?.id })).data.team;
      assert.deepStrictEqual(byId, byKey);
    }),
  );

  it.effect("[AS-2317] rejects a number that the team has already, and a team that no workspace has", () =>
    Effect.gen(function* () {
      const { linear } = yield* startFake();
      const addIssue = () => linear.issue({ team: "ENG", number: 42, title: "The export stops" });
      yield* Effect.promise(addIssue);
      const taken = "The fake Linear has the issue `ENG-42` already.";
      assert.propertyVal(yield* rejectionOf(addIssue), "message", taken);
      yield* Effect.promise(() => linear.removeTeam("ENG"));
      const missing = "The fake Linear has no team `ENG`.";
      assert.propertyVal(yield* rejectionOf(addIssue), "message", missing);
    }),
  );
});
