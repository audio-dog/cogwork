import { WorkflowDocument, WorkflowWorkspaceSelection } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { exportWorkflow, importWorkflow } from "./workflow-transfer";

const parseJsonObject = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)),
);
const stringifyJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

const decodedWorkflowDocument = Schema.decodeEffect(WorkflowDocument)({
  name: "Ship the review",
  workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
  triggers: [
    {
      id: "started",
      entry: "test.started",
      parameters: [],
      start: "work",
    },
  ],
  operations: [
    {
      id: "work",
      name: "Work",
      instructionPackage: null,
      instruction: "Do the work.",
      permissionProfile: "read-only",
      commands: { allow: [], deny: [] },
      connections: [],
      requires: [],
      model: { harness: null, model: null, options: [] },
      forEach: null,
      questions: [],
      transitions: [],
      hints: [],
    },
  ],
});

const importedFailure = (text: string) => importWorkflow(text).pipe(Effect.flip);

describe("workflow transfer", () => {
  it.effect("round-trips a workflow document without record fields", () =>
    Effect.gen(function* () {
      const document = yield* decodedWorkflowDocument;
      const encoded = yield* exportWorkflow(document);
      const parsed = yield* parseJsonObject(encoded);

      assert.notProperty(parsed, "id");
      assert.notProperty(parsed, "enabled");
      assert.notProperty(parsed, "publishedRevision");
      assert.notProperty(parsed, "diagnostics");
      assert.deepStrictEqual(yield* importWorkflow(encoded), document);
    }),
  );

  it.effect("fails invalid JSON as a workflow import error", () =>
    Effect.gen(function* () {
      const failure = yield* importedFailure("{");

      assert.strictEqual(failure._tag, "WorkflowImportError");
      assert.strictEqual(failure.message, "This file is not valid JSON.");
    }),
  );

  it.effect("fails a payload that adds a field the document schema rejects", () =>
    Effect.gen(function* () {
      const payload = yield* decodedWorkflowDocument.pipe(
        Effect.flatMap(exportWorkflow),
        Effect.flatMap(parseJsonObject),
      );
      const failure = yield* importedFailure(yield* stringifyJson({ ...payload, extra: "nope" }));

      assert.strictEqual(failure._tag, "WorkflowImportError");
      assert.strictEqual(failure.message, "Remove extra. A workflow file does not include that field.");
    }),
  );

  it.effect("asks for a field the file left out", () =>
    Effect.gen(function* () {
      const failure = yield* importedFailure(
        yield* stringifyJson({
          workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
          triggers: [],
          operations: [],
        }),
      );

      assert.strictEqual(failure._tag, "WorkflowImportError");
      assert.strictEqual(failure.message, "Add name and try again.");
    }),
  );
});
