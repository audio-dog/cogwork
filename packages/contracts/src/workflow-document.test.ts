import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Record from "effect/Record";
import * as Schema from "effect/Schema";

import { assertRejected } from "./schema-rejection-fixtures";
import { type TriggerCatalogEntry, triggerCatalog } from "./trigger-catalog";
import {
  decodeMessageWorkflowDocument,
  decodeRunWorkflowDocument,
  permissionModeOfWord,
  WorkflowDocumentTrigger,
} from "./workflow-document";

const body = "Decide what this issue needs.";

const runSettings = { name: "Triage", projects: "each", triggers: [{ when: "github.new-issue" }] };

const messageSettings = {
  name: "Morning summary",
  triggers: [{ when: "schedule.daily", at: "09:00" }],
  "sends-to": "thread-01JEXAMPLE",
};

const fullRunSettings = {
  ...runSettings,
  projects: ["cogwork", "website"],
  account: "claude",
  model: "opus-5",
  "model-options": { effort: "high", budget: 2, fast: true },
  "permission-mode": "supervised",
  "plan-mode": true,
  "works-in": "worktree",
  requires: ["linear"],
  "time-limit": "2h",
  "runs-per-item": 20,
  result: { type: "object", required: ["passed"], properties: { passed: { type: "boolean" } } },
  fallback: "off",
};

const scheduleTriggers = [
  { when: "schedule.every", interval: "1h" },
  { when: "schedule.daily", at: "23:59", weekdays: [0, 6] },
  { when: "schedule.once", at: "2026-12-19T12:00" },
];

const issueTriggers = (prefix: string) => [
  {
    when: `${prefix}.issue-has-label`,
    label: "ready-for-agent",
    filters: [
      `${prefix}.issue-not-blocked`,
      `${prefix}.blockers-have-open-pull-requests`,
      `${prefix}.issue-has-no-open-pull-request`,
    ],
  },
  { when: `${prefix}.new-issue`, filters: [`${prefix}.issue-not-blocked`] },
  { when: `${prefix}.new-comment-from-person`, label: "needs-info" },
];

const runTriggers = [
  ...scheduleTriggers,
  ...issueTriggers("github").map((trigger) => ({ ...trigger, "started-by": "write-access" })),
  ...issueTriggers("linear"),
  { when: "github.pull-request-checks-failed", "started-by": "anyone" },
  { when: "github.pull-request-conflicts-with-base", "started-by": { people: ["octocat"] } },
  { when: "github.pull-request-behind-merged-pull-request", "started-by": "anyone" },
  { when: "github.pull-request-stack-behind-base", "started-by": "anyone" },
  { when: "github.new-pull-request", "started-by": "anyone" },
  { when: "github.new-commit", "started-by": "anyone" },
  { when: "github.new-review-comment-from-person", "started-by": "anyone" },
  { when: "github.new-finding-from-bot", bot: "cursor[bot]", "started-by": "anyone" },
  { when: "granola.note-generated" },
  { when: "granola.note-edited" },
  { when: "slack.i-am-mentioned", channel: "C01", "catch-up-at-most": "7d" },
  {
    when: "slack.message-in-channel",
    channel: "C01",
    author: "me",
    "quiet-for": "0m",
    "at-most-every": "30m",
    "catch-up-at-most": "0m",
  },
  { when: "slack.reaction-added", emoji: "eyes", "catch-up-at-most": "1d" },
  {
    when: "cogwork.run-ended",
    workflow: "Review",
    result: "value",
    where: { verdict: "approved", findings: 0, passed: true },
  },
];

const settingRefusals = [
  [{ skills: ["review"] }, 'Expected no excess property\n  at ["settings"]["skills"]'],
  [{ tools: ["publish-pull-request"] }, 'Expected no excess property\n  at ["settings"]["tools"]'],
  [{ harness: "claude" }, 'Expected no excess property\n  at ["settings"]["harness"]'],
  [{ "sends-to": "thread-01JEXAMPLE" }, 'Expected no excess property\n  at ["settings"]["sends-to"]'],
  [{ requires: [{ linear: true }] }, '["settings"]["requires"][0]'],
  [{ triggers: [] }, '["settings"]["triggers"]'],
  [{ "time-limit": "0m" }, '["settings"]["time-limit"]'],
  [{ "runs-per-item": 0 }, '["settings"]["runs-per-item"]'],
] as const;

const triggerRefusals = [
  [{ when: "cogwork.run-ended", workflow: "" }, '["workflow"]'],
  [{ when: "github.new-issue", filters: ["github.assignees"] }, '["filters"][0]'],
  [{ when: "linear.new-issue", filters: ["github.issue-not-blocked"] }, '["filters"][0]'],
  [{ when: "linear.new-issue", "started-by": "anyone" }, '["started-by"]'],
  [{ when: "schedule.every", interval: "1h", "started-by": "anyone" }, '["started-by"]'],
  [{ when: "github.new-commit", "started-by": { people: [] } }, '["started-by"]["people"]'],
  [{ when: "schedule.daily", at: "24:00" }, '["at"]'],
  [{ when: "schedule.daily", at: "09:00", weekdays: [7] }, '["weekdays"][0]'],
  [{ when: "schedule.once", at: "2026-12-19" }, '["at"]'],
  [{ when: "schedule.once", at: "2026-12-19T12:00Z" }, '["at"]'],
  [{ when: "schedule.once", at: "2026-02-30T12:00" }, '["at"]'],
] as const;

