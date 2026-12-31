import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

import { HarnessName, WorkspaceId } from "./base-schemas";
import {
  NeedIdentity,
  WorkflowCatalogKey,
  type WorkflowDocument,
  WorkflowDocument as WorkflowDocumentSchema,
  WorkflowNodeId,
  WorkflowWorkspaceSelection,
} from "./workflow";
import { WorkflowAvailability, WorkflowCatalog } from "./workflow-catalog";
import type { WorkflowDiagnosticCode } from "./workflow-diagnostic";
import { applyWorkflowEdits, WorkflowEdit } from "./workflow-edit";
import {
  baseCatalog,
  baseDocument,
  baseMachine,
  catalogWith,
  codesOf,
  documentWith,
  machineWith,
  machineWithUndeclaredSetup,
  operation,
  readinessCodesOf,
  refusedCodesOf,
  replaceOperation,
  transition,
} from "./workflow-fixtures";
import { adviseReadiness, availabilityOf } from "./workflow-readiness";
import { decodeWorkflowDocument, validateDecodedWorkflow, validateWorkflow } from "./workflow-validation";

const nextId = WorkflowNodeId.make("next");
const otherId = WorkflowNodeId.make("other");

const filterEntry = (system: string, itemKind: string) => ({
  key: WorkflowCatalogKey.make(`${system}.${itemKind}-not-blocked`),
  name: "Not blocked",
  kind: "filter" as const,
  system,
  connection: system,
  requires: [],
  parameters: [],
  itemKind,
  actsOn: [],
  requiresWorkspace: true,
  workspaceSource: null,
  permissionProfile: "read-only" as const,
  agentInputs: [],
  emits: [],
});

const filterCatalog = WorkflowCatalog.make({
  ...baseCatalog,
  entries: [
    ...baseCatalog.entries,
    filterEntry("github", "issue"),
    filterEntry("linear", "issue"),
    filterEntry("github", "pull-request"),
  ],
});

const filteredDocument = (entry: string) =>
  documentWith({
    triggers: [{ ...baseDocument.triggers[0], filters: [{ entry: WorkflowCatalogKey.make(entry) }] }],
  });

interface DiagnosticCase {
  readonly code: WorkflowDiagnosticCode;
  readonly produce: () => ReadonlyArray<WorkflowDiagnosticCode>;
}

