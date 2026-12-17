// PROTOTYPE — throwaway. The rules of the scripted chat agent of variant C of the Workflow editor
// for the settings of a Workflow: the Harness, plan mode, the Permission mode, where a Run works,
// the Projects, the limits, the name, and the chat thread of a message (wayfinder ticket #1536).
// Delete this file with the other workflow-editor-prototype files.

import {
  type HarnessEntry,
  harnesses,
  harnessOf,
  type PermissionModeKey,
  permissionModes,
} from "./workflow-editor-prototype-catalog";
import { messageThreads, projectNames } from "./workflow-editor-prototype-data";
import { removeFrontMatter, writeBody, writeFrontMatter } from "./workflow-editor-prototype-document";
import { type Rule, say, type Step, write } from "./workflow-editor-prototype-variant-c-agent-request";
import { defaultHarness, durationWords, listWords } from "./workflow-editor-prototype-variant-c-words";

export const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const names = (text: string, name: string) => new RegExp(`\\b${escaped(name.toLowerCase())}\\b`).test(text);

const withHarness = (step: Step, harness: HarnessEntry) => {
  const text = writeFrontMatter(step.text, ["harness"], harness.key);
  return step.view.model === null ? text : removeFrontMatter(text, ["model"]);
};

const harnessRule: Rule = (step, { request }) => {
  const harness = harnesses.find((candidate) => names(request.settings, candidate.key));
  if (harness === undefined) return step;
  if (step.view.harness === harness.key) return say(step, `It runs with ${harness.label} already.`);
  const text = withHarness(step, harness);
  if (!step.view.planMode || harness.planMode) return write(step, text, `It runs with ${harness.label} now.`);
  return write(
    step,
    removeFrontMatter(text, ["plan-mode"]),
    `It runs with ${harness.label} now. ${harness.label} has no plan mode, so I turned plan mode off.`,
  );
};

const modelRule: Rule = (step, { request }) => {
  const harness = harnesses.find((candidate) =>
    candidate.models.some((model) => names(request.settings, model.label)),
  );
  const model = harness?.models
    .toSorted((left, right) => right.label.length - left.label.length)
    .find((candidate) => names(request.settings, candidate.label));
  if (harness === undefined || model === undefined) return step;
  const text = writeFrontMatter(writeFrontMatter(step.text, ["harness"], harness.key), ["model"], model.key);
  return write(step, text, `It runs with ${harness.label} and the model ${model.label} now.`);
};