const decodeEntryJsonSchema = Schema.decodeUnknownEffect(
  Schema.Struct({
    properties: Schema.Record(
      Schema.String,
      Schema.Struct({
        enum: Schema.optionalKey(Schema.Array(Schema.String)),
        items: Schema.optionalKey(Schema.Struct({ enum: Schema.optionalKey(Schema.Array(Schema.String)) })),
      }),
    ),
    required: Schema.Array(Schema.String),
  }),
);

const keysBesideParameters = ["when", "filters", "started-by", "where"];

const contractOfSchema = (schema: Schema.Top) =>
  Effect.map(
    decodeEntryJsonSchema(Schema.toJsonSchemaDocument(schema).schema),
    ({ properties, required }) => ({
      parameters: Object.fromEntries(
        Object.entries(properties)
          .filter(([name]) => !keysBesideParameters.includes(name))
          .map(([name, property]) => [
            name,
            { required: required.includes(name), options: property.enum ?? [] },
          ]),
      ),
      filters: properties["filters"]?.items?.enum ?? [],
      startedBy: "started-by" in properties,
      match: "where" in properties,
    }),
  );

const contractOfCatalogEntry = ({ parameters, filters, startedBy, match }: TriggerCatalogEntry) => ({
  parameters: Object.fromEntries(
    parameters.map(({ name, required, options }) => [
      name,
      { required, options: options.map(({ value }) => value) },
    ]),
  ),
  filters: filters.map(({ key }) => key),
  startedBy,
  match,
});

describe("a Workflow document", () => {
  it.effect.each([
    ["each field", fullRunSettings],
    ["no optional field", runSettings],
    ["an empty list of Projects", { ...runSettings, projects: [] }],
    ["each Trigger entry", { ...runSettings, triggers: runTriggers }],
  ] as const)(
    "[WM-20, MA-537, WM-04, WM-25, HA-03] a document that starts a Run decodes with %s",
    ([, settings]) =>
      Effect.gen(function* () {
        const document = { settings, body };

        assert.deepStrictEqual<unknown>(
          yield* Effect.fromResult(decodeRunWorkflowDocument(document)),
          document,
        );
      }),
  );

  it.effect.each([
    ["each field", { ...messageSettings, triggers: scheduleTriggers, "new-session": true }],
    ["no optional field", messageSettings],
  ] as const)(
    "[WM-20, MA-537, WM-04, WM-25, HA-03] a document that sends a message decodes with %s",
    ([, settings]) =>
      Effect.gen(function* () {
        const document = { settings, body };

        assert.deepStrictEqual<unknown>(
          yield* Effect.fromResult(decodeMessageWorkflowDocument(document)),
          document,
        );
      }),
  );

  it.effect.each(settingRefusals)(
    "[WM-20, WM-25, HA-03] a document that starts a Run refuses the setting %j",
    ([setting, reason]) =>
      assertRejected(
        Effect.fromResult(decodeRunWorkflowDocument({ settings: { ...runSettings, ...setting }, body })),
        reason,
      ),
  );

  it.effect.each(triggerRefusals)("[MA-537] the Trigger entry refuses %j", ([trigger, path]) =>
    assertRejected(
      Effect.fromResult(
        decodeRunWorkflowDocument({ settings: { ...runSettings, triggers: [trigger] }, body }),
      ),
      `["settings"]["triggers"][0]${path}`,
    ),
  );

  it.effect.each([
    { when: "github.issue-has-label", label: "needs-triage" },
    { when: "cogwork.run-ended", workflow: "Review" },
  ])("[WM-04] a document that sends a message refuses the Trigger $when", (trigger) =>
    assertRejected(
      Effect.fromResult(
        decodeMessageWorkflowDocument({ settings: { ...messageSettings, triggers: [trigger] }, body }),
      ),
      '["settings"]["triggers"][0]',
    ),
  );

  it.effect("[WM-20] a document that sends a message refuses a setting of a Run", () =>
    assertRejected(
      Effect.fromResult(
        decodeMessageWorkflowDocument({ settings: { ...messageSettings, account: "claude" }, body }),
      ),
      'Expected no excess property\n  at ["settings"]["account"]',
    ),
  );

  it.effect("[WM-20] a body of spaces and new lines is a refusal", () =>
    assertRejected(
      Effect.fromResult(decodeRunWorkflowDocument({ settings: runSettings, body: " \n\n" })),
      '["body"]',
    ),
  );

  it("each word of `permission-mode` gives the mode that a thread stores", () => {
    assert.deepStrictEqual(permissionModeOfWord, {
      supervised: "approval-required",
      "auto-accept-edits": "auto-accept-edits",
      auto: "auto",
      "full-access": "full-access",
    });
  });

  it.effect("[MA-537] each Trigger entry has the parameters and the filters of the Trigger catalog", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual<unknown>(
        yield* Effect.all(Record.map(WorkflowDocumentTrigger.cases, contractOfSchema), { concurrency: 1 }),
        Object.fromEntries(triggerCatalog.map((entry) => [entry.key, contractOfCatalogEntry(entry)])),
      );
    }),
  );
});
