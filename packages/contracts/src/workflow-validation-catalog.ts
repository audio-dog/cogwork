import type { WorkflowDocument, WorkflowOperation } from "./workflow";
import type {
  WorkflowCatalog,
  WorkflowCatalogEntry,
  WorkflowCatalogHarness,
  WorkflowCatalogParameter,
} from "./workflow-catalog";
import { diagnostic, location } from "./workflow-diagnostic";

export const entryUsages = (document: WorkflowDocument) => [
  ...document.triggers.map((trigger) => ({
    entry: trigger.entry,
    parameters: trigger.parameters,
    expectedKind: "trigger" as const,
    location: location("entry", { trigger: trigger.id }),
  })),
  ...document.triggers.flatMap((trigger) =>
    trigger.filters.map(({ entry }) => ({
      entry,
      parameters: [],
      expectedKind: "filter" as const,
      location: location("filters", { trigger: trigger.id }),
    })),
  ),
  ...document.operations.flatMap((operation) =>
    operation.transitions.flatMap((transition) =>
      transition.actions.map((action) => ({
        entry: action.entry,
        parameters: action.parameters,
        expectedKind: "action" as const,
        location: location("entry", { operation: operation.id }),
      })),
    ),
  ),
];

type EntryUsage = ReturnType<typeof entryUsages>[number];

const parameterOptionDiagnostics = (usage: EntryUsage) => (parameter: WorkflowCatalogParameter) => {
  const values = usage.parameters.filter(({ id }) => id === parameter.id).map(({ value }) => value);
  const result = [
    {
      matches: parameter.required && values.length === 0,
      make: () => [
        diagnostic("missing-option", "incomplete", `Missing parameter ${parameter.id}`, usage.location),
      ],
    },
    {
      matches: parameter.source === "fixed",
      make: () =>
        values
          .filter((value) => !parameter.values.includes(value))
          .map((value) =>
            diagnostic(
              "unknown-option",
              "malformed",
              `Parameter ${parameter.id} does not list ${value}`,
              usage.location,
            ),
          ),
    },
  ].find(({ matches }) => matches);
  return result?.make() ?? [];
};

const usageCatalogDiagnostics =
  (entries: ReadonlyMap<string, WorkflowCatalogEntry>) => (usage: EntryUsage) => {
    const entry = entries.get(usage.entry);
    if (!entry || entry.kind !== usage.expectedKind) {
      return [
        diagnostic(
          "unknown-catalog-entry",
          "malformed",
          `Unknown ${usage.expectedKind} catalog entry ${usage.entry}`,
          usage.location,
        ),
      ];
    }
    const unknownParameters = usage.parameters
      .filter(({ id }) => !entry.parameters.some((parameter) => parameter.id === id))
      .map(({ id }) => diagnostic("unknown-option", "malformed", `Unknown parameter ${id}`, usage.location));
    const parameterDiagnostics = entry.parameters.flatMap(parameterOptionDiagnostics(usage));
    return [...unknownParameters, ...parameterDiagnostics];
  };

export const catalogDiagnostics = (document: WorkflowDocument, catalog: WorkflowCatalog) => {
  const entries = new Map(catalog.entries.map((entry) => [entry.key, entry]));
  const usageDiagnostics = entryUsages(document).flatMap(usageCatalogDiagnostics(entries));
  const instructionDiagnostics = document.operations.flatMap((operation) =>
    operation.instructionPackage !== null &&
    !catalog.instructionPackages.includes(operation.instructionPackage)
      ? [
          diagnostic(
            "unknown-catalog-entry",
            "malformed",
            `Unknown instruction package ${operation.instructionPackage}`,
            location("instructionPackage", { operation: operation.id }),
          ),
        ]
      : [],
  );
  return [...usageDiagnostics, ...instructionDiagnostics];
};

const unlistedModelOption =
  (model: WorkflowCatalogHarness["models"][number] | undefined) =>
  (option: WorkflowOperation["model"]["options"][number]) =>
    !model?.options.find((candidate) => candidate.id === option.id)?.values.includes(option.value);

const operationModelDiagnostics = (catalog: WorkflowCatalog) => (operation: WorkflowOperation) => {
  const harnessName = operation.model.harness;
  const harness = catalog.harnesses.find((candidate) => candidate.name === harnessName);
  const model = harness?.models.find((candidate) => candidate.id === operation.model.model);
  const invalidHarness = harnessName !== null && !harness;
  const invalidModel = operation.model.model !== null && (!harness || !model);
  const invalidOptions = operation.model.options.some(unlistedModelOption(model));
  const invalidImplicitSelection =
    harnessName === null && (operation.model.model !== null || operation.model.options.length > 0);
  const invalidSelection = invalidImplicitSelection || invalidHarness || invalidModel || invalidOptions;
  return invalidSelection
    ? [
        diagnostic(
          "unknown-model",
          "malformed",
          `Unknown model selection for Operation ${operation.id}`,
          location("model", { operation: operation.id }),
        ),
      ]
    : [];
};

export const modelDiagnostics = (document: WorkflowDocument, catalog: WorkflowCatalog) =>
  document.operations.flatMap(operationModelDiagnostics(catalog));
