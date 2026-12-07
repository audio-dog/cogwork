import type { WorkspaceId } from "./base-schemas";
import {
  type WorkflowDocument,
  type WorkflowOperation,
  type WorkflowParameterValue,
  WorkflowWorkspaceSelection,
  writableOperation,
} from "./workflow";
import {
  type MachineReadiness,
  WorkflowAvailability,
  type WorkflowCatalog,
  type WorkflowCatalogEntry,
} from "./workflow-catalog";
import { diagnostic, location } from "./workflow-diagnostic";
import { entryUsages } from "./workflow-validation-catalog";

type EntryUsage = ReturnType<typeof entryUsages>[number];

const unlistedLiveValueDiagnostics =
  (entry: WorkflowCatalogEntry, usage: EntryUsage) =>
  ({ id, value }: WorkflowParameterValue) => {
    const parameter = entry.parameters.find((candidate) => candidate.id === id);
    // A source lists most live values only on request, so an empty catalog list says nothing.
    const missingLiveValue =
      parameter?.source === "live" && parameter.values.length > 0 && !parameter.values.includes(value);
    return missingLiveValue
      ? [
          diagnostic(
            "option-not-listed",
            "advisory",
            `Parameter ${id} does not list ${value}`,
            usage.location,
          ),
        ]
      : [];
  };

const usageOptionDiagnostics =
  (entries: ReadonlyMap<string, WorkflowCatalogEntry>) => (usage: EntryUsage) => {
    const entry = entries.get(usage.entry);
    if (!entry) return [];
    return usage.parameters.flatMap(unlistedLiveValueDiagnostics(entry, usage));
  };

const optionReadinessDiagnostics = (document: WorkflowDocument, catalog: WorkflowCatalog) => {
  const entries = new Map(catalog.entries.map((entry) => [entry.key, entry]));
  return entryUsages(document).flatMap(usageOptionDiagnostics(entries));
};

const workspaceReadinessDiagnostics = (document: WorkflowDocument, machine: MachineReadiness) => {
  const selected = WorkflowWorkspaceSelection.match(document.workspaces, {
    Every: () => [],
    Listed: ({ workspaces }) => workspaces,
  });
  const workspaceIds = machine.workspaces.map(({ id }) => id);
  const registered = selected.flatMap((workspace) =>
    workspaceIds.includes(workspace)
      ? []
      : [
          diagnostic(
            "workspace-not-registered",
            "advisory",
            `Workspace ${workspace} is not registered`,
            location("workspaces"),
          ),
        ],
  );
  return registered;
};

const usageBindingDiagnostics =
  (catalog: WorkflowCatalog, machine: MachineReadiness, selection: ReadonlyArray<WorkspaceId>) =>
  (usage: EntryUsage) => {
    const system = catalog.entries.find(({ key }) => key === usage.entry)?.system;
    if (system === null || system === undefined) return [];
    const bound = machine.workspaces.filter(({ binds }) => binds.includes(system)).map(({ id }) => id);
    const observed = selection.filter((workspace) => bound.includes(workspace)).length;
    const messages = [
      { when: observed === 0, value: `No selected Workspace binds ${system}` },
      {
        when: observed > 0 && observed < selection.length,
        value: `${usage.entry} observes in ${observed} of ${selection.length} Workspaces`,
      },
    ];
    const message = messages.find(({ when }) => when)?.value;
    return message === undefined ? [] : [diagnostic("system-unbound", "advisory", message, usage.location)];
  };

const bindingReadinessDiagnostics = (
  document: WorkflowDocument,
  catalog: WorkflowCatalog,
  machine: MachineReadiness,
) => {
  const selection = WorkflowWorkspaceSelection.match(document.workspaces, {
    Every: () => machine.workspaces.map(({ id }) => id),
    Listed: ({ workspaces }) => workspaces,
  });
  return entryUsages(document).flatMap(usageBindingDiagnostics(catalog, machine, selection));
};

const worktreeSetupReadinessDiagnostics = (document: WorkflowDocument, machine: MachineReadiness) => {
  const selected = WorkflowWorkspaceSelection.match(document.workspaces, {
    Every: () => machine.workspaces,
    Listed: ({ workspaces }) => machine.workspaces.filter(({ id }) => workspaces.includes(id)),
  });
  const undeclared = selected.filter(({ worktreeSetupDeclared }) => !worktreeSetupDeclared);
  return document.operations
    .filter(writableOperation)
    .flatMap((operation) =>
      undeclared.map(({ id }) =>
        diagnostic(
          "worktree-setup-undeclared",
          "advisory",
          `Workspace ${id} does not declare its Worktree setup. A writable Run on it waits until a person declares it`,
          location("permissionProfile", { operation: operation.id }),
        ),
      ),
    );
};

