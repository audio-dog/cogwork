import {
  ConnectionOverview,
  ConnectionReadiness,
  type ContributionSettingRow,
  defaultControlStore,
  HarnessReadiness,
  IssueTrackerType,
  NeedIdentity,
  PluginContribution,
  PluginContributionLoad,
  PrivateWorkspaceOverlayScope,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import { ConnectionStore } from "./connection";
import { ControlStore } from "./control-store";
import { HarnessReadinessCache } from "./harness-readiness";
import { PluginManager } from "./plugin";
import type { RegisteredWorkspace } from "./projects/projector";
import { readOnlyRegistry, WorkspaceRegistry } from "./projects/registry-service";
import { MachineReadinessSource, layer as machineReadinessLayer } from "./workflow-machine-readiness";

const decodeOverview = Schema.decodeEffect(ConnectionOverview);
const decodePluginContribution = Schema.decodeEffect(PluginContribution);

const connectionsWith = (linear: "Ready" | "NotReady") =>
  decodeOverview({
    connections: [
      {
        system: "github",
        connection: {
          id: "github/taylorfsteele",
          system: "github",
          account: "taylorfsteele",
          status: "established",
        },
        readiness: ConnectionReadiness.cases.Ready.make({}),
      },
      {
        system: "linear",
        connection: { id: "linear/acme", system: "linear", account: "acme", status: "established" },
        readiness:
          linear === "Ready"
            ? ConnectionReadiness.cases.Ready.make({})
            : ConnectionReadiness.cases.NotReady.make({ reason: "Re-connect" }),
      },
      {
        system: "slack",
        connection: null,
        readiness: ConnectionReadiness.cases.NotReady.make({ reason: "Not connected" }),
      },
    ],
  });

const workspace: RegisteredWorkspace = {
  source: "test",
  contributions: [
    {
      id: "local:repo/skill/effect-ts",
      authority: "local:repo",
      kind: "skill",
      localName: "effect-ts",
      file: "/repos/web/.agents/skills/effect-ts/SKILL.md",
    },
    {
      id: "local:repo/rules/style",
      authority: "local:repo",
      kind: "rules",
      localName: "style",
      file: "/repos/web/.agents/rules/style.md",
    },
    {
      id: "local:repo/mcp/browser",
      authority: "local:repo",
      kind: "mcp-server",
      localName: "browser",
      file: "/repos/web/.agents/mcp/browser.json",
    },
  ],
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("web"),
    displayName: "Test workspace",
    checkoutPath: "/repos/web",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    linearHistory: false,
  }),
};

const pluginContribution = (
  localName: string,
  kind: "skill" | "mcp-server",
  load: (typeof PluginContribution.Encoded)["load"],
) =>
  decodePluginContribution({
    id: `plugin:linear/${kind === "skill" ? "skill" : "mcp"}/${localName}`,
    authority: "plugin:linear",
    kind,
    localName,
    summary: "Linear",
    file: `/plugins/linear/${localName}`,
    load,
  });

const linearServer = (credentialAvailable: boolean) =>
  pluginContribution(
    "linear",
    "mcp-server",
    PluginContributionLoad.cases.Loaded.make({
      mcpServer: {
        endpoint: "https://mcp.linear.app",
        secretEnv: null,
        tools: { read: [], write: [] },
        reads: [],
        credentialAvailable,
      },
    }),
  );

const pluginContributions = Effect.fn("MachineReadinessTest.pluginContributions")(function* () {
  return [
    yield* pluginContribution("triage", "skill", PluginContributionLoad.cases.Loaded.make({})),
    yield* pluginContribution(
      "broken",
      "skill",
      PluginContributionLoad.cases.Failed.make({ reason: "file is empty" }),
    ),
    yield* linearServer(false),
  ];
});

const browserOverlay = (workspace: string): ContributionSettingRow => ({
  contribution: { id: "local:repo/mcp/browser", kind: "mcp-server" },
  scope: PrivateWorkspaceOverlayScope.make({ workspace: WorkspaceId.make(workspace) }),
  enabled: true,
});

class ReadinessInputs extends Context.Service<
  ReadinessInputs,
  {
    readonly connections: Ref.Ref<ConnectionOverview>;
    readonly plugins: Ref.Ref<ReadonlyArray<PluginContribution>>;
  }