const planOff = /\b(?:off|no plan|without a plan|not|do not|don't|stop)\b/;

const planRule: Rule = (step, { request }) => {
  if (!/\bplan\b/.test(request.settings)) return step;
  if (planOff.test(request.settings)) {
    if (!step.view.planMode) return say(step, "Plan mode is off already.");
    return write(step, removeFrontMatter(step.text, ["plan-mode"]), "Plan mode is off.");
  }
  if (step.view.planMode) return say(step, "Plan mode is on already.");
  const harness = harnessOf(step.view.harness ?? defaultHarness);
  const text = writeFrontMatter(step.text, ["plan-mode"], true);
  if (harness.planMode) {
    return write(step, text, "Plan mode is on. A Run makes a plan, and waits for a person.");
  }
  return write(
    step,
    writeFrontMatter(text, ["harness"], defaultHarness),
    `Plan mode is on. ${harness.label} has no plan mode, so I changed the Harness to ${harnessOf(defaultHarness).label}.`,
  );
};

const permissionPhrases: ReadonlyArray<readonly [RegExp, PermissionModeKey]> = [
  [/full access/, "full-access"],
  [/supervised/, "supervised"],
  [/auto[- ]accept|accept edits/, "auto-accept-edits"],
  [/\bauto\b/, "auto"],
];

const permissionRule: Rule = (step, { request }) => {
  const key = permissionPhrases.find(([pattern]) => pattern.test(request.settings))?.[1];
  const mode = permissionModes.find((candidate) => candidate.key === key);
  if (mode === undefined) return step;
  if (step.view.permissionMode === mode.key) return say(step, `It runs in ${mode.label} already.`);
  return write(
    step,
    writeFrontMatter(step.text, ["permission-mode"], mode.key),
    `It runs in ${mode.label} now.`,
  );
};

const worksInRule: Rule = (step, { request }) => {
  if (/project folder|no worktree|without a worktree/.test(request.settings)) {
    if (step.view.worksIn === "project") return say(step, "It works in the Project folder already.");
    return write(
      step,
      writeFrontMatter(step.text, ["works-in"], "project"),
      "It works in the Project folder now, with no worktree.",
    );
  }
  if (!/\bworktree\b/.test(request.settings)) return step;
  if (step.view.worksIn !== "project") return say(step, "It works in a worktree already.");
  return write(step, writeFrontMatter(step.text, ["works-in"], "worktree"), "It works in a worktree now.");
};

const inProject = (text: string, name: string) =>
  new RegExp(`\\b(?:in|for|to|and|project) (?:the )?(?:project )?${escaped(name)}\\b`).test(text);

const projectsRule: Rule = (step, { request }) => {
  if (/\b(?:each|every|all) projects?\b/.test(request.settings)) {
    return write(step, writeFrontMatter(step.text, ["projects"], "each"), "It runs in each Project now.");
  }
  const named = projectNames.filter((name) => inProject(request.settings, name));
  if (named.length === 0) return step;
  return write(
    step,
    writeFrontMatter(step.text, ["projects"], named),
    `It runs only in ${listWords(named)} now.`,
  );
};

const timeLimitRule: Rule = (step, { request }) => {
  if (!/limit|stops? (?:it )?after|at most|no more than|longer than/.test(request.settings)) return step;
  const found = /(\d+)\s*(m|h|d)(?:in(?:ute)?s?|(?:ou)?rs?|ays?)?\b/.exec(request.settings);
  if (!found) return step;
  const limit = `${Number(found[1])}${found[2]}`;
  return write(
    step,
    writeFrontMatter(step.text, ["time-limit"], limit),
    `A Run stops after ${durationWords(limit)} now.`,
  );
};

const runsRule: Rule = (step, { request }) => {
  const found = /(\d+)\s*runs?\b/.exec(request.settings);
  if (!found) return step;
  const count = Number(found[1]);
  return write(
    step,
    writeFrontMatter(step.text, ["runs-per-item"], count),
    `One item gets at most ${count} Runs in 24 hours now.`,
  );
};

const renamePhrase =
  /\b(?:rename (?:it|this|this workflow|the workflow) to|call it|name it)\s+["“']?(.+?)["”']?[.!]?$/i;

const renameRule: Rule = (step, { request }) => {
  const name = renamePhrase.exec(request.raw)?.[1].trim() ?? "";
  if (name === "") return step;
  return write(step, writeFrontMatter(step.text, ["name"], name), `Its name is "${name}" now.`);
};

const sendsToRule: Rule = (step, { request }) => {
  const thread = messageThreads.find((candidate) => request.settings.includes(candidate.title.toLowerCase()));
  if (thread === undefined) return step;
  return write(
    step,
    writeFrontMatter(step.text, ["sends-to"], thread.id),
    `It sends the message to "${thread.title}" now.`,
  );
};

const newSessionRule: Rule = (step, { request }) => {
  if (!/\bsession\b/.test(request.settings)) return step;
  if (/same session|keep the session|no new session|not a new session/.test(request.settings)) {
    return write(
      step,
      removeFrontMatter(step.text, ["new-session"]),
      "The message goes into the session that the thread has.",
    );
  }
  return write(
    step,
    writeFrontMatter(step.text, ["new-session"], true),
    "The thread starts a new session before each message.",
  );
};

const messagePhrase =
  /\b(?:change the (?:message|text) to|the message (?:is|must say))\b[:,]?\s*["“]?(.+?)["”]?$/is;

const messageTextRule: Rule = (step, { request }) => {
  const message = messagePhrase.exec(request.raw)?.[1].trim() ?? "";
  if (message === "") return step;
  return write(step, writeBody(step.text, `${message}\n`), "The message has the new text.");
};

const onlyFor =
  (form: "run" | "message", rule: Rule): Rule =>
  (step, input) =>
    step.view.form === form ? rule(step, input) : step;

/** The settings of the form that starts a Run. A Workflow that sends a message has none of them. */
export const runSettingRules: ReadonlyArray<Rule> = [
  harnessRule,
  modelRule,
  planRule,
  permissionRule,
  worksInRule,
  projectsRule,
  timeLimitRule,
  runsRule,
].map((rule) => onlyFor("run", rule));

export const messageSettingRules: ReadonlyArray<Rule> = [sendsToRule, newSessionRule, messageTextRule].map(
  (rule) => onlyFor("message", rule),
);

export const sharedSettingRules: ReadonlyArray<Rule> = [renameRule];
