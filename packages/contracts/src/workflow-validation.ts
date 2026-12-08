import {
  type WorkflowDocument,
  type WorkflowNodeId,
  type WorkflowOperation,
  type WorkflowQuestion,
  type WorkflowTransition,
  type WorkflowTransitionAnswer,
  type WorkflowTrigger,
  WorkflowWorkspaceSelection,
} from "./workflow";
import type { WorkflowCatalog, WorkflowCatalogEntry } from "./workflow-catalog";
import {
  Decoded,
  decodeWorkflowDocumentValue,
  diagnostic,
  location,
  type WorkflowDiagnostic,
} from "./workflow-diagnostic";
import { answerCombinations, transitionKey, transitionMatches, uncovered } from "./workflow-operation-result";
import { catalogDiagnostics, modelDiagnostics } from "./workflow-validation-catalog";

const duplicateValues = <A extends string>(values: ReadonlyArray<A>) =>
  values
    .filter((value, index) => values.indexOf(value) !== index)
    .filter((value, index, duplicates) => duplicates.indexOf(value) === index);

export const duplicateIdDiagnostics = (document: WorkflowDocument) => {
  const nodes = [
    ...document.operations.map(({ id }) => ({
      id,
      location: location("operation", { operation: id }),
    })),
    ...document.triggers.map(({ id }) => ({
      id,
      location: location("trigger", { trigger: id }),
    })),
    ...document.operations.flatMap((operation) =>
      operation.questions.map(({ id }) => ({
        id,
        location: location("question", { operation: operation.id, question: id }),
      })),
    ),
  ];
  const duplicateNodes = duplicateValues(nodes.map(({ id }) => id)).map((id) =>
    diagnostic(
      "duplicate-id",
      "malformed",
      `Duplicate node id ${id}`,
      nodes.find((node) => node.id === id)?.location,
    ),
  );
  const duplicateChoices = document.operations.flatMap((operation) =>
    operation.questions.flatMap((question) =>
      duplicateValues(question.choices.map(({ id }) => id)).map((id) =>
        diagnostic(
          "duplicate-id",
          "malformed",
          `Question ${question.id} has duplicate choice id ${id}`,
          location("choice", { operation: operation.id, question: question.id, choice: id }),
        ),
      ),
    ),
  );
  return [...duplicateNodes, ...duplicateChoices];
};

const operationDuplicateTransitions = (operation: WorkflowOperation) =>
  duplicateValues(operation.transitions.map(transitionKey)).map((key) =>
    diagnostic(
      "duplicate-transition",
      "malformed",
      `Operation ${operation.id} has duplicate Transition ${key}`,
      location("transition", { operation: operation.id }),
    ),
  );

export const duplicateTransitionDiagnostics = (document: WorkflowDocument) =>
  document.operations.flatMap(operationDuplicateTransitions);

const answerReferenceDiagnostics =
  (operation: WorkflowOperation, questions: ReadonlyMap<WorkflowNodeId, WorkflowQuestion>) =>
  ({ question, choice }: WorkflowTransitionAnswer) => {
    const referencedQuestion = questions.get(question);
    if (!referencedQuestion) {
      return [
        diagnostic(
          "unknown-reference",
          "malformed",
          `Transition names missing Question ${question}`,
          location("when", { operation: operation.id, question }),
        ),
      ];
    }
    return referencedQuestion.choices.some(({ id }) => id === choice)
      ? []
      : [
          diagnostic(
            "unknown-reference",
            "malformed",
            `Transition names missing Choice ${choice}`,
            location("when", { operation: operation.id, question, choice }),
          ),
        ];
  };

const transitionReferenceDiagnostics =
  (
    operation: WorkflowOperation,
    operationIds: ReadonlySet<WorkflowNodeId>,
    questions: ReadonlyMap<WorkflowNodeId, WorkflowQuestion>,
  ) =>
  (transition: WorkflowTransition) => {
    const handOff =
      transition.handOff !== null && !operationIds.has(transition.handOff)
        ? [
            diagnostic(
              "unknown-reference",
              "malformed",
              `Operation ${operation.id} hands off to missing Operation ${transition.handOff}`,
              location("handOff", { operation: operation.id }),
            ),
          ]
        : [];
    const answers = transition.when.flatMap(answerReferenceDiagnostics(operation, questions));
    return [...handOff, ...answers];
  };

const operationReferenceDiagnostics =
  (operationIds: ReadonlySet<WorkflowNodeId>) => (operation: WorkflowOperation) => {
    const questions = new Map(operation.questions.map((question) => [question.id, question]));
    return operation.transitions.flatMap(transitionReferenceDiagnostics(operation, operationIds, questions));
  };

