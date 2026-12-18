// PROTOTYPE — throwaway. The sentence of a Trigger in the reading view of variant C of the
// Workflow editor, cut into plain text and the values that a person corrects by hand (wayfinder
// ticket #1536). Delete this file with the other workflow-editor-prototype files.

import * as Predicate from "effect/Predicate";

import { chainTrigger, type TriggerParameter } from "./workflow-editor-prototype-catalog";
import { describeTrigger } from "./workflow-editor-prototype-document-check";
import type { TriggerView } from "./workflow-editor-prototype-document-read";
import { filterPhrase, listWords, startedByPhrase } from "./workflow-editor-prototype-variant-c-words";

export type SentencePart =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "value"; readonly text: string; readonly parameter: TriggerParameter };

type Range = readonly [start: number, end: number];

/** The value of a parameter that holds a text. Empty: the Trigger does not have it. */
export const textParameter = (trigger: TriggerView, name: string) => {
  const value = trigger.parameters[name];
  return Predicate.isString(value) ? value : "";
};

const rangeOfText = (sentence: string, text: string): ReadonlyArray<Range> => {
  const start = text === "" ? -1 : sentence.lastIndexOf(text);
  return start === -1 ? [] : [[start, start + text.length]];
};

/** Where the sentence of `describeTrigger` has the value of a parameter. Empty: it does not show it. */
const rangesOf = (
  sentence: string,
  trigger: TriggerView,
  parameter: TriggerParameter,
): ReadonlyArray<Range> => {
  if (parameter.kind === "duration") return [[sentence.indexOf(" ") + 1, sentence.length]];
  if (parameter.kind === "weekdays") return [[0, sentence.indexOf(" at ")]];
  if (parameter.kind === "workflow" || parameter.kind === "choice") return [];
  return rangeOfText(sentence, textParameter(trigger, parameter.name));
};

interface PlacedValue {
  readonly range: Range;
  readonly parameter: TriggerParameter;
}

const placedValues = (sentence: string, trigger: TriggerView) =>
  (trigger.entry?.parameters ?? [])
    .flatMap((parameter): ReadonlyArray<PlacedValue> =>
      rangesOf(sentence, trigger, parameter).map((range) => ({ range, parameter })),
    )
    .filter((value) => value.range[0] >= 0 && value.range[1] > value.range[0])
    .toSorted((left, right) => left.range[0] - right.range[0]);

/** The sentence of a Trigger, with each parameter that it shows as a value. */
export const sentenceParts = (trigger: TriggerView): ReadonlyArray<SentencePart> => {
  const sentence = describeTrigger(trigger);
  const values = placedValues(sentence, trigger);
  const partsAt = (value: PlacedValue, index: number): ReadonlyArray<SentencePart> => [
    { kind: "text", text: sentence.slice(values[index - 1]?.range[1] ?? 0, value.range[0]) },
    { kind: "value", text: sentence.slice(value.range[0], value.range[1]), parameter: value.parameter },
  ];
  const parts: ReadonlyArray<SentencePart> = [
    ...values.flatMap(partsAt),
    { kind: "text", text: sentence.slice(values.at(-1)?.range[1] ?? 0) },
  ];
  return parts.filter((part) => part.text !== "");
};

/** What follows the sentence: the filters, and who can start a Run. Empty: nothing. */
export const conditionsPhrase = (trigger: TriggerView) =>
  [...trigger.filters.map((key) => filterPhrase(trigger, key)), startedByPhrase(trigger)]
    .flatMap((phrase) => (phrase === "" ? [] : [`, and ${phrase}`]))
    .join("");

const eachDay = [0, 1, 2, 3, 4, 5, 6];

/** The days of a schedule Trigger, from 0 for Sunday. A Trigger that names no day has each day. */
export const weekdaysOf = (trigger: TriggerView): ReadonlyArray<number> => {
  const value = trigger.parameters.weekdays;
  const days = Array.isArray(value) ? value.filter(Predicate.isNumber) : [];
  return days.length === 0 ? eachDay : days;
};

export const isChain = (trigger: TriggerView) => trigger.when === chainTrigger;

export const chainEndWords = (trigger: TriggerView) => (trigger.result === "failure" ? "failed" : "ended");

const matchWords = (trigger: TriggerView) =>
  listWords(Object.entries(trigger.where).map(([field, value]) => `${field} is ${value}`));

/** A Trigger as one sentence with no control, for a Trigger that the chat agent removed. */
export const plainSentence = (trigger: TriggerView) => {
  if (!isChain(trigger)) return `${describeTrigger(trigger)}${conditionsPhrase(trigger)}.`;
  const start = `A Run of ${trigger.workflow ?? "a Workflow"} ${chainEndWords(trigger)}`;
  const match = matchWords(trigger);
  return match === "" ? `${start}.` : `${start}, when ${match}.`;
};
