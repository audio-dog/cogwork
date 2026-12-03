import { assert, describe, it } from "@effect/vitest";

import { WorkflowCatalogKey, WorkflowDocument, WorkflowNodeId } from "./workflow";
import { Decoded } from "./workflow-diagnostic";
import { applyWorkflowEdits, WorkflowEdit, type WorkflowEditBatch } from "./workflow-edit";
import { baseCatalog, baseDocument, codesOf, operation, transition } from "./workflow-fixtures";
import { decodeWorkflowDocument, validateDecodedWorkflow } from "./workflow-validation";

const appliedDocument = (result: Decoded<WorkflowDocument>) =>
  Decoded.$match(result, {
    Ok: ({ value }) => value,
    Refused: ({ diagnostics }) => assert.fail(`refused: ${diagnostics.map(({ code }) => code).join(", ")}`),
  });

describe("Workflow edits", () => {
  it("applies a batch in arrival order", () => {
    const result = applyWorkflowEdits(baseDocument, [
      WorkflowEdit.cases.Rename.make({ name: "First" }),
      WorkflowEdit.cases.Rename.make({ name: "Second" }),
    ]);

    assert.strictEqual(appliedDocument(result).name, "Second");
  });

  it("refuses edits that exceed the answer-space bound", () => {
    const questions = Array.from({ length: 12 }, (_, index) => ({
      id: WorkflowNodeId.make(`question-${index}`),
      text: `Question ${index}`,
      choices: [
        { id: WorkflowNodeId.make("yes"), name: "Yes" },
        { id: WorkflowNodeId.make("no"), name: "No" },
      ],
    }));
    const targetQuestion = questions[0];
    if (!targetQuestion) throw new Error("missing target Question");
    const document = WorkflowDocument.make({
      ...baseDocument,
      operations: [{ ...operation, questions }],
    });
    const result = applyWorkflowEdits(document, [
      WorkflowEdit.cases.AddChoice.make({
        operation: operation.id,
        question: targetQuestion.id,
        choice: { id: WorkflowNodeId.make("maybe"), name: "Maybe" },
      }),
    ]);

    assert.deepStrictEqual(
      validateDecodedWorkflow(result, baseCatalog).map(({ code }) => code),
      ["schema"],
    );
    assert.lengthOf(document.operations[0]?.questions[0]?.choices ?? [], 2);
  });

  it("applies removal cascades before validating the final document", () => {
    const nextId = WorkflowNodeId.make("next");
    const withNext = WorkflowDocument.make({
      ...baseDocument,
      triggers: [{ ...baseDocument.triggers[0], start: nextId }],
      operations: [
        { ...operation, transitions: [{ ...transition, handOff: nextId }] },
        { ...operation, id: nextId },
      ],
    });
    const result = appliedDocument(
      applyWorkflowEdits(withNext, [
        WorkflowEdit.cases.RemoveOperation.make({ operation: nextId }),
        WorkflowEdit.cases.RemoveTrigger.make({ trigger: WorkflowNodeId.make("issue-opened") }),
      ]),
    );

    assert.isNull(result.operations[0]?.transitions[0]?.handOff);
    assert.notInclude(codesOf(result), "unknown-reference");
  });

  it("drops transitions that name a removed question or choice", () => {
    const document = WorkflowDocument.make({
      ...baseDocument,
      operations: [
        {
          ...operation,
          transitions: [
            {
              ...transition,
              when: [{ question: WorkflowNodeId.make("decision"), choice: WorkflowNodeId.make("yes") }],
            },
          ],
        },
      ],
    });
    const edits: ReadonlyArray<WorkflowEditBatch> = [
      [
        WorkflowEdit.cases.RemoveQuestion.make({
          operation: operation.id,
          question: WorkflowNodeId.make("decision"),
        }),
      ],
      [
        WorkflowEdit.cases.RemoveChoice.make({
          operation: operation.id,
          question: WorkflowNodeId.make("decision"),
          choice: WorkflowNodeId.make("yes"),
        }),
      ],
    ];

    edits.forEach((batch) => {
      const result = appliedDocument(applyWorkflowEdits(document, batch));
      assert.isEmpty(result.operations[0]?.transitions ?? []);
    });
  });

  it("adds a Trigger filter once, removes it, and clears filters when the entry changes", () => {
    const trigger = WorkflowNodeId.make("issue-opened");
    const filter = { entry: WorkflowCatalogKey.make("github.issue-not-blocked") };
    const added = appliedDocument(
      applyWorkflowEdits(baseDocument, [
        WorkflowEdit.cases.AddTriggerFilter.make({ trigger, filter }),
        WorkflowEdit.cases.AddTriggerFilter.make({ trigger, filter }),
      ]),
    );
    const filtersAfter = (edit: WorkflowEdit) =>
      appliedDocument(applyWorkflowEdits(added, [edit])).triggers[0]?.filters;

    assert.deepStrictEqual(baseDocument.triggers[0]?.filters, []);
    assert.deepStrictEqual(added.triggers[0]?.filters, [filter]);
    assert.deepStrictEqual(
      filtersAfter(WorkflowEdit.cases.RemoveTriggerFilter.make({ trigger, entry: filter.entry })),
      [],
    );
    assert.deepStrictEqual(
      filtersAfter(
        WorkflowEdit.cases.SetTriggerEntry.make({
          trigger,
          entry: WorkflowCatalogKey.make("github.issue-closed"),
        }),
      ),
      [],
    );
  });

  it("decodes documents as data", () => {
    assert.strictEqual(decodeWorkflowDocument(baseDocument)._tag, "Ok");
    assert.strictEqual(decodeWorkflowDocument({ ...baseDocument, extra: true })._tag, "Refused");
  });
});
