import { DatabaseSync } from "node:sqlite";

import {
  localOwner,
  MachineReadiness,
  Principal,
  WorkflowCatalogEntry,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowNodeId,
  WorkflowWorkspaceSelection,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";

import { bootControlStoreLayer } from "./control-store";
import * as DaemonEventBus from "./daemon-event-bus";
import { githubSourceControlActionEntries } from "./github/provider";
import { slackReviewTemplate } from "./github/provider-slack-review-template";
import { githubPullRequestEntries } from "./github/pull-request-trigger-source";
import { granolaWorkflowCatalogContribution } from "./granola/granola-source";
import * as Harness from "./harness";
import { issueTrackerWorkflowCatalogContribution } from "./issue-workflow-catalog";
import { slackEntries } from "./slack-source";
import { clockEntries, clockSource } from "./triggers/clock-source";
import { trackerTriggerEntries, trackerTriggerFilters } from "./triggers/tracker-trigger-source";
import { SourceFailure } from "./triggers/trigger-source";
import { Workflows, layer as workflowsLayer } from "./workflow";
import { registeredActionRowsFor } from "./workflow-action-registry";
import {
  cogworkWorkflowCatalogContribution,
  type WorkflowCatalogContribution,
  WorkflowCatalogContributions,
} from "./workflow-catalog";
import * as MachineReadinessSource from "./workflow-machine-readiness";

const machine = MachineReadiness.make({
  workspaces: [{ id: WorkspaceId.make("cogwork"), binds: ["github"], worktreeSetupDeclared: true }],
  connections: [
    { system: "github", ready: true, reason: null },
    { system: "granola", ready: false, reason: "Granola login expired" },
  ],
  harnesses: [],
  defaultHarness: null,
  readyNeeds: [],
});

const triggerContribution: WorkflowCatalogContribution = {
  entries: [
    WorkflowCatalogEntry.make({
      key: WorkflowCatalogKey.make("github.issue-opened"),
      name: "Issue opened",
      kind: "trigger",
      system: "github",
      connection: "github/main",
      requires: [],
      parameters: [],
      itemKind: "issue",
      actsOn: [],
      requiresWorkspace: false,
      workspaceSource: null,
      permissionProfile: "read-only",
      agentInputs: [],
      emits: [],
    }),
  ],
  templates: [slackReviewTemplate],
};

const clockContribution: WorkflowCatalogContribution = {
  entries: clockEntries,
  templates: [],
  options: clockSource.options ?? [],
};

const githubReviewContribution: WorkflowCatalogContribution = {
  entries: [...githubSourceControlActionEntries, ...slackEntries, ...registeredActionRowsFor("slack")],
  templates: [],
};

export const unreachableWorkspace = WorkspaceId.make("unreachable");
export const labelWorkspaces = [WorkspaceId.make("first"), WorkspaceId.make("second")] as const;
const listedInOf = (workspace: WorkspaceId | undefined) => (workspace === undefined ? [] : [workspace]);
const githubLabelOptions: WorkflowCatalogContribution = {
  entries: [],
  templates: [],
  options: [
    {
      system: "github",
      readers: {
        label: (workspace) =>
          workspace === unreachableWorkspace
            ? Effect.fail(
                new SourceFailure({
                  source: "github",
                  reason: "unavailable",
                  retryAfterMillis: null,
                  message: "GitHub unavailable",
                }),
              )
            : Effect.succeed(
                ["needs-triage", workspace ?? "none"].map((value) => ({
                  value,
                  name: value,
                  listedIn: listedInOf(workspace),
                })),
              ),
      },
    },
  ],
};

export const document = WorkflowDocument.make({
  name: "Complete",
  workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
  triggers: [
    {
      id: WorkflowNodeId.make("start"),
      entry: WorkflowCatalogKey.make("github.issue-opened"),
      parameters: [],
      start: WorkflowNodeId.make("run"),
    },
  ],
  operations: [
    {
      id: WorkflowNodeId.make("run"),
      name: "Run",
      instructionPackage: null,
      instruction: "Do the work.",
      permissionProfile: "read-only",
      commands: { allow: [], deny: [] },
      connections: [],
      requires: [],
      model: { harness: null, model: null, options: [] },
      forEach: null,
      questions: [],
      transitions: [
        {
          when: [],
          actions: [{ entry: WorkflowCatalogKey.make("cogwork.stop"), parameters: [] }],
          handOff: null,
        },
      ],
      hints: [],
    },
  ],
});

export const incompleteDocument = WorkflowDocument.make({ ...document, triggers: [] });

export const temporaryStore = Effect.fn("test.temporaryWorkflowsStore")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const dir = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-workflows-" });
  return path.join(dir, "control.db");
});

const catalogLayer = Layer.succeed(WorkflowCatalogContributions, [
  cogworkWorkflowCatalogContribution,
  issueTrackerWorkflowCatalogContribution("github"),
  issueTrackerWorkflowCatalogContribution("linear"),
  { entries: githubSourceControlActionEntries, templates: [] },
  {
    entries: [
      ...trackerTriggerEntries("github"),
      ...trackerTriggerFilters("github"),
      ...githubPullRequestEntries,
    ],
    templates: [],
  },
  { entries: [...trackerTriggerEntries("linear"), ...trackerTriggerFilters("linear")], templates: [] },
  triggerContribution,
  granolaWorkflowCatalogContribution,
  githubReviewContribution,
  clockContribution,
  githubLabelOptions,
]);

export const testLayer = (
  storePath: string,
  busLayer: Layer.Layer<DaemonEventBus.DaemonEventBus> = DaemonEventBus.layer,
) => {
  const controlStore = bootControlStoreLayer(storePath, { backupDirectory: `${storePath}.backups` });
  const readiness = MachineReadinessSource.testLayer(machine);
  const harness = Harness.layer([]);
  const workflows = workflowsLayer.pipe(
    Layer.provide(catalogLayer),
    Layer.provide(readiness),
    Layer.provide(Layer.mergeAll(controlStore, busLayer, harness)),
  );
  return Layer.mergeAll(workflows, busLayer, controlStore, readiness, Layer.succeed(Principal, localOwner));
};

export const withWorkflows = <A, E, R>(
  storePath: string,
  use: (workflows: typeof Workflows.Service) => Effect.Effect<A, E, R>,
) => Effect.flatMap(Workflows, use).pipe(Effect.provide(testLayer(storePath)));

const openDatabase = (storePath: string) => Effect.sync(() => new DatabaseSync(storePath));

const markWorkflowEnabledCorrupt = (database: DatabaseSync, id: string) =>
  Effect.sync(() => {
    database.prepare("UPDATE workflows SET enabled = 2 WHERE id = ?").run(id);
  });

const closeDatabase = (database: DatabaseSync) =>
  Effect.sync(() => {
    database.close();
  });

export const corruptStoredRow = (storePath: string, id: string) =>
  Effect.acquireUseRelease(
    openDatabase(storePath),
    (database) => markWorkflowEnabledCorrupt(database, id),
    closeDatabase,
  );
