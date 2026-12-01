import { WorkflowDocument, WorkflowWorkspaceSelection } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import importedWorkflow from "../../../../fixtures/imported-workflow-causing-highlights.json";
import { importReviewMarks } from "./workflow-import-review";

const decodeDocument = Schema.decodeUnknownEffect(WorkflowDocument);

const quiet = {
  name: "Shared conventions",
  workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
  triggers: [
    {
      id: "finding",
      entry: "github.new-finding-from-bot",
      parameters: [
        { id: "bot", value: "" },
        { id: "label", value: "bug" },
        { id: "author", value: "me" },
      ],
      start: "reply",
    },
  ],
  operations: [
    {
      id: "reply",
      name: "Reply",
      instructionPackage: null,
      instruction: "Draft a reply.",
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
          actions: [{ entry: "github.request-review", parameters: [{ id: "reviewer", value: "  " }] }],
          handOff: null,
        },
      ],
      hints: [],
    },
  ],
};

describe("importReviewMarks", () => {
  it.effect("marks workspaces, harnesses, tools, and personal parameters that arrived with a file", () =>
    Effect.gen(function* () {
      const document = yield* decodeDocument(importedWorkflow);
      assert.deepStrictEqual(importReviewMarks(document), [
        "workspaces",
        "trigger:bot-finding:bot",
        "trigger:mentioned:channel",
        "model:follow-up",
        "requires:follow-up",
        "action:follow-up:0:0:reviewer",
      ]);
    }),
  );

  it.effect("leaves every workspace, blank models, and shared fields unmarked", () =>
    Effect.gen(function* () {
      const document = yield* decodeDocument(quiet);
      assert.deepStrictEqual(importReviewMarks(document), []);
    }),
  );
});
