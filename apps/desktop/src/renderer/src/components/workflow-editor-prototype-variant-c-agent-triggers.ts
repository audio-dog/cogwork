// PROTOTYPE — throwaway. The rules of the scripted chat agent of variant C of the Workflow editor
// for the Triggers of a Workflow: add one, remove one, change a schedule, and the match of a chain
// Trigger (wayfinder ticket #1536). Delete this file with the other workflow-editor-prototype files.

import * as Predicate from "effect/Predicate";
import type * as Schema from "effect/Schema";

import { chainTrigger } from "./workflow-editor-prototype-catalog";
import { removeFrontMatter, writeFrontMatter } from "./workflow-editor-prototype-document";
import { describeTrigger, type MatchField } from "./workflow-editor-prototype-document-check";
import { type MatchValue, readWorkflow } from "./workflow-editor-prototype-document-read";
import {
  alsoRead,
  type Request,
  type Rule,
  say,
  type Step,
  write,
} from "./workflow-editor-prototype-variant-c-agent-request";
import { escaped } from "./workflow-editor-prototype-variant-c-agent-settings";
import { listWords } from "./workflow-editor-prototype-variant-c-words";

const adds = (request: Request) => /\b(?:also|add|too|as well|another|second)\b/.test(request.settings);

const removes = (request: Request) =>
  /\b(?:remove|delete|drop|no longer|not|don't|stop)\b/.test(request.settings);

const addTrigger = (step: Step, trigger: Schema.JsonObject) => {
  const text = writeFrontMatter(step.text, ["triggers", step.view.triggers.length], trigger);
  const added = readWorkflow(text).view?.triggers.at(-1);
  const sentence = added === undefined ? "a Trigger" : `the Trigger "${describeTrigger(added)}"`;
  return write(step, text, `I added ${sentence}.`);
};

const removeTrigger = (step: Step, index: number) => {
  const sentence = describeTrigger(step.view.triggers[index]);
  if (step.view.triggers.length === 1) {
    return say(step, `A Workflow needs a Trigger, so I kept "${sentence}".`);
  }
  return write(
    step,
    removeFrontMatter(step.text, ["triggers", index]),
    `I removed the Trigger "${sentence}".`,
  );
};

interface TriggerPhrase {
  readonly pattern: RegExp;
  readonly when: string;
}

const phrases: ReadonlyArray<TriggerPhrase> = [
  {
    pattern: /\bchecks? (?:fail|fails|failed|is red|are red)|\bci (?:fails|failed|is red)/,
    when: "github.pull-request-checks-failed",
  },
  { pattern: /\bconflicts?\b/, when: "github.pull-request-conflicts-with-base" },
  { pattern: /\bbehind\b/, when: "github.pull-request-behind-merged-pull-request" },
  { pattern: /\breview comment/, when: "github.new-review-comment-from-person" },
  { pattern: /\bnew commit\b/, when: "github.new-commit" },
  { pattern: /\bnew pull request\b|pull request (?:opens|is opened)/, when: "github.new-pull-request" },
  { pattern: /\bnew linear issue\b/, when: "linear.new-issue" },
  { pattern: /\bnew issue\b|issue is (?:opened|created|filed)/, when: "github.new-issue" },
  { pattern: /\bgranola\b|meeting note/, when: "granola.note-generated" },
];

const phraseRule =
  (phrase: TriggerPhrase): Rule =>
  (step, { request }) => {
    if (!phrase.pattern.test(request.settings)) return step;
    if (step.view.form === "message") {
      return say(step, "A Workflow that sends a message has only schedule Triggers.");
    }
    const index = step.view.triggers.findIndex((trigger) => trigger.when === phrase.when);
    if (removes(request)) return index === -1 ? step : removeTrigger(step, index);
    if (index === -1) return addTrigger(step, { when: phrase.when });
    return say(step, `It has the Trigger "${describeTrigger(step.view.triggers[index])}" already.`);
  };

const labelRule: Rule = (step, { request }) => {
  if (!/\blabel\b/.test(request.settings) || step.view.form === "message") return step;
  const index = step.view.triggers.findIndex((trigger) => trigger.when.endsWith(".issue-has-label"));
  if (removes(request)) return index === -1 ? step : removeTrigger(step, index);
  const label = /\blabel\s+(?:to\s+|is\s+)?["'`]?([a-z0-9][\w-]*)/.exec(request.settings)?.[1];
  if (label === undefined) return step;
  if (index === -1 || adds(request)) {
    const system = request.settings.includes("linear") ? "linear" : "github";
    return addTrigger(step, { when: `${system}.issue-has-label`, label });
  }
  return write(
    step,
    writeFrontMatter(step.text, ["triggers", index, "label"], label),
    `It starts for the label ${label} now.`,
  );
};

const partsOfDay = new Map([
  ["morning", "09:00"],
  ["noon", "12:00"],
  ["afternoon", "15:00"],
  ["evening", "18:00"],
]);

const twoDigits = (value: number) => `${value}`.padStart(2, "0");

const hourOf = (hour: number, half: string | undefined) => {
  if (half === "pm" && hour < 12) return hour + 12;
  return half === "am" && hour === 12 ? 0 : hour;
};

/** "at 9", "at 8:30", "at 5 pm", "each morning". Empty: the message names no time. */
const timeIn = (text: string) => {
  const found = /\bat (\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/.exec(text);
  if (found) return `${twoDigits(hourOf(Number(found[1]), found[3]))}:${found[2] ?? "00"}`;
  const part = /\b(morning|noon|afternoon|evening)\b/.exec(text)?.[1] ?? "";
  return partsOfDay.get(part) ?? "";
};

const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

interface Days {
  /** The message names the days. */
  readonly said: boolean;
  /** Empty: each day. */
  readonly days: ReadonlyArray<number>;
}

const daysIn = (text: string): Days => {
  if (/\bweekdays?\b|working days?|monday to friday/.test(text)) return { said: true, days: [1, 2, 3, 4, 5] };
  if (/\bweekends?\b/.test(text)) return { said: true, days: [0, 6] };
  const named = dayNames.flatMap((name, day) => (text.includes(name) ? [day] : []));
  if (named.length > 0) return { said: true, days: named };
  return { said: /\b(?:each|every) day\b|\bdaily\b/.test(text), days: [] };
};

/** "every 30 minutes", "each hour". Empty: the message names no interval. */
const intervalIn = (text: string) => {
  const found = /\b(?:each|every)\s+(\d+)?\s*(minute|hour)s?\b/.exec(text);
  return found ? `${Number(found[1] ?? 1)}${found[2].slice(0, 1)}` : "";
};

const dailyTrigger = (at: string, days: ReadonlyArray<number>): Schema.JsonObject =>
  days.length === 0 ? { when: "schedule.daily", at } : { when: "schedule.daily", at, weekdays: days };

const withDays = (text: string, index: number, days: Days) => {
  if (!days.said) return text;
  const path = ["triggers", index, "weekdays"];
  return days.days.length === 0 ? removeFrontMatter(text, path) : writeFrontMatter(text, path, days.days);
};

const scheduleSaid = (text: string) => {
  const schedule = readWorkflow(text).view?.triggers.find((trigger) => trigger.when.startsWith("schedule."));
  return schedule === undefined
    ? "The schedule is new."
    : `The schedule is "${describeTrigger(schedule)}" now.`;
};

const intervalStep = (step: Step, request: Request, interval: string) => {
  const index = step.view.triggers.findIndex((trigger) => trigger.when === "schedule.every");
  if (index === -1 || adds(request)) return addTrigger(step, { when: "schedule.every", interval });
  const text = writeFrontMatter(step.text, ["triggers", index, "interval"], interval);
  return write(step, text, scheduleSaid(text));
};

const scheduleRule: Rule = (step, { request }) => {
  const interval = intervalIn(request.settings);
  if (interval !== "") return intervalStep(step, request, interval);
  const time = timeIn(request.settings);
  const days = daysIn(request.settings);
  if (time === "" && !days.said) return step;
  const index = step.view.triggers.findIndex((trigger) => trigger.when === "schedule.daily");
  if (index !== -1 && removes(request)) return removeTrigger(step, index);
  if (index === -1 || adds(request)) return addTrigger(step, dailyTrigger(time || "09:00", days.days));
  const timed = time === "" ? step.text : writeFrontMatter(step.text, ["triggers", index, "at"], time);
  const text = withDays(timed, index, days);
  return write(step, text, scheduleSaid(text));
};

const follows = (text: string, name: string) =>
  new RegExp(
    `\\b(?:after|run of|when|once)\\s+(?:a run of\\s+)?(?:the\\s+)?(?:workflow\\s+)?${escaped(name.toLowerCase())}\\b(?! comment)`,
  ).test(text);

const chainRule: Rule = (step, { request, context }) => {
  if (step.view.form === "message") return step;
  const target = context.workflows.find(
    (workflow) =>
      workflow.form === "run" && workflow.name !== step.view.name && follows(request.settings, workflow.name),
  );
  if (target === undefined) return step;
  const failure = /\bfails?\b|\bfailed\b|\bfailure\b/.test(request.settings);
  const index = step.view.triggers.findIndex(
    (trigger) =>
      trigger.when === chainTrigger &&
      trigger.workflow === target.name &&
      (trigger.result === "failure") === failure,
  );
  if (removes(request)) return index === -1 ? step : removeTrigger(step, index);
  if (index !== -1) {
    return say(step, `It has the Trigger "${describeTrigger(step.view.triggers[index])}" already.`);
  }
  const trigger = { when: chainTrigger, workflow: target.name };
  return addTrigger(
    step,
    failure ? { when: chainTrigger, workflow: target.name, result: "failure" } : trigger,
  );
};

const saysValue = (text: string, value: MatchValue) => {
  if (!Predicate.isString(value)) return new RegExp(`\\b${value}\\b`).test(text);
  const words = value.toLowerCase();
  return text.includes(words) || text.includes(words.replaceAll("-", " "));
};

const yesNoIn = (text: string) => !/\b(?:false|no|not|fails?|failed)\b/.test(text);

/** The value that the message gives the field. `undefined`: the message names none. */
const valueIn = (field: MatchField, text: string): MatchValue | undefined => {
  if (field.kind === "yes-no") return yesNoIn(text);
  if (field.kind === "enum") return field.values.find((value) => saysValue(text, value));
  const word = /\bis ["']?([\w.-]+)/.exec(text)?.[1];
  if (word === undefined) return undefined;
  return field.kind === "number" ? Number(word) : word;
};

interface Chain {
  readonly index: number;
  readonly workflow: string;
  readonly fields: ReadonlyArray<MatchField>;
  readonly matched: boolean;
}

const chainsOf = (step: Step, matchFields: (workflowName: string) => ReadonlyArray<MatchField>) =>
  step.view.triggers.flatMap((trigger, index): ReadonlyArray<Chain> =>
    trigger.when === chainTrigger && trigger.workflow !== null
      ? [
          {
            index,
            workflow: trigger.workflow,
            fields: matchFields(trigger.workflow),
            matched: Object.keys(trigger.where).length > 0,
          },
        ]
      : [],
  );

const fieldIn = (fields: ReadonlyArray<MatchField>, text: string) =>
  fields.find((field) => new RegExp(`\\b${escaped(field.name)}\\b`).test(text)) ??
  fields.find((field) => field.values.some((value) => Predicate.isString(value) && saysValue(text, value)));

const removeMatch = (step: Step, chains: ReadonlyArray<Chain>) => {
  const chain = chains.find((candidate) => candidate.matched);
  if (chain === undefined) return say(step, "No Trigger of this Workflow has a match.");
  return write(
    step,
    removeFrontMatter(step.text, ["triggers", chain.index, "where"]),
    `It starts after each Run of ${chain.workflow} that ends with a value now.`,
  );
};

const writeMatch = (step: Step, chain: Chain, field: MatchField, value: MatchValue) => {
  const read = alsoRead(step, `the result of ${chain.workflow}`);
  if (step.view.triggers[chain.index].where[field.name] === value) {
    return say(read, `It starts only when ${field.name} is ${value} already.`);
  }
  const path = ["triggers", chain.index, "where"];
  const text = chain.matched
    ? writeFrontMatter(step.text, [...path, field.name], value)
    : writeFrontMatter(step.text, path, { [field.name]: value });
  return write(
    read,
    text,
    `It starts only when ${field.name} is ${value} in the result of ${chain.workflow} now.`,
  );
};

const matchRule: Rule = (step, { request, context }) => {
  if (!/\b(?:only|when|if|match|where|any|each)\b/.test(request.settings)) return step;
  const chains = chainsOf(step, context.matchFields);
  if (
    /\b(?:remove|drop|delete)\b.*\bmatch\b|\b(?:any|each) (?:verdict|result|value)\b/.test(request.settings)
  ) {
    return removeMatch(step, chains);
  }
  const chain = chains.find((candidate) => fieldIn(candidate.fields, request.settings) !== undefined);
  const field = chain === undefined ? undefined : fieldIn(chain.fields, request.settings);
  if (chain === undefined || field === undefined) return step;
  const value = valueIn(field, request.settings);
  if (value !== undefined) return writeMatch(step, chain, field, value);
  const values = listWords(
    field.values.map((candidate) => `${candidate}`),
    "or",
  );
  return say(
    alsoRead(step, `the result of ${chain.workflow}`),
    `The field ${field.name} of ${chain.workflow} is ${values || "a value"}. Tell me which value starts this Workflow.`,
  );
};

export const triggerRules: ReadonlyArray<Rule> = [
  labelRule,
  ...phrases.map(phraseRule),
  scheduleRule,
  chainRule,
  matchRule,
];
