import {
  connectionIdOf,
  defaultControlStore,
  type IssueTrackerConfig,
  IssueTrackerType,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import { deregisterWorkspace, getIssueTrackerPeople, getLinearTeams } from "./commands";
import { ControlStore } from "./control-store";
import { DaemonEventPublisher } from "./event-publisher";
import { GitHubClient } from "./github/client";
import { LinearClient } from "./linear/client";
import { emptyRegistry, type RegisteredWorkspace, type RegistryState } from "./projects/projector";
import { WorkspaceManagement } from "./projects/registry-management";
import { readOnlyRegistry, WorkspaceRegistry } from "./projects/registry-service";
import { runCriticalCaller } from "./testing/request-caller";

const workspaceOf = (name: string, issueTracker: IssueTrackerConfig): RegisteredWorkspace => ({
  source: "test",
  contributions: [],
  repository: "acme/web",
  config: WorkspaceConfig.make({
    id: WorkspaceId.make(name),
    displayName: name,
    checkoutPath: `/repos/${name}`,
    issueTracker,
    linearHistory: false,
  }),
});

const github = workspaceOf("web", { type: IssueTrackerType.make("github"), connectionId: "unbound" });
const linear = workspaceOf("app", {
  type: IssueTrackerType.make("linear"),
  connectionId: "unbound",
  teams: ["ENG"],
});
const teamless = workspaceOf("ops", { type: IssueTrackerType.make("linear"), connectionId: "unbound" });

const trackers = Layer.mergeAll(
  runCriticalCaller,
  Layer.succeed(
    WorkspaceRegistry,
    readOnlyRegistry({ workspaces: [github, linear, teamless], failures: [] }),
  ),
  Layer.mock(GitHubClient, {
    listAssignees: (repo) =>
      Effect.succeed(repo.connectionId === connectionIdOf("github", "acme") ? ["taylorfsteele"] : []),
  }),
  Layer.mock(LinearClient, {
    listActiveUsers: (ref) =>
      Effect.succeed(
        ref.account.connectionId === connectionIdOf("linear", "acme")
          ? [
              {
                id: "5f8c1a2e-3b4d-4e6f-8a9b-0c1d2e3f4a5b",
                name: "Taylor Steele",
                displayName: "taylor.steele ",
              },
              { id: "0b6d9c1e-7a2f-4c3d-9e8b-1a2b3c4d5e6f", name: "Ada Lovelace", displayName: "" },
              { id: "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d", name: " ", displayName: "" },
            ]
          : [],
      ),
    listTeams: (ref) =>
      Effect.succeed(
        ref.account.connectionId === connectionIdOf("linear", "acme")
          ? [
              { key: "PROD", name: "Platform" },
              { key: "OPS", name: " " },
            ]
          : [],
      ),
  }),
);

const namedWorkspace = { ...github, config: { ...github.config, displayName: "Acme web" } };

class RemovedWorkspaces extends Context.Service<
  RemovedWorkspaces,
  Ref.Ref<ReadonlyArray<readonly [string, string | undefined]>>
>()("@cogwork/engine/commands.test/RemovedWorkspaces") {
  static readonly layer = Layer.effect(
    RemovedWorkspaces,
    Ref.make<ReadonlyArray<readonly [string, string | undefined]>>([]),
  );
}

const deregisterServices = (
  registry: Ref.Ref<RegistryState>,
  removed: Ref.Ref<ReadonlyArray<readonly [string, string | undefined]>>,
) =>
  Layer.mergeAll(
    Layer.mock(WorkspaceRegistry, { state: Ref.get(registry) }),
    Layer.mock(WorkspaceManagement, {
      deregister: (workspace) => Ref.set(registry, emptyRegistry).pipe(Effect.map(() => workspace)),
    }),
    Layer.mock(ControlStore, {
      health: "available",
      seed: defaultControlStore,
      picture: Effect.succeed({ ...defaultControlStore }),
    }),
    Layer.mock(DaemonEventPublisher, {
      publishWorkspaceRemoved: (workspace, displayName) =>
        Ref.modify(removed, (events) => [true, [...events, [workspace, displayName] as const]]),
      publishControlStore: Effect.succeed,
    }),
  );

const deregisterLayer: Layer.Layer<
  WorkspaceRegistry | WorkspaceManagement | DaemonEventPublisher | RemovedWorkspaces
> = Layer.unwrap(
  Effect.gen(function* () {
    const registry = yield* Ref.make<RegistryState>({ workspaces: [namedWorkspace], failures: [] });
    return deregisterServices(registry, yield* RemovedWorkspaces);
  }),
).pipe(Layer.provideMerge(RemovedWorkspaces.layer));

describe("getIssueTrackerPeople", () => {
  it.effect("offers a GitHub workspace's assignable logins through the chosen Connection", () =>
    Effect.gen(function* () {
      const people = yield* getIssueTrackerPeople({
        workspace: github.config.id,
        connection: connectionIdOf("github", "acme"),
      });

      assert.deepStrictEqual(people, [{ identity: "taylorfsteele", label: "taylorfsteele" }]);
    }).pipe(Effect.provide(trackers)),
  );

  it.effect("offers a Linear workspace's active users by name and stores their user id", () =>
    Effect.gen(function* () {
      const people = yield* getIssueTrackerPeople({
        workspace: linear.config.id,
        connection: connectionIdOf("linear", "acme"),
      });

      assert.deepStrictEqual(people, [
        { identity: "5f8c1a2e-3b4d-4e6f-8a9b-0c1d2e3f4a5b", label: "taylor.steele" },
        { identity: "0b6d9c1e-7a2f-4c3d-9e8b-1a2b3c4d5e6f", label: "Ada Lovelace" },
      ]);
    }).pipe(Effect.provide(trackers)),
  );

  it.effect("refuses a Connection from another tracker so no credential leaves for the wrong service", () =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        getIssueTrackerPeople({
          workspace: linear.config.id,
          connection: connectionIdOf("github", "acme"),
        }),
      );

      assert.include(
        Exit.isFailure(exit) ? Cause.pretty(exit.cause) : "listed people",
        "is not a linear Connection",
      );
    }).pipe(Effect.provide(trackers)),
  );
});

describe("deregisterWorkspace", () => {
  it.effect("names the removed workspace by the display name it had before deregistering", () =>
    Effect.gen(function* () {
      yield* deregisterWorkspace({ workspace: namedWorkspace.config.id });

      assert.deepStrictEqual(yield* Ref.get(yield* RemovedWorkspaces), [["web", "Acme web"]]);
    }).pipe(Effect.provide(deregisterLayer)),
  );
});

describe("getLinearTeams", () => {
  it.effect("offers each team the Connection can see by key and name, with no team configured", () =>
    Effect.gen(function* () {
      const teams = yield* getLinearTeams({
        workspace: teamless.config.id,
        connection: connectionIdOf("linear", "acme"),
      });

      assert.deepStrictEqual(teams, [{ key: "PROD", name: "Platform" }]);
    }).pipe(Effect.provide(trackers)),
  );

  it.effect("refuses a Connection from another tracker so no credential leaves for the wrong service", () =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        getLinearTeams({
          workspace: linear.config.id,
          connection: connectionIdOf("github", "acme"),
        }),
      );

      assert.include(
        Exit.isFailure(exit) ? Cause.pretty(exit.cause) : "listed teams",
        "is not a linear Connection",
      );
    }).pipe(Effect.provide(trackers)),
  );
});
