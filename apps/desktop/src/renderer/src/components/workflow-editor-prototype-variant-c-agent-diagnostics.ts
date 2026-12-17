// PROTOTYPE — throwaway. The rule of the scripted chat agent of variant C of the Workflow editor
// that corrects the Diagnostics of a Workflow (WM-22), and says what it chose and why (wayfinder
// ticket #1536). Delete this file with the other workflow-editor-prototype files.

import * as Predicate from "effect/Predicate";

import { harnessOf } from "./workflow-editor-prototype-catalog";
import { removeFrontMatter, writeFrontMatter } from "./workflow-editor-prototype-document";
import type { Diagnostic } from "./workflow-editor-prototype-document-check";
import type { MatchValue } from "./workflow-editor-prototype-document-read";
import {
  requiredSaid,
  serversToRequire,
  withRequired,
  withSentence,
} from "./workflow-editor-prototype-variant-c-agent-instructions";
import {
  alsoRead,
  applyRules,
  type Rule,
  say,
  write,
} from "./workflow-editor-prototype-variant-c-agent-request";
import { defaultHarness, listWords } from "./workflow-editor-prototype-variant-c-words";

const refuses = /reject|fail|change|deni|block|\bnot\b|\bno\b/;

/** The value of the field that says the nearest thing to the wrong value. */
const nearestValue = (wrong: MatchValue, values: ReadonlyArray<MatchValue>) => {
  const wrongRefuses = refuses.test(`${wrong}`.toLowerCase());
  return values.find((value) => refuses.test(`${value}`.toLowerCase()) === wrongRefuses) ?? values[0];
};

const matchCorrection =
  (index: number, name: string): Rule =>
  (step, { context }) => {
    const trigger = step.view.triggers.at(index);
    const workflow = trigger?.workflow ?? null;
    if (trigger === undefined || workflow === null || !(name in trigger.where)) return step;
    const wrong = trigger.where[name];
    const path = ["triggers", index, "where", name];
    const read = alsoRead(step, `the result of ${workflow}`);
    const field = context.matchFields(workflow).find((candidate) => candidate.name === name);
    if (field === undefined || field.values.length === 0) {
      return write(
        read,
        removeFrontMatter(step.text, path),
        `The result of ${workflow} has no field "${name}" that can be "${wrong}", so I removed that match.`,
      );
    }
    const value = nearestValue(wrong, field.values);
    const values = listWords(
      field.values.map((candidate) => `${candidate}`),
      "or",
    );
    return write(
      read,
      writeFrontMatter(step.text, path, value),
      `In the result of ${workflow}, ${name} is ${values}, and never "${wrong}". I changed the match to ${value}, which is the nearest to "${wrong}".`,
    );
  };

const planCorrection: Rule = (step) => {
  if (!step.view.planMode || step.view.harness === null) return step;
  const harness = harnessOf(step.view.harness);
  if (harness.planMode) return step;
  if (!/\bplan\b/i.test(step.view.body)) {
    return write(
      step,
      removeFrontMatter(step.text, ["plan-mode"]),
      `${harness.label} has no plan mode. The instructions do not ask for a plan, so I turned plan mode off and kept ${harness.label}.`,
    );
  }
  const text = writeFrontMatter(step.text, ["harness"], defaultHarness);
  return write(
    step,
    step.view.model === null ? text : removeFrontMatter(text, ["model"]),
    `${harness.label} has no plan mode. The instructions ask for a plan, so I kept plan mode and changed the Harness to ${harnessOf(defaultHarness).label}, which has it.`,
  );
};

const requiresCorrection: Rule = (step) => {
  const names = serversToRequire(step, step.view.body);
  if (names.length === 0) return step;
  return write(
    step,
    withRequired(step, step.text, names),
    `The instructions name ${listWords(names.map((name) => `\`${name}\``))}. ${requiredSaid(names)}`,
  );
};

const resultSentence = "Call `result` with a summary of what you did.";

const resultCorrection =
  (diagnostic: Diagnostic): Rule =>
  (step) => {
    if (step.view.result !== null) return step;
    const declared = writeFrontMatter(step.text, ["result"], {
      type: "object",
      required: ["summary"],
      properties: { summary: { type: "string" } },
    });
    return write(
      step,
      /\bsummary\b/i.test(step.view.body) ? declared : withSentence(declared, resultSentence),
      `${diagnostic.message}. I declared a result with one field, summary, and the instructions now ask for it.`,
    );
  };

const correctionOf = (diagnostic: Diagnostic): Rule => {
  const [first, index, key, name] = diagnostic.path;
  if (first === "plan-mode") return planCorrection;
  if (first === "requires") return requiresCorrection;
  if (first === "result") return resultCorrection(diagnostic);
  if (first === "triggers" && Predicate.isNumber(index) && key === "where" && Predicate.isString(name)) {
    return matchCorrection(index, name);
  }
  return (step) => say(step, `${diagnostic.message}. Tell me what it must be.`);
};

const byClass = (diagnostics: ReadonlyArray<Diagnostic>) => [
  ...diagnostics.filter((diagnostic) => diagnostic.class === "stops"),
  ...diagnostics.filter((diagnostic) => diagnostic.class === "advice"),
];

/** "Correct it": each Diagnostic that stops the Workflow, then the advice. */
export const correctRule: Rule = (step, input) => {
  if (!/\b(?:correct|fix|repair|resolve)\b/.test(input.request.settings)) return step;
  if (input.context.diagnostics.length === 0) {
    return say(step, "No Diagnostic stops this Workflow, and it has no advice.");
  }
  return applyRules(byClass(input.context.diagnostics).map(correctionOf), step, input);
};