export const referenceDiagnostics = (document: WorkflowDocument) => {
  const operationIds = new Set(document.operations.map(({ id }) => id));
  const triggerDiagnostics = document.triggers.flatMap((trigger) =>
    operationIds.has(trigger.start)
      ? []
      : [
          diagnostic(
            "unknown-reference",
            "malformed",
            `Trigger ${trigger.id} starts missing Operation ${trigger.start}`,
            location("start", { trigger: trigger.id }),
          ),
        ],
  );
  const transitionDiagnostics = document.operations.flatMap(operationReferenceDiagnostics(operationIds));
  return [...triggerDiagnostics, ...transitionDiagnostics];
};

export const selfHandOffDiagnostics = (document: WorkflowDocument) =>
  document.operations.flatMap((operation) =>
    operation.transitions.flatMap((transition) =>
      transition.handOff === operation.id
        ? [
            diagnostic(
              "self-hand-off",
              "malformed",
              `Operation ${operation.id} hands off to itself`,
              location("handOff", { operation: operation.id }),
            ),
          ]
        : [],
    ),
  );

const noTriggerDiagnostics = (document: WorkflowDocument) =>
  document.triggers.length === 0
    ? [diagnostic("no-trigger", "incomplete", "Workflow has no Trigger", location("triggers"))]
    : [];

const uncoveredDiagnostics = (document: WorkflowDocument) =>
  document.operations.flatMap((operation) =>
    uncovered(operation).length > 0
      ? [
          diagnostic(
            "uncovered-outcome",
            "incomplete",
            `Operation ${operation.id} has uncovered answers`,
            location("transitions", { operation: operation.id }),
          ),
        ]
      : [],
  );

const conflictingHandOffsAt =
  (operation: WorkflowOperation) => (answers: ReadonlyArray<WorkflowTransitionAnswer>) => {
    const handOffs = new Set(
      operation.transitions
        .filter((transition) => transitionMatches(transition, answers))
        .flatMap((transition) => (transition.handOff === null ? [] : [transition.handOff])),
    );
    return handOffs.size > 1
      ? [
          diagnostic(
            "conflicting-hand-offs",
            "incomplete",
            `Operation ${operation.id} has conflicting hand-offs`,
            location("handOff", { operation: operation.id }),
          ),
        ]
      : [];
  };

const conflictingHandOffDiagnostics = (document: WorkflowDocument) =>
  document.operations.flatMap((operation) =>
    answerCombinations(operation).flatMap(conflictingHandOffsAt(operation)),
  );

const emptyInstructionDiagnostics = (document: WorkflowDocument) =>
  document.operations.flatMap((operation) =>
    operation.instructionPackage === null && operation.instruction.trim().length === 0
      ? [
          diagnostic(
            "empty-instruction",
            "incomplete",
            `Operation ${operation.id} has no instruction`,
            location("instruction", { operation: operation.id }),
          ),
        ]
      : [],
  );

const actionEntryOf =
  (entries: ReadonlyMap<string, WorkflowCatalogEntry>) => (action: WorkflowTransition["actions"][number]) => {
    const entry = entries.get(action.entry);
    return entry?.kind === "action" ? [entry] : [];
  };

const actionEntries = (operation: WorkflowOperation, catalog: WorkflowCatalog) => {
  const entries = new Map(catalog.entries.map((entry) => [entry.key, entry]));
  return operation.transitions.flatMap((transition) => transition.actions.flatMap(actionEntryOf(entries)));
};

const capabilityDiagnosticsOf =
  (document: WorkflowDocument, catalog: WorkflowCatalog) => (operation: WorkflowOperation) => {
    const entries = actionEntries(operation, catalog);
    const profile =
      entries.some(({ permissionProfile }) => permissionProfile === "full") &&
      operation.permissionProfile === "read-only"
        ? [
            diagnostic(
              "profile-too-narrow",
              "incomplete",
              `Operation ${operation.id} needs the full permission profile`,
              location("permissionProfile", { operation: operation.id }),
            ),
          ]
        : [];
    const noWorkspace = WorkflowWorkspaceSelection.match(document.workspaces, {
      Every: () => false,
      Listed: ({ workspaces }) => workspaces.length === 0,
    });
    const workspace =
      noWorkspace && entries.some(({ requiresWorkspace }) => requiresWorkspace)
        ? [
            diagnostic(
              "no-workspace",
              "incomplete",
              `Operation ${operation.id} needs a Workspace`,
              location("workspaces", { operation: operation.id }),
            ),
          ]
        : [];
    return [...profile, ...workspace];
  };

