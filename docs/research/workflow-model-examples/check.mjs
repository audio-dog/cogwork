// The check of the Workflow model of #1528. Run it from the repository root:
//   node docs/research/workflow-model-examples/check.mjs
// It reads each document in `valid/` and `refused/`, decodes it with one schema, and compares the
// verdict with the folder. `yaml` is a dependency of `packages/engine`, so it loads from there.
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { Exit, JsonSchema, Predicate, Schema, SchemaRepresentation } from "effect";

const engineRequire = createRequire(new URL("../../../packages/engine/package.json", import.meta.url));
const YAML = engineRequire("yaml");

const Name = Schema.NonEmptyString;
const Duration = Schema.String.check(Schema.isPattern(/^[1-9]\d*(m|h|d)$/));
const TimeOfDay = Schema.String.check(Schema.isPattern(/^([01]\d|2[0-3]):[0-5]\d$/));
const Weekday = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 6 }));
const MatchValue = Schema.Union([Schema.String, Schema.Number, Schema.Boolean]);

const StartedBy = Schema.Union([
  Schema.Literals(["write-access", "anyone"]),
  Schema.Struct({ people: Schema.NonEmptyArray(Name) }),
]);

const entry = (when, fields = {}) => Schema.Struct({ when: Schema.Literal(when), ...fields });

const scheduleTriggers = [
  entry("schedule.every", { interval: Duration }),
  entry("schedule.daily", { at: TimeOfDay, weekdays: Schema.optionalKey(Schema.Array(Weekday)) }),
  entry("schedule.once", { at: Schema.NonEmptyString }),
];

const issueFilters = (system) =>
  Schema.optionalKey(
    Schema.Array(
      Schema.Literals([
        `${system}.issue-not-blocked`,
        `${system}.blockers-have-open-pull-requests`,
        `${system}.issue-has-no-open-pull-request`,
      ]),
    ),
  );

const issueTriggers = (system, startedBy) => [
  entry(`${system}.issue-has-label`, { label: Name, filters: issueFilters(system), ...startedBy }),
  entry(`${system}.new-issue`, { filters: issueFilters(system), ...startedBy }),
  entry(`${system}.new-comment-from-person`, { label: Schema.optionalKey(Name), ...startedBy }),
];

// Only a GitHub Trigger tests who caused the event (SP-08).
const startedBy = { "started-by": Schema.optionalKey(StartedBy) };

const pullRequestTriggers = [
  entry("github.pull-request-checks-failed", startedBy),
  entry("github.pull-request-conflicts-with-base", startedBy),
  entry("github.pull-request-behind-merged-pull-request", startedBy),
  entry("github.new-pull-request", startedBy),
  entry("github.new-commit", startedBy),
  entry("github.new-review-comment-from-person", startedBy),
  entry("github.new-finding-from-bot", { bot: Name, ...startedBy }),
];

const RunEnded = entry("cogwork.run-ended", {
  workflow: Name,
  result: Schema.optionalKey(Schema.Literals(["value", "failure"])),
  where: Schema.optionalKey(Schema.Record(Schema.String, MatchValue)),
});

const ScheduleTrigger = Schema.Union(scheduleTriggers);

const RunTrigger = Schema.Union([
  ...scheduleTriggers,
  ...issueTriggers("github", startedBy),
  ...issueTriggers("linear", {}),
  ...pullRequestTriggers,
  entry("granola.note-generated"),
  entry("granola.note-edited"),
  RunEnded,
]);

const RunWorkflow = Schema.Struct({
  name: Name,
  projects: Schema.Union([Schema.Literal("each"), Schema.Array(Name)]),
  triggers: Schema.NonEmptyArray(RunTrigger),
  harness: Schema.optionalKey(Schema.Literals(["claude", "codex", "cursor"])),
  model: Schema.optionalKey(Name),
  "model-options": Schema.optionalKey(Schema.Record(Schema.String, MatchValue)),
  "permission-mode": Schema.optionalKey(
    Schema.Literals(["supervised", "auto-accept-edits", "auto", "full-access"]),
  ),
  "plan-mode": Schema.optionalKey(Schema.Boolean),
  "works-in": Schema.optionalKey(Schema.Literals(["worktree", "project"])),
  requires: Schema.optionalKey(Schema.Array(Name)),
  "time-limit": Schema.optionalKey(Duration),
  "runs-per-item": Schema.optionalKey(Schema.Int.check(Schema.isGreaterThan(0))),
  result: Schema.optionalKey(Schema.Record(Schema.String, Schema.Unknown)),
});

