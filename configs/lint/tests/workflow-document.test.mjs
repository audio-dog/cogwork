import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { repoRoot } from "./rule-test-harness.mjs";

const { MessageWorkflowDocument, RunWorkflowDocument } = await import(
  pathToFileURL(path.join(repoRoot, "packages/contracts/src/workflow-document.ts")).href
);

const keysOf = (node) => {
  if (!Predicate.isObjectOrArray(node)) return [];
  return [...Object.keys(node.properties ?? {}), ...Object.values(node).flatMap(keysOf)];
};

const keysWith = (words, schemas) =>
  schemas.flatMap((schema) => keysOf(Schema.toJsonSchemaDocument(schema))).filter((key) => words.test(key));

const forms = [RunWorkflowDocument, MessageWorkflowDocument];

const stepWords = /step|stage|operation|agent|instruction/i;
const routingWords = /question|answer|transition|hand-?off|fan-?out|for-?each/i;
const waitWords = /wait|unattended|headless|interactive/i;

test("[WM-01] a Workflow document has one text of instructions and no key for a step", () => {
  assert.deepEqual(
    forms.map((form) => Object.keys(form.fields)),
    [
      ["settings", "body"],
      ["settings", "body"],
    ],
  );
  assert.deepEqual(keysWith(stepWords, forms), []);
});

test("[TO-07] a Workflow document has no key for a Question, a Transition, a Hand-off or a Fan-out", () => {
  assert.deepEqual(keysWith(routingWords, forms), []);
});

test("[WM-09] a Workflow document has no key for a Run that does not wait for the person", () => {
  assert.deepEqual(keysWith(waitWords, forms), []);
});

test("a key for a step, a Transition or a wait is a fault at each depth of the document", () => {
  const trigger = Schema.Struct({ "hand-off": Schema.String });
  const settings = Schema.Struct({
    steps: Schema.Array(Schema.String),
    triggers: Schema.Array(Schema.Union([Schema.Struct({ when: Schema.String }), trigger])),
    "do-not-wait": Schema.optionalKey(Schema.Boolean),
  });
  const document = Schema.Struct({ settings, body: Schema.String });

  assert.deepEqual(keysWith(stepWords, [document]), ["steps"]);
  assert.deepEqual(keysWith(routingWords, [document]), ["hand-off"]);
  assert.deepEqual(keysWith(waitWords, [document]), ["do-not-wait"]);
});

test("[SP-14] the Permission mode of a Workflow document has four values", () => {
  const { schema } = Schema.toJsonSchemaDocument(RunWorkflowDocument);

  assert.deepEqual(schema.properties.settings.properties["permission-mode"].enum, [
    "supervised",
    "auto-accept-edits",
    "auto",
    "full-access",
  ]);
});