const diagnosticCases: ReadonlyArray<DiagnosticCase> = [
  {
    code: "schema",
    produce: () =>
      validateDecodedWorkflow(decodeWorkflowDocument({ ...baseDocument, extra: true }), baseCatalog).map(
        ({ code }) => code,
      ),
  },
  {
    code: "unknown-target",
    produce: () => {
      const result = applyWorkflowEdits(baseDocument, [
        WorkflowEdit.cases.RemoveOperation.make({ operation: WorkflowNodeId.make("missing") }),
      ]);
      return refusedCodesOf(result);
    },
  },
  {
    code: "duplicate-id",
    produce: () => codesOf(documentWith({ operations: [operation, operation] })),
  },
  {
    code: "duplicate-transition",
    produce: () => codesOf(replaceOperation({ transitions: [transition, transition] })),
  },
  {
    code: "unknown-reference",
    produce: () =>
      codesOf(
        replaceOperation({
          transitions: [{ ...transition, when: [{ question: operation.id, choice: operation.id }] }],
        }),
      ),
  },
  {
    code: "self-hand-off",
    produce: () => codesOf(replaceOperation({ transitions: [{ ...transition, handOff: operation.id }] })),
  },
  {
    code: "unknown-catalog-entry",
    produce: () =>
      codesOf(
        documentWith({
          triggers: [{ ...baseDocument.triggers[0], entry: baseCatalog.entries[1]?.key }],
        }),
      ),
  },
  {
    code: "unknown-option",
    produce: () =>
      codesOf(
        documentWith({
          triggers: [
            {
              ...baseDocument.triggers[0],
              parameters: [
                { id: "label", value: "missing" },
                { id: "label", value: "ready" },
              ],
            },
          ],
        }),
      ),
  },
  {
    code: "unknown-model",
    produce: () =>
      codesOf(
        replaceOperation({ model: { harness: HarnessName.make("missing"), model: null, options: [] } }),
      ),
  },
  { code: "no-trigger", produce: () => codesOf(documentWith({ triggers: [] })) },
  {
    code: "uncovered-outcome",
    produce: () =>
      codesOf(
        replaceOperation({
          questions: [{ ...operation.questions[0], choices: [] }],
        }),
      ),
  },
  {
    code: "conflicting-hand-offs",
    produce: () => {
      const next = WorkflowDocumentSchema.make({
        ...baseDocument,
        operations: [operation, { ...operation, id: nextId }, { ...operation, id: otherId }],
      });
      const first = next.operations[0];
      if (!first) return [];
      return codesOf(
        WorkflowDocumentSchema.make({
          ...next,
          operations: [
            {
              ...first,
              transitions: [
                { ...transition, handOff: nextId },
                {
                  ...transition,
                  when: [{ question: WorkflowNodeId.make("decision"), choice: WorkflowNodeId.make("yes") }],
                  handOff: otherId,
                },
              ],
            },
            ...next.operations.slice(1),
          ],
        }),
      );
    },
  },
  {
    code: "empty-instruction",
    produce: () => codesOf(replaceOperation({ instruction: "", instructionPackage: null })),
  },
  {
    code: "missing-option",
    produce: () => codesOf(documentWith({ triggers: [{ ...baseDocument.triggers[0], parameters: [] }] })),
  },
  {
    code: "profile-too-narrow",
    produce: () => codesOf(replaceOperation({ permissionProfile: "read-only" })),
  },
  {
    code: "no-workspace",
    produce: () =>
      codesOf(documentWith({ workspaces: WorkflowWorkspaceSelection.cases.Listed.make({ workspaces: [] }) })),
  },
  {
    code: "item-kind-mismatch",
    produce: () =>
      codesOf(
        baseDocument,
        catalogWith({
          entries: baseCatalog.entries.map((entry) =>
            entry.kind === "action" ? { ...entry, actsOn: ["pull-request"] } : entry,
          ),
        }),
      ),
  },
  {
    code: "connection-not-ready",
    produce: () => readinessCodesOf(baseDocument, baseCatalog, machineWith({ connections: [] })),
  },
  {
    code: "need-not-ready",
    produce: () => readinessCodesOf(replaceOperation({ requires: [NeedIdentity.make("missing")] })),
  },
  {
    code: "harness-unavailable",
    produce: () =>
      readinessCodesOf(
        baseDocument,
        baseCatalog,
        machineWith({ harnesses: [{ name: HarnessName.make("codex"), available: false }] }),
      ),
  },
  {
    code: "no-harness",
    produce: () =>
      readinessCodesOf(
        replaceOperation({ model: { harness: null, model: null, options: [] } }),
        baseCatalog,
        machineWith({ defaultHarness: null }),
      ),
  },
  {
    code: "workspace-not-registered",
    produce: () =>
      readinessCodesOf(
        documentWith({
          workspaces: WorkflowWorkspaceSelection.cases.Listed.make({
            workspaces: [WorkspaceId.make("missing")],
          }),
        }),
      ),
  },
  {
    code: "worktree-setup-undeclared",
    produce: () => readinessCodesOf(baseDocument, baseCatalog, machineWithUndeclaredSetup),
  },
  {
    code: "system-unbound",
    produce: () => readinessCodesOf(baseDocument, baseCatalog, machineWith({ workspaces: [] })),
  },
  {
    code: "unreachable-operation",
    produce: () =>
      codesOf(
        documentWith({
          operations: [operation, { ...operation, id: otherId }],
        }),
      ),
  },
  {
    code: "option-not-listed",
    produce: () => {
      const entries = WorkflowCatalog.make({
        ...baseCatalog,
        entries: baseCatalog.entries.map((entry) =>
          entry.kind === "trigger"
            ? {
                ...entry,
                parameters: [{ id: "label", required: true, source: "live", values: ["ready"] }],
              }
            : entry,
        ),
      }).entries;
      return readinessCodesOf(
        documentWith({
          triggers: [
            {
              ...baseDocument.triggers[0],
              parameters: [
                { id: "label", value: "missing" },
                { id: "label", value: "ready" },
              ],
            },
          ],
        }),
        catalogWith({ entries }),
      );
    },
  },
  {
    code: "filter-not-applicable",
    produce: () => codesOf(filteredDocument("linear.issue-not-blocked"), filterCatalog),
  },
  {
    code: "hand-off-and-trigger",
    produce: () => {
      const next = WorkflowDocumentSchema.make({
        ...baseDocument,
        operations: [operation, { ...operation, id: nextId }],
      });
      const entries = baseCatalog.entries.map((entry) =>
        entry.kind === "action" ? { ...entry, emits: [baseDocument.triggers[0]?.entry] } : entry,
      );
      return codesOf(
        WorkflowDocumentSchema.make({
          ...next,
          triggers: [
            { ...baseDocument.triggers[0], start: nextId },
            { ...baseDocument.triggers[0], id: WorkflowNodeId.make("same-entry"), start: operation.id },
          ],
          operations: [
            { ...operation, transitions: [{ ...transition, handOff: nextId }] },
            ...next.operations.slice(1),
          ],
        }),
        catalogWith({ entries }),
      );
    },
  },
  {
    code: "anchored-deny-rule",
    produce: () => codesOf(replaceOperation({ commands: { allow: [], deny: ["gh pr merge*"] } })),
  },
];

