import {
  HarnessName,
  MachineReadiness,
  PrincipalId,
  WorkflowCatalog,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowId,
  WorkflowNodeId,
  type WorkflowOption,
  type WorkflowRecord,
  WorkflowWorkspaceSelection,
  WorkspaceId,
} from "@cogwork/contracts";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import * as Effect from "effect/Effect";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { vi } from "vitest";

import { WorkflowEditor } from "../components/workflow-editor";
import { openTestWorkingCopies } from "../testing/working-copies";
import type { MemoryDaemonProbe } from "../testing/working-copy-daemon";
import {
  type WorkflowClient,
  WorkflowProvider,
  type WorkflowSessionState,
  workflowProviderValue,
} from "./workflow-session";
import { type ListWorkflowOptions, WorkingCopiesProvider } from "./working-copy-provider";

const codex = HarnessName.make("codex");
const startedKey = WorkflowCatalogKey.make("test.started");
const doneKey = WorkflowCatalogKey.make("test.done");
const workId = WorkflowNodeId.make("work");
const outcomeId = WorkflowNodeId.make("outcome");
const yesId = WorkflowNodeId.make("yes");

export const workflowDocument = WorkflowDocument.make({
  name: "Local name",
  workspaces: WorkflowWorkspaceSelection.cases.Listed.make({ workspaces: [WorkspaceId.make("cogwork")] }),
  triggers: [],
  operations: [],
});

export const record: WorkflowRecord = {
  id: WorkflowId.make("workflow-1"),
  principal: PrincipalId.make("person"),
  workingCopy: workflowDocument,
  workingRevision: 1,
  publishedCopy: null,
  publishedRevision: null,
  enabled: false,
  diagnostics: [],
  readiness: [],
};

export const everyDocument = WorkflowDocument.make({
  name: "Every workspace",
  workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
  triggers: [
    {
      id: WorkflowNodeId.make("started"),
      entry: startedKey,
      parameters: [{ id: "target", value: "" }],
      filters: [],
      start: workId,
    },
  ],
  operations: [
    {
      id: workId,
      name: "Work",
      instructionPackage: null,
      instruction: "Do the work.",
      permissionProfile: "read-only",
      commands: { allow: [], deny: [] },
      connections: [],
      requires: [],
      model: { harness: codex, model: "gpt-5", options: [] },
      forEach: null,
      questions: [{ id: outcomeId, text: "Done?", choices: [{ id: yesId, name: "Yes" }] }],
      transitions: [
        {
          when: [{ question: outcomeId, choice: yesId }],
          actions: [{ entry: doneKey, parameters: [] }],
          handOff: null,
        },
      ],
      hints: [],
    },
  ],
});

export const catalog = WorkflowCatalog.make({
  entries: [
    {
      key: startedKey,
      name: "Started",
      kind: "trigger",
      system: null,
      connection: null,
      requires: [],
      parameters: [{ id: "target", required: false, source: "live", values: [] }],
      itemKind: null,
      actsOn: [],
      requiresWorkspace: true,
      workspaceSource: null,
      permissionProfile: "read-only",
      agentInputs: [],
      emits: [],
    },
    {
      key: doneKey,
      name: "Done",
      kind: "action",
      system: null,
      connection: null,
      requires: [],
      parameters: [{ id: "target", required: false, source: "live", values: [] }],
      itemKind: null,
      actsOn: [],
      requiresWorkspace: true,
      workspaceSource: "agent",
      permissionProfile: "read-only",
      agentInputs: [],
      emits: [],
    },
  ],
  instructionPackages: [],
  harnesses: [{ name: codex, models: [{ id: "gpt-5", options: [] }] }],
});

const filterEntry = (key: string, name: string, system: string | null) => ({
  key: WorkflowCatalogKey.make(key),
  name,
  kind: "filter" as const,
  system,
  connection: null,
  requires: [],
  parameters: [],
  itemKind: null,
  actsOn: [],
  requiresWorkspace: true,
  workspaceSource: null,
  permissionProfile: "read-only" as const,
  agentInputs: [],
  emits: [],
});

export const filterCatalog = WorkflowCatalog.make({
  ...catalog,
  entries: [
    ...catalog.entries,
    filterEntry("test.unblocked", "Item is not blocked", null),
    filterEntry("github.issue-not-blocked", "Issue is not blocked", "github"),
  ],
});

export const machine = MachineReadiness.make({
  workspaces: [
    { id: WorkspaceId.make("first"), binds: [], worktreeSetupDeclared: true },
    { id: WorkspaceId.make("second"), binds: [], worktreeSetupDeclared: true },
  ],
  connections: [],
  harnesses: [{ name: codex, available: true }],
  defaultHarness: codex,
  readyNeeds: [],
});

