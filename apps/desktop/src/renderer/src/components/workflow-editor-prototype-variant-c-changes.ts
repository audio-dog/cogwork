// PROTOTYPE — throwaway. What differs between two revisions of a Workflow document, for each part
// of the reading view of variant C of the Workflow editor (wayfinder ticket #1536). Delete this
// file with the other workflow-editor-prototype files.

import { describeTrigger } from "./workflow-editor-prototype-document-check";
import type { TriggerView, WorkflowView } from "./workflow-editor-prototype-document-read";
import { alikeTexts, type DiffRow, diffRows, diffSequence } from "./workflow-editor-prototype-variant-c-diff";
import {
  type ResultField,
  resultFields,
  type SettingKey,
  settingWords,
  startedByPhrase,
} from "./workflow-editor-prototype-variant-c-words";

/** A Trigger with its place in the list of its own document, which is its name in a path. */
export interface PlacedTrigger {
  readonly trigger: TriggerView;
  readonly index: number;
}

const placed = (view: WorkflowView): ReadonlyArray<PlacedTrigger> =>
  view.triggers.map((trigger, index) => ({ trigger, index }));

const triggerText = (trigger: TriggerView) =>
  [describeTrigger(trigger), trigger.filters.join(","), startedByPhrase(trigger)].join("|");

/** The Triggers of the page. With no earlier revision, each one stays. */
export const triggerRows = (previous: WorkflowView | null, current: WorkflowView) =>
  diffRows(
    {
      before: placed(previous ?? current),
      after: placed(current),
      same: (before, after) => triggerText(before.trigger) === triggerText(after.trigger),
    },
    (before, after) => before.trigger.when === after.trigger.when,
  );

export const requirementRows = (previous: WorkflowView | null, current: WorkflowView) =>
  diffRows(
    {
      before: (previous ?? current).requires,
      after: current.requires,
      same: (before, after) => before === after,
    },
    () => false,
  );

export const resultRows = (previous: WorkflowView | null, current: WorkflowView) =>
  diffRows<ResultField>(
    {
      before: resultFields(previous ?? current),
      after: resultFields(current),
      same: (before, after) => before.name === after.name && before.words === after.words,
    },
    (before, after) => before.name === after.name,
  );

export interface InstructionBlock {
  readonly kind: "paragraph" | "item" | "heading";
  readonly text: string;
}

const itemMark = /^[ \t]*(?:[-*]|\d{1,3}[.)])[ \t]+/;
const headingMark = /^#{1,6}[ \t]+/;

const oneLine = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .join(" ")
    .trim();

const blockOf = (segment: string): InstructionBlock => {
  const item = itemMark.exec(segment);
  if (item) return { kind: "item", text: oneLine(segment.slice(item[0].length)) };
  const heading = headingMark.exec(segment);
  if (heading) return { kind: "heading", text: oneLine(segment.slice(heading[0].length)) };
  return { kind: "paragraph", text: oneLine(segment) };
};

const blocksOfChunk = (chunk: string) =>
  chunk.trim() === "" ? [] : chunk.split(/\n(?=[ \t]*(?:[-*]|\d{1,3}[.)])[ \t])/).map(blockOf);

/** The instructions as the blocks that a person reads: paragraphs, list items and headings. */
export const instructionBlocks = (body: string): ReadonlyArray<InstructionBlock> =>
  body.split(/\n[ \t]*\n/).flatMap(blocksOfChunk);

export const instructionRows = (previous: WorkflowView | null, current: WorkflowView) =>
  diffRows<InstructionBlock>(
    {
      before: instructionBlocks((previous ?? current).body),
      after: instructionBlocks(current.body),
      same: (before, after) => before.kind === after.kind && before.text === after.text,
    },
    (before, after) => before.kind === after.kind && alikeTexts(before.text, after.text),
  );

/** `null`: the page shows no change for this setting. Else the words of the earlier revision. */
export const earlierWords = (previous: WorkflowView | null, current: WorkflowView, key: SettingKey) => {
  if (previous === null) return null;
  const earlier = settingWords(previous)[key];
  return earlier === settingWords(current)[key] ? null : earlier;
};

const settingKeys: ReadonlyArray<SettingKey> = [
  "name",
  "form",
  "harness",
  "model",
  "worksIn",
  "projects",
  "permissionMode",
  "timeLimit",
  "runsPerItem",
  "planMode",
  "sendsTo",
  "newSession",
];

const changedRows = <Item>(rows: ReadonlyArray<DiffRow<Item>>) =>
  rows.filter((row) => row.kind !== "same").length;

/** How many parts of the page differ between the two revisions. */
export const changeCount = (previous: WorkflowView, current: WorkflowView) =>
  settingKeys.filter((key) => earlierWords(previous, current, key) !== null).length +
  changedRows(triggerRows(previous, current)) +
  changedRows(requirementRows(previous, current)) +
  changedRows(resultRows(previous, current)) +
  changedRows(instructionRows(previous, current));

export type TextLine =
  | { readonly kind: "same" | "added"; readonly text: string; readonly number: number }
  | { readonly kind: "removed"; readonly text: string };

const linesOf = (text: string) => text.replace(/\n$/, "").split("\n");

/** The lines of the whole text, with the lines of the earlier revision that went. */
export const textLines = (previousText: string | null, text: string): ReadonlyArray<TextLine> => {
  const ops = diffSequence({
    before: linesOf(previousText ?? text),
    after: linesOf(text),
    same: (before, after) => before === after,
  });
  const numbered = ops.filter((op) => op.kind !== "removed");
  return ops.map((op) =>
    op.kind === "removed"
      ? { kind: "removed", text: op.before }
      : { kind: op.kind, text: op.after, number: numbered.indexOf(op) + 1 },
  );
};