const MessageWorkflow = Schema.Struct({
  name: Name,
  triggers: Schema.NonEmptyArray(ScheduleTrigger),
  "sends-to": Name,
  "new-session": Schema.optionalKey(Schema.Boolean),
});

const WorkflowDocument = Schema.Struct({
  settings: Schema.Union([RunWorkflow, MessageWorkflow]),
  body: Schema.NonEmptyString,
});

const decodeDocument = Schema.decodeUnknownExit(WorkflowDocument, { onExcessProperty: "error" });

const textForm = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;

const parse = (text) => {
  const parts = textForm.exec(text);
  if (parts === null) return Exit.fail("the text has no front matter");
  return decodeDocument({ settings: YAML.parse(parts[1]), body: parts[2].trim() });
};

const firstLine = (value) => String(value).split("\n").slice(0, 2).join(" ").slice(0, 150);

const resultSchemaOf = (settings) => {
  if (settings.result === undefined) return null;
  return SchemaRepresentation.fromJsonSchemaDocument(JsonSchema.fromSchemaDraft2020_12(settings.result));
};

const resultSchemaProblem = (settings) => {
  if (settings.result === undefined) return null;
  if (settings.result.type !== "object") return "the result schema is not an object";
  try {
    resultSchemaOf(settings);
    return null;
  } catch (error) {
    return `the result schema is not valid: ${firstLine(error)}`;
  }
};

const matchProblem = (trigger, target) => {
  if (trigger.where === undefined) return null;
  const properties = Predicate.isObject(target.result?.properties) ? target.result.properties : {};
  for (const [field, value] of Object.entries(trigger.where)) {
    if (!(field in properties)) return `the result of "${target.name}" has no field "${field}"`;
    const fieldSchema = SchemaRepresentation.fromJsonSchemaDocument(
      JsonSchema.fromSchemaDraft2020_12(properties[field]),
    );
    if (Exit.isFailure(Schema.decodeUnknownExit(fieldSchema)(value)))
      return `the field "${field}" of "${target.name}" cannot have the value "${value}"`;
  }
  return null;
};

const chainProblem = (settings, byName) => {
  for (const trigger of settings.triggers) {
    if (trigger.when !== "cogwork.run-ended") continue;
    const target = byName.get(trigger.workflow);
    if (target === undefined) return `no Workflow has the name "${trigger.workflow}"`;
    const problem = matchProblem(trigger, target);
    if (problem !== null) return problem;
  }
  return null;
};

const folder = new URL("./", import.meta.url);
const read = (kind) =>
  readdirSync(new URL(`${kind}/`, folder))
    .filter((file) => file.endsWith(".md"))
    .toSorted()
    .map((file) => ({ kind, file, exit: parse(readFileSync(new URL(`${kind}/${file}`, folder), "utf8")) }));

const documents = [...read("valid"), ...read("refused")];

const byName = new Map(
  documents
    .filter(({ kind, exit }) => kind === "valid" && Exit.isSuccess(exit))
    .map(({ exit }) => [exit.value.settings.name, exit.value.settings]),
);

const verdictOf = ({ exit }) => {
  if (Exit.isFailure(exit)) return { accepted: false, detail: firstLine(exit.cause) };
  const { settings } = exit.value;
  const problem =
    resultSchemaProblem(settings) ?? ("sends-to" in settings ? null : chainProblem(settings, byName));
  if (problem !== null) return { accepted: false, detail: problem };
  return { accepted: true, detail: "sends-to" in settings ? "sends a message" : "starts a Run" };
};

const rows = documents.map((document) => {
  const verdict = verdictOf(document);
  return { ...document, ...verdict, expected: document.kind === "valid" };
});

for (const { kind, file, accepted, detail } of rows)
  console.log(`${accepted ? "accepted" : "refused "}  ${kind}/${file}\n            ${detail}`);

// The value of a result, as the `result` Tool checks it.
const review = byName.get("Review");
const decodeReviewResult = Schema.decodeUnknownExit(resultSchemaOf(review));
const resultRows = [
  { value: { verdict: "approved", findings: [] }, expected: true },
  { value: { verdict: "maybe" }, expected: false },
  { value: { findings: ["a"] }, expected: false },
].map(({ value, expected }) => ({ value, expected, accepted: Exit.isSuccess(decodeReviewResult(value)) }));

for (const { value, accepted } of resultRows)
  console.log(`${accepted ? "accepted" : "refused "}  result of Review: ${JSON.stringify(value)}`);

const wrong = [...rows, ...resultRows].filter(({ accepted, expected }) => accepted !== expected);
console.log(`\n${rows.length} documents, ${resultRows.length} results, ${wrong.length} wrong verdicts`);
process.exitCode = wrong.length === 0 ? 0 : 1;