const operationCapabilityDiagnostics = (document: WorkflowDocument, catalog: WorkflowCatalog) =>
  document.operations.flatMap(capabilityDiagnosticsOf(document, catalog));

interface ReachedItem {
  readonly operation: WorkflowNodeId;
  readonly system: string | null;
  readonly kind: string;
}

const sameReach = (left: ReachedItem, right: ReachedItem) =>
  left.operation === right.operation && left.system === right.system && left.kind === right.kind;

const seedOf =
  (entries: ReadonlyMap<string, WorkflowCatalogEntry>) =>
  (trigger: WorkflowTrigger): ReadonlyArray<ReachedItem> => {
    const entry = entries.get(trigger.entry);
    return entry?.itemKind ? [{ operation: trigger.start, system: entry.system, kind: entry.itemKind }] : [];
  };

const reachableItems = (document: WorkflowDocument, catalog: WorkflowCatalog) => {
  const entries = new Map(catalog.entries.map((entry) => [entry.key, entry]));
  const seeds = document.triggers.flatMap(seedOf(entries));
  const next = (known: ReadonlyArray<ReachedItem>) => {
    const additions = known.flatMap((item) =>
      document.operations
        .filter(({ id }) => id === item.operation)
        .flatMap((operation) =>
          operation.transitions.flatMap(({ handOff }) =>
            handOff === null ? [] : [{ ...item, operation: handOff }],
          ),
        ),
    );
    return [...known, ...additions].filter(
      (item, index, values) => values.findIndex((other) => sameReach(item, other)) === index,
    );
  };
  return Array.from({ length: document.operations.length }, () => null).reduce(next, seeds);
};

const matchesAppLimit = (actsOnValue: string, { system, kind }: ReachedItem) => {
  const [app, limitedKind] = actsOnValue.split(".");
  const appUnknown = system === null;
  return limitedKind === kind && (appUnknown || system === app);
};

const acceptsItem = (actsOn: ReadonlyArray<string>, item: ReachedItem) =>
  actsOn.some((value) => value === "*" || value === item.kind || matchesAppLimit(value, item));

const itemName = ({ system, kind }: ReachedItem) => (system === null ? kind : `${system}.${kind}`);

const refusedItemDiagnostics =
  (operation: WorkflowOperation, operationItems: ReadonlyArray<ReachedItem>) =>
  ({ key, actsOn }: WorkflowCatalogEntry) => {
    const refused = operationItems.find((item) => !acceptsItem(actsOn, item));
    return refused
      ? [
          diagnostic(
            "item-kind-mismatch",
            "incomplete",
            `Action ${key} in Operation ${operation.id} acts only on ${actsOn.join(", ")}, but ${itemName(refused)} reaches it`,
            location("actions", { operation: operation.id }),
          ),
        ]
      : [];
  };

const operationItemKindDiagnostics =
  (catalog: WorkflowCatalog, reached: ReadonlyArray<ReachedItem>) => (operation: WorkflowOperation) => {
    const operationItems = reached.filter((item) => item.operation === operation.id);
    const actions = new Map(actionEntries(operation, catalog).map((entry) => [entry.key, entry]));
    return Array.from(actions.values()).flatMap(refusedItemDiagnostics(operation, operationItems));
  };

const itemKindDiagnostics = (document: WorkflowDocument, catalog: WorkflowCatalog) =>
  document.operations.flatMap(operationItemKindDiagnostics(catalog, reachableItems(document, catalog)));

export const filterAppliesTo = (filter: WorkflowCatalogEntry, trigger: WorkflowCatalogEntry) =>
  filter.kind === "filter" && filter.system === trigger.system && filter.itemKind === trigger.itemKind;

const inapplicableFilterDiagnostics =
  (entries: ReadonlyMap<string, WorkflowCatalogEntry>, trigger: WorkflowTrigger) =>
  ({ entry }: WorkflowTrigger["filters"][number]) => {
    const triggerEntry = entries.get(trigger.entry);
    const filterEntry = entries.get(entry);
    const notApplicable =
      triggerEntry?.kind === "trigger" &&
      filterEntry?.kind === "filter" &&
      !filterAppliesTo(filterEntry, triggerEntry);
    return notApplicable
      ? [
          diagnostic(
            "filter-not-applicable",
            "incomplete",
            `Filter ${entry} does not apply to Trigger ${trigger.id}`,
            location("filters", { trigger: trigger.id }),
          ),
        ]
      : [];
  };