interface AvailabilityInput {
  readonly entry: WorkflowCatalogEntry;
  readonly connection: MachineReadiness["connections"][number] | undefined;
}

const available = WorkflowAvailability.cases.Available.make({});
const connectionNeeded = WorkflowAvailability.cases.ConnectionNeeded.make({});

const availabilityRules = [
  {
    matches: ({ entry }: AvailabilityInput) => entry.connection === null && entry.system === null,
    availability: available,
  },
  {
    matches: ({ connection }: AvailabilityInput) => connection === undefined,
    availability: connectionNeeded,
  },
  { matches: ({ connection }: AvailabilityInput) => connection?.ready === true, availability: available },
  {
    matches: ({ connection }: AvailabilityInput) => connection?.reason === null,
    availability: connectionNeeded,
  },
] satisfies ReadonlyArray<{
  readonly matches: (input: AvailabilityInput) => boolean;
  readonly availability: WorkflowAvailability;
}>;

export const availabilityOf = (
  entry: WorkflowCatalogEntry,
  machine: MachineReadiness,
): WorkflowAvailability => {
  const input = {
    entry,
    connection: machine.connections.find(({ system }) => system === entry.system),
  };
  return (
    availabilityRules.find(({ matches }) => matches(input))?.availability ??
    // The reason can be external error text that is not trimmed; a failed check would turn it into a defect.
    WorkflowAvailability.cases.Unavailable.make(
      { reason: input.connection?.reason ?? "Connection unavailable" },
      { disableChecks: true },
    )
  );
};

const usageConnectionDiagnostics =
  (entries: ReadonlyMap<string, WorkflowCatalogEntry>, machine: MachineReadiness) => (usage: EntryUsage) => {
    const entry = entries.get(usage.entry);
    if (!entry) return [];
    return WorkflowAvailability.match(availabilityOf(entry, machine), {
      Available: () => [],
      ConnectionNeeded: () => [
        diagnostic(
          "connection-not-ready",
          "advisory",
          `Connection for ${entry.system ?? entry.connection ?? entry.key} is needed`,
          usage.location,
        ),
      ],
      Unavailable: ({ reason }) => [diagnostic("connection-not-ready", "advisory", reason, usage.location)],
    });
  };

const connectionReadinessDiagnostics = (
  document: WorkflowDocument,
  catalog: WorkflowCatalog,
  machine: MachineReadiness,
) => {
  const entries = new Map(catalog.entries.map((entry) => [entry.key, entry]));
  return entryUsages(document).flatMap(usageConnectionDiagnostics(entries, machine));
};

const needReadinessDiagnostics = (document: WorkflowDocument, machine: MachineReadiness) =>
  document.operations.flatMap((operation) =>
    operation.requires.flatMap((need) =>
      machine.readyNeeds.includes(need)
        ? []
        : [
            diagnostic(
              "need-not-ready",
              "advisory",
              `Need ${need} is not ready`,
              location("requires", { operation: operation.id }),
            ),
          ],
    ),
  );

const operationHarnessDiagnostics = (machine: MachineReadiness) => (operation: WorkflowOperation) => {
  const harness = operation.model.harness ?? machine.defaultHarness;
  if (harness === null) {
    return [
      diagnostic(
        "no-harness",
        "advisory",
        `Operation ${operation.id} has no Harness`,
        location("model", { operation: operation.id }),
      ),
    ];
  }
  const available = machine.harnesses.find(({ name }) => name === harness)?.available ?? false;
  return available
    ? []
    : [
        diagnostic(
          "harness-unavailable",
          "advisory",
          `Harness ${harness} is unavailable`,
          location("model", { operation: operation.id }),
        ),
      ];
};

const harnessReadinessDiagnostics = (document: WorkflowDocument, machine: MachineReadiness) =>
  document.operations.flatMap(operationHarnessDiagnostics(machine));

export const adviseReadiness = (
  document: WorkflowDocument,
  catalog: WorkflowCatalog,
  machine: MachineReadiness,
) => [
  ...connectionReadinessDiagnostics(document, catalog, machine),
  ...needReadinessDiagnostics(document, machine),
  ...harnessReadinessDiagnostics(document, machine),
  ...workspaceReadinessDiagnostics(document, machine),
  ...worktreeSetupReadinessDiagnostics(document, machine),
  ...bindingReadinessDiagnostics(document, catalog, machine),
  ...optionReadinessDiagnostics(document, catalog),
];