describe("Workflow Operation decoding", () => {
  it.effect.each([
    ["no commands", Struct.omit(operation, ["commands"]), /\["commands"\]/],
    ["no connections", Struct.omit(operation, ["connections"]), /\["connections"\]/],
    ["an unknown connection system", { ...operation, connections: ["linear"] }, /\["connections"\]\[0\]/],
  ] as const)("rejects an Operation with %s", ([, candidate, failurePath]) =>
    Effect.gen(function* () {
      const error = yield* Schema.decodeUnknownEffect(WorkflowDocumentSchema)({
        ...baseDocument,
        operations: [candidate],
      }).pipe(Effect.flip);
      assert.match(error.message, failurePath);
    }),
  );
});

describe("Workflow validator", () => {
  it("bounds the answer combinations expanded by validation", () => {
    const questions = Array.from({ length: 13 }, (_, index) => ({
      id: `question-${index}`,
      text: `Question ${index}`,
      choices: [
        { id: "yes", name: "Yes" },
        { id: "no", name: "No" },
      ],
    }));
    const document = {
      ...baseDocument,
      operations: [{ ...operation, questions }],
    };

    assert.isFalse(Schema.is(WorkflowDocumentSchema)(document));
  });

  it("does not produce a section 5 code for the complete worked document", () => {
    assert.deepStrictEqual(validateWorkflow(baseDocument, baseCatalog), []);
    assert.deepStrictEqual(adviseReadiness(baseDocument, baseCatalog, baseMachine), []);
  });

  it("accepts a listed instruction package without an inline instruction", () => {
    const diagnostics = validateWorkflow(
      replaceOperation({ instructionPackage: "triage-agent", instruction: "" }),
      baseCatalog,
    );

    assert.notInclude(
      diagnostics.map(({ code }) => code),
      "empty-instruction",
    );
  });

  it("reports an unknown instruction package as an unknown catalog entry", () => {
    const diagnostics = validateWorkflow(
      replaceOperation({ instructionPackage: "missing-agent" }),
      baseCatalog,
    );

    assert.deepStrictEqual(
      diagnostics.map(({ code }) => code),
      ["unknown-catalog-entry"],
    );
  });

  it("keeps machine advisories out of document validation", () => {
    const machine = machineWith({ connections: [], workspaces: [], harnesses: [], readyNeeds: [] });

    assert.deepStrictEqual(validateWorkflow(baseDocument, baseCatalog), []);
    assert.isAbove(adviseReadiness(baseDocument, baseCatalog, machine).length, 0);
  });

  it("does not advise on a live value when the catalog lists no values for its parameter", () => {
    const entries = WorkflowCatalog.make({
      ...baseCatalog,
      entries: baseCatalog.entries.map((entry) =>
        entry.kind === "trigger"
          ? { ...entry, parameters: [{ id: "label", required: true, source: "live", values: [] }] }
          : entry,
      ),
    }).entries;
    const document = documentWith({
      triggers: [{ ...baseDocument.triggers[0], parameters: [{ id: "label", value: "needs-triage" }] }],
    });

    assert.notInclude(readinessCodesOf(document, catalogWith({ entries })), "option-not-listed");
  });

  it("reports how many selected Workspaces bind a Trigger app", () => {
    const second = WorkspaceId.make("second");
    const document = documentWith({
      workspaces: WorkflowWorkspaceSelection.cases.Listed.make({
        workspaces: [WorkspaceId.make("cogwork"), second],
      }),
    });
    const readiness = adviseReadiness(
      document,
      baseCatalog,
      machineWith({
        workspaces: [...baseMachine.workspaces, { id: second, binds: [], worktreeSetupDeclared: true }],
      }),
    );

    assert.include(
      readiness.map(({ message }) => message),
      "github.issue-opened observes in 1 of 2 Workspaces",
    );
  });

  it("reports catalog entry availability from machine state", () => {
    const entry = baseCatalog.entries[0];
    if (!entry) throw new Error("missing test Catalog entry");
    const unavailable = machineWith({
      connections: [{ system: "github", ready: false, reason: "Token expired" }],
    });

    const externalReason = "upstream refused\n";
    const unavailableExternally = availabilityOf(entry, {
      ...baseMachine,
      connections: [{ system: "github", ready: false, reason: externalReason }],
    });

    assert.deepStrictEqual(availabilityOf(entry, baseMachine), WorkflowAvailability.cases.Available.make({}));
    assert.deepStrictEqual(
      availabilityOf(entry, machineWith({ connections: [] })),
      WorkflowAvailability.cases.ConnectionNeeded.make({}),
    );
    assert.deepStrictEqual(
      availabilityOf(entry, unavailable),
      WorkflowAvailability.cases.Unavailable.make({ reason: "Token expired" }),
    );
    assert.strictEqual(
      Predicate.isTagged(unavailableExternally, "Unavailable") ? unavailableExternally.reason : null,
      externalReason,
    );
  });

  it("requires node ids to be unique across the document", () => {
    const documents = [
      documentWith({ triggers: [{ ...baseDocument.triggers[0], id: operation.id }] }),
      documentWith({ operations: [operation, { ...operation, id: WorkflowNodeId.make("next") }] }),
    ];

    documents.forEach((document) => {
      assert.include(codesOf(document), "duplicate-id");
    });
  });

  it.each<{ case: string; entry: string; codes: ReadonlyArray<WorkflowDiagnosticCode> }>([
    { case: "the Trigger's app and item kind", entry: "github.issue-not-blocked", codes: [] },
    { case: "another app", entry: "linear.issue-not-blocked", codes: ["filter-not-applicable"] },
    { case: "another item kind", entry: "github.pull-request-not-blocked", codes: ["filter-not-applicable"] },
    { case: "no catalog entry", entry: "github.issue-missing", codes: ["unknown-catalog-entry"] },
    { case: "a Trigger entry", entry: "github.issue-opened", codes: ["unknown-catalog-entry"] },
  ])("checks a Trigger filter from $case", ({ entry, codes }) => {
    assert.deepStrictEqual(codesOf(filteredDocument(entry), filterCatalog), codes);
  });

  const [issueTrigger, issueAction] = baseCatalog.entries;
  const appAction = (key: string, actsOn: ReadonlyArray<string>) => ({
    ...issueAction,
    key: WorkflowCatalogKey.make(key),
    system: key.split(".", 1)[0],
    actsOn,
  });
  const appCatalog = WorkflowCatalog.make({
    ...baseCatalog,
    entries: [
      ...baseCatalog.entries,
      {
        ...issueTrigger,
        key: WorkflowCatalogKey.make("linear.issue-opened"),
        system: "linear",
        connection: "linear/main",
      },
      { ...issueTrigger, key: WorkflowCatalogKey.make("clock.issue-opened"), system: null, connection: null },
      appAction("github.add-label", ["github.issue"]),
      appAction("github.open-pull-request", ["issue"]),
    ],
  });
  const itemKindMessages = (document: WorkflowDocument) =>
    validateWorkflow(document, appCatalog)
      .filter(({ code }) => code === "item-kind-mismatch")
      .map(({ message }) => message);
  const startedBy = (trigger: string, action: string) =>
    documentWith({
      triggers: [{ ...baseDocument.triggers[0], entry: WorkflowCatalogKey.make(trigger) }],
      operations: [
        {
          ...operation,
          transitions: [
            { ...transition, actions: [{ entry: WorkflowCatalogKey.make(action), parameters: [] }] },
          ],
        },
      ],
    });

  it.each([
    {
      case: "a github action reached by a linear issue",
      trigger: "linear.issue-opened",
      action: "github.add-label",
      messages: [
        "Action github.add-label in Operation triage acts only on github.issue, but linear.issue reaches it",
      ],
    },
    {
      case: "a github action reached by a github issue",
      trigger: "github.issue-opened",
      action: "github.add-label",
      messages: [],
    },
    {
      case: "an action of any app's issue reached by a linear issue",
      trigger: "linear.issue-opened",
      action: "github.open-pull-request",
      messages: [],
    },
    {
      case: "a github action reached by an issue of no named app",
      trigger: "clock.issue-opened",
      action: "github.add-label",
      messages: [],
    },
  ])("matches the item app for $case", ({ trigger, action, messages }) => {
    assert.deepStrictEqual(itemKindMessages(startedBy(trigger, action)), messages);
  });

  it("carries the item app through a hand-off", () => {
    const review = WorkflowNodeId.make("review");
    const document = documentWith({
      triggers: [{ ...baseDocument.triggers[0], entry: WorkflowCatalogKey.make("linear.issue-opened") }],
      operations: [
        { ...operation, transitions: [{ ...transition, handOff: review }] },
        {
          ...operation,
          id: review,
          transitions: [
            {
              ...transition,
              actions: [{ entry: WorkflowCatalogKey.make("github.add-label"), parameters: [] }],
            },
          ],
        },
      ],
    });

    assert.deepStrictEqual(itemKindMessages(document), [
      "Action github.add-label in Operation review acts only on github.issue, but linear.issue reaches it",
    ]);
  });

  it("rejects an Operation deny rule that does not start and end with *", () => {
    const denyDiagnostics = (deny: ReadonlyArray<string>) =>
      validateWorkflow(replaceOperation({ commands: { allow: ["gh pr view*"], deny } }), baseCatalog);

    assert.deepStrictEqual(denyDiagnostics(["*gh pr merge*"]), []);
    assert.deepStrictEqual(denyDiagnostics(["gh pr merge*", "*gh pr merge"]), [
      {
        code: "anchored-deny-rule",
        class: "malformed",
        location: { trigger: null, operation: operation.id, question: null, choice: null, field: "commands" },
        message: `Operation ${operation.id} has deny rule gh pr merge*, which must start and end with * to match anywhere in a command`,
      },
      {
        code: "anchored-deny-rule",
        class: "malformed",
        location: { trigger: null, operation: operation.id, question: null, choice: null, field: "commands" },
        message: `Operation ${operation.id} has deny rule *gh pr merge, which must start and end with * to match anywhere in a command`,
      },
    ]);
  });

  it("produces every section 5 code", () => {
    diagnosticCases.forEach((testCase) => {
      assert.include(testCase.produce(), testCase.code);
    });
  });
});
