import { HarnessName, WorkspaceId } from "./base-schemas";
import {
  NeedIdentity,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowNodeId,
  WorkflowWorkspaceSelection,
} from "./workflow";
import { MachineReadiness, WorkflowCatalog } from "./workflow-catalog";
import { Decoded } from "./workflow-diagnostic";
import { adviseReadiness } from "./workflow-readiness";
import { validateWorkflow } from "./workflow-validation";

const codex = HarnessName.make("codex");
const issueOpenedKey = WorkflowCatalogKey.make("github.issue-opened");
const commentKey = WorkflowCatalogKey.make("github.comment");
const triageId = WorkflowNodeId.make("triage");
const decisionId = WorkflowNodeId.make("decision");

export const baseDocument = WorkflowDocument.make({
  name: "Issue helper",
  workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
  triggers: [
    {
      id: WorkflowNodeId.make("issue-opened"),
      entry: issueOpenedKey,
      parameters: [{ id: "label", value: "ready" }],
      start: triageId,
    },
  ],
  operations: [
    {
      id: triageId,
      name: "Triage",
      instructionPackage: null,
      instruction: "Decide what to do.",
      permissionProfile: "full",
      commands: { allow: [], deny: [] },
      connections: [],
      requires: [],
      model: { harness: codex, model: "gpt-5", options: [] },
      forEach: null,
      questions: [
        {
          id: decisionId,
          text: "Proceed?",
          choices: [
            { id: WorkflowNodeId.make("yes"), name: "Yes" },
            { id: WorkflowNodeId.make("no"), name: "No" },
          ],
        },
      ],
      transitions: [
        {
          when: [],
          actions: [{ entry: commentKey, parameters: [] }],
          handOff: null,
        },
      ],
      hints: [],
    },
  ],
});

export const baseCatalog = WorkflowCatalog.make({
  entries: [
    {
      key: issueOpenedKey,
      name: "Issue opened",
      kind: "trigger",
      system: "github",
      connection: "github/main",
      requires: [],
      parameters: [{ id: "label", required: true, source: "fixed", values: ["ready"] }],
      itemKind: "issue",
      actsOn: [],
      requiresWorkspace: true,
      workspaceSource: null,
      permissionProfile: "read-only",
      agentInputs: [],
      emits: [],
    },
    {
      key: commentKey,
      name: "Comment",
      kind: "action",
      system: "github",
      connection: "github/main",
      requires: [],
      parameters: [],
      itemKind: null,
      actsOn: ["issue"],
      requiresWorkspace: true,
      workspaceSource: "item-else-agent",
      permissionProfile: "full",
      agentInputs: ["comment"],
      emits: [],
    },
  ],
  instructionPackages: ["triage-agent"],
  harnesses: [
    {
      name: codex,
      models: [{ id: "gpt-5", options: [] }],
    },
  ],
});

export const baseMachine = MachineReadiness.make({
  workspaces: [{ id: WorkspaceId.make("cogwork"), binds: ["github"], worktreeSetupDeclared: true }],
  connections: [{ system: "github", ready: true, reason: null }],
  harnesses: [{ name: codex, available: true }],
  defaultHarness: codex,
  readyNeeds: [NeedIdentity.make("tools")],
});

export const operation = baseDocument.operations[0];
if (!operation) throw new Error("missing base Operation");
export const transition = operation.transitions[0];
if (!transition) throw new Error("missing base Transition");

export const documentWith = (change: Partial<WorkflowDocument>) =>
  WorkflowDocument.make({ ...baseDocument, ...change });
export const catalogWith = (change: Partial<WorkflowCatalog>) =>
  WorkflowCatalog.make({ ...baseCatalog, ...change });

export const machineWith = (change: Partial<MachineReadiness>) =>
  MachineReadiness.make({ ...baseMachine, ...change });
export const undeclaredWorkspace = {
  id: WorkspaceId.make("cogwork"),
  binds: ["github"],
  worktreeSetupDeclared: false,
};
export const machineWithUndeclaredSetup = machineWith({ workspaces: [undeclaredWorkspace] });

export const replaceOperation = (change: Partial<(typeof baseDocument.operations)[number]>) =>
  documentWith({ operations: [{ ...operation, ...change }] });

export const readinessCodesOf = (document = baseDocument, catalog = baseCatalog, machine = baseMachine) =>
  adviseReadiness(document, catalog, machine).map(({ code }) => code);

export const codesOf = (document = baseDocument, catalog = baseCatalog) =>
  validateWorkflow(document, catalog).map(({ code }) => code);

export const refusedCodesOf = <A>(result: Decoded<A>) =>
  Decoded.$match(result, {
    Ok: () => [],
    Refused: ({ diagnostics }) => diagnostics.map(({ code }) => code),
  });