export const sessionState = (
  workflows: ReadonlyArray<WorkflowRecord>,
  overrides: Partial<WorkflowSessionState> = {},
): WorkflowSessionState => ({
  workflows,
  catalog: null,
  machine: null,
  workspaceLabels: new Map(),
  templates: [],
  harnesses: { catalogs: null, readiness: null, controlStore: null },
  needs: [],
  loading: false,
  ...overrides,
});

export const everyRecord: WorkflowRecord = {
  ...record,
  workingCopy: everyDocument,
  publishedCopy: everyDocument,
  publishedRevision: 1,
};

const noId = WorkflowNodeId.make("no");

const transitionDocument = WorkflowDocument.make({
  ...everyDocument,
  operations: everyDocument.operations.map((operation) => ({
    ...operation,
    questions: [
      {
        id: outcomeId,
        text: "Done?",
        choices: [
          { id: yesId, name: "Yes" },
          { id: noId, name: "No" },
        ],
      },
    ],
    transitions: [
      {
        when: [{ question: outcomeId, choice: yesId }],
        actions: [{ entry: doneKey, parameters: [{ id: "target", value: "first" }] }],
        handOff: null,
      },
      {
        when: [{ question: outcomeId, choice: noId }],
        actions: [{ entry: doneKey, parameters: [{ id: "target", value: "second" }] }],
        handOff: null,
      },
    ],
  })),
});

export const transitionRecord: WorkflowRecord = {
  ...everyRecord,
  workingCopy: transitionDocument,
  publishedCopy: transitionDocument,
};

export const unused = () => Promise.reject(new Error("unexpected call"));

export const sessionClient: WorkflowClient = { create: unused, switchEnabled: unused, delete: unused };

export const listFrom =
  (
    fake: (...args: Parameters<ListWorkflowOptions>) => Promise<ReadonlyArray<WorkflowOption>>,
  ): ListWorkflowOptions =>
  (...args) =>
    Effect.promise(() => fake(...args));

export const memoryRouter = () =>
  createRouter({ routeTree: createRootRoute(), history: createMemoryHistory({ initialEntries: ["/"] }) });

export const disposers: Array<() => Promise<void>> = [];

const renderResolving = <A,>(root: Root, tree: ReactNode, value: A) => {
  root.render(tree);
  return Promise.resolve(value);
};

export const mountEditor = (
  workflow: WorkflowRecord,
  {
    session = { catalog, machine },
    listOptions,
    importReview,
    onPublished,
  }: {
    readonly session?: Partial<WorkflowSessionState>;
    readonly listOptions?: ListWorkflowOptions;
    readonly importReview?: ReadonlyArray<string>;
    readonly onPublished?: () => void;
  } = {},
) => {
  const mount = (copies: Awaited<ReturnType<typeof openTestWorkingCopies>>) => {
    disposers.push(copies.dispose);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    return act(() =>
      renderResolving(
        root,
        <RouterContextProvider router={memoryRouter()}>
          <WorkflowProvider value={workflowProviderValue(sessionState([workflow], session), sessionClient)}>
            <WorkingCopiesProvider client={copies.client}>
              <WorkflowEditor workflow={workflow} importReview={importReview} onPublished={onPublished} />
            </WorkingCopiesProvider>
          </WorkflowProvider>
        </RouterContextProvider>,
        { container, root, daemon: copies.daemon },
      ),
    );
  };
  return openTestWorkingCopies([workflow], listOptions).then(mount);
};

export const eventually = (assertion: () => void | Promise<void>) =>
  vi.waitFor(() => Promise.resolve(act(() => Effect.runPromise(Effect.yieldNow))).then(() => assertion()));

const enterText = (input: HTMLInputElement, text: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  return Promise.resolve();
};

export const typeInto = (input: HTMLInputElement, text: string) => act(() => enterText(input, text));

export const buttonNamed = (container: HTMLElement, text: string) =>
  [...container.querySelectorAll("button")].find(({ textContent }) => textContent === text);

export const unmountEditors = () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  return Promise.all(disposers.splice(0).map((dispose) => dispose())).then(() => undefined);
};

export const mount = (workflow: WorkflowRecord, options?: Parameters<typeof mountEditor>[1]) =>
  Effect.promise(() => mountEditor(workflow, options)).pipe(
    Effect.map((mounted) => ({
      ...mounted,
      probe: <A, E>(use: (probe: MemoryDaemonProbe) => Effect.Effect<A, E>) =>
        Effect.promise(() => mounted.daemon(use)),
    })),
  );

export const until = (assertion: () => void | Promise<void>) => Effect.promise(() => eventually(assertion));