const filterDiagnostics = (document: WorkflowDocument, catalog: WorkflowCatalog) => {
  const entries = new Map(catalog.entries.map((entry) => [entry.key, entry]));
  return document.triggers.flatMap((trigger) =>
    trigger.filters.flatMap(inapplicableFilterDiagnostics(entries, trigger)),
  );
};

const unreachableDiagnostics = (document: WorkflowDocument) => {
  const reached = new Set([
    ...document.triggers.map(({ start }) => start),
    ...document.operations.flatMap((operation) =>
      operation.transitions.flatMap(({ handOff }) => (handOff === null ? [] : [handOff])),
    ),
  ]);
  return document.operations.flatMap((operation) =>
    reached.has(operation.id)
      ? []
      : [
          diagnostic(
            "unreachable-operation",
            "advisory",
            `Operation ${operation.id} is unreachable`,
            location("operation", { operation: operation.id }),
          ),
        ],
  );
};

const transitionHandOffTriggerDiagnostics =
  (
    document: WorkflowDocument,
    entries: ReadonlyMap<string, WorkflowCatalogEntry>,
    operation: WorkflowOperation,
  ) =>
  (transition: WorkflowTransition) => {
    if (transition.handOff === null) return [];
    const emitsHandOffTrigger = transition.actions.some((action) =>
      (entries.get(action.entry)?.emits ?? []).some((entry) =>
        document.triggers.some((trigger) => trigger.entry === entry && trigger.start === transition.handOff),
      ),
    );
    return emitsHandOffTrigger
      ? [
          diagnostic(
            "hand-off-and-trigger",
            "advisory",
            `Operation ${operation.id} hands off and also triggers ${transition.handOff}`,
            location("transition", { operation: operation.id }),
          ),
        ]
      : [];
  };

const handOffTriggerDiagnostics = (document: WorkflowDocument, catalog: WorkflowCatalog) => {
  const entries = new Map(catalog.entries.map((entry) => [entry.key, entry]));
  return document.operations.flatMap((operation) =>
    operation.transitions.flatMap(transitionHandOffTriggerDiagnostics(document, entries, operation)),
  );
};

const matchesAnywhere = (rule: string) => rule.startsWith("*") && rule.endsWith("*");

const anchoredDenyRuleDiagnostics = (document: WorkflowDocument) =>
  document.operations.flatMap((operation) =>
    operation.commands.deny
      .filter((rule) => !matchesAnywhere(rule))
      .map((rule) =>
        diagnostic(
          "anchored-deny-rule",
          "malformed",
          `Operation ${operation.id} has deny rule ${rule}, which must start and end with * to match anywhere in a command`,
          location("commands", { operation: operation.id }),
        ),
      ),
  );

const validationRules = [
  (document: WorkflowDocument, _catalog: WorkflowCatalog) => duplicateIdDiagnostics(document),
  (document: WorkflowDocument, _catalog: WorkflowCatalog) => duplicateTransitionDiagnostics(document),
  (document: WorkflowDocument, _catalog: WorkflowCatalog) => referenceDiagnostics(document),
  (document: WorkflowDocument, _catalog: WorkflowCatalog) => selfHandOffDiagnostics(document),
  catalogDiagnostics,
  modelDiagnostics,
  (document: WorkflowDocument, _catalog: WorkflowCatalog) => noTriggerDiagnostics(document),
  (document: WorkflowDocument, _catalog: WorkflowCatalog) => uncoveredDiagnostics(document),
  (document: WorkflowDocument, _catalog: WorkflowCatalog) => conflictingHandOffDiagnostics(document),
  (document: WorkflowDocument, _catalog: WorkflowCatalog) => emptyInstructionDiagnostics(document),
  operationCapabilityDiagnostics,
  itemKindDiagnostics,
  filterDiagnostics,
  (document: WorkflowDocument, _catalog: WorkflowCatalog) => unreachableDiagnostics(document),
  handOffTriggerDiagnostics,
  (document: WorkflowDocument, _catalog: WorkflowCatalog) => anchoredDenyRuleDiagnostics(document),
] satisfies ReadonlyArray<
  (document: WorkflowDocument, catalog: WorkflowCatalog) => ReadonlyArray<WorkflowDiagnostic>
>;

export const validateWorkflow = (document: WorkflowDocument, catalog: WorkflowCatalog) =>
  validationRules.flatMap((rule) => rule(document, catalog));

export const decodeWorkflowDocument = decodeWorkflowDocumentValue;

export const validateDecodedWorkflow = (decoded: Decoded<WorkflowDocument>, catalog: WorkflowCatalog) =>
  Decoded.$match(decoded, {
    Ok: ({ value }) => validateWorkflow(value, catalog),
    Refused: ({ diagnostics }) => diagnostics,
  });