>()("@cogwork/engine/workflow-machine-readiness.test/ReadinessInputs") {
  static readonly layer = Layer.effect(
    ReadinessInputs,
    Effect.all(
      {
        connections: Effect.flatMap(connectionsWith("NotReady"), Ref.make),
        plugins: Effect.flatMap(pluginContributions(), Ref.make<ReadonlyArray<PluginContribution>>),
      },
      { concurrency: 1 },
    ),
  );
}

const pictureWith = (settings: ReadonlyArray<ContributionSettingRow>) => ({
  ...defaultControlStore,
  contributionSettings: settings,
});

const inputDoubles = Layer.unwrap(
  Effect.map(ReadinessInputs, (inputs) =>
    Layer.mergeAll(
      Layer.mock(ConnectionStore, { overview: Ref.get(inputs.connections) }),
      Layer.mock(PluginManager, { contributions: () => Ref.get(inputs.plugins) }),
    ),
  ),
);

const readinessDoubles = (settings: ReadonlyArray<ContributionSettingRow>, registered: RegisteredWorkspace) =>
  Layer.mergeAll(
    Layer.mock(ControlStore, {
      health: "available",
      seed: pictureWith(settings),
      picture: Effect.succeed(pictureWith(settings)),
    }),
    Layer.succeed(WorkspaceRegistry, readOnlyRegistry({ workspaces: [registered], failures: [] })),
    Layer.mock(HarnessReadinessCache, {
      readiness: () => Effect.succeed(HarnessReadiness.make({ harnesses: [], checkedAtMillis: 0 })),
    }),
    inputDoubles,
  ).pipe(Layer.provideMerge(ReadinessInputs.layer));

const readinessLayer = (settings: ReadonlyArray<ContributionSettingRow>, registered = workspace) =>
  machineReadinessLayer.pipe(Layer.provideMerge(readinessDoubles(settings, registered)));

const readyNeedsWith = (settings: ReadonlyArray<ContributionSettingRow>) =>
  MachineReadinessSource.pipe(
    Effect.flatMap((source) => source.current),
    Effect.map(({ readyNeeds }) => readyNeeds),
    Effect.provide(readinessLayer(settings)),
  );

describe("MachineReadinessSource", () => {
  it.effect("reports ready Connections and contributions that satisfy a need", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* readyNeedsWith([]), [
        NeedIdentity.make("github/taylorfsteele"),
        NeedIdentity.make("local:repo/skill/effect-ts"),
        NeedIdentity.make("plugin:linear/skill/triage"),
      ]);
    }),
  );

  it.effect.each([
    { case: "this Workspace's overlay switches it on", overlay: "web", ready: true },
    { case: "another Workspace's overlay leaves it off", overlay: "api", ready: false },
  ])("a repository MCP server is a ready need when $case", ({ overlay, ready }) =>
    Effect.gen(function* () {
      const readyNeeds = yield* readyNeedsWith([browserOverlay(overlay)]);

      assert.strictEqual(readyNeeds.includes(NeedIdentity.make("local:repo/mcp/browser")), ready);
    }),
  );

  it.effect.each([
    { case: "undeclared", worktrees: undefined, declared: false },
    { case: "declared as not needed", worktrees: { setup: "not-needed" as const }, declared: true },
  ])("reports a Workspace's Worktree setup as $case", ({ worktrees, declared }) =>
    Effect.gen(function* () {
      const { workspaces } = yield* (yield* MachineReadinessSource).current;

      assert.deepStrictEqual(
        workspaces.map(({ worktreeSetupDeclared }) => worktreeSetupDeclared),
        [declared],
      );
    }).pipe(
      Effect.provide(
        readinessLayer([], {
          ...workspace,
          config: WorkspaceConfig.make({ ...workspace.config, worktrees }),
        }),
      ),
    ),
  );

  it.effect("reads Plugin contributions again when a Connection's readiness changes", () =>
    Effect.gen(function* () {
      const source = yield* MachineReadinessSource;
      const inputs = yield* ReadinessInputs;
      const before = (yield* source.current).readyNeeds;
      yield* Ref.set(inputs.plugins, [yield* linearServer(true)]);
      yield* Ref.set(inputs.connections, yield* connectionsWith("Ready"));
      const after = (yield* source.current).readyNeeds;

      assert.isFalse(before.includes(NeedIdentity.make("plugin:linear/mcp/linear")));
      assert.isTrue(after.includes(NeedIdentity.make("plugin:linear/mcp/linear")));
    }).pipe(Effect.provide(readinessLayer([]))),
  );
});
