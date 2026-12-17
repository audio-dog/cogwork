// PROTOTYPE — throwaway. The line arithmetic of variant B of the Workflow editor prototype
// (wayfinder ticket #1536): the place of an offset, and the line diff of two texts for the fade of
// a form write, the marks of an agent change, and the comparison of two revisions. Delete this file
// with the other workflow-editor-prototype files.

import * as Arr from "effect/Array";
import * as Option from "effect/Option";

export const linesOf = (text: string) => text.split("\n");

export interface TextPosition {
  /** From 1. */
  readonly line: number;
  /** From 1. */
  readonly column: number;
}

export const positionOf = (text: string, offset: number): TextPosition => {
  const before = linesOf(text.slice(0, offset));
  return { line: before.length, column: (before.at(-1)?.length ?? 0) + 1 };
};

/** The offset of the first character of a line. A line after the last one is the end of the text. */
export const offsetOfLine = (text: string, line: number) => {
  const before = linesOf(text).slice(0, Math.max(0, line - 1));
  const offset = before.reduce((sum, current) => sum + current.length + 1, 0);
  return Math.min(offset, text.length);
};

export const lineStartOf = (text: string, offset: number) => text.lastIndexOf("\n", offset - 1) + 1;

export const lineEndOf = (text: string, offset: number) => {
  const end = text.indexOf("\n", offset);
  return end === -1 ? text.length : end;
};

export interface DiffRow {
  readonly change: "same" | "added" | "removed";
  readonly text: string;
  /** The index in the first text, from 0. For an added line: the index at which it is not. */
  readonly before: number;
  /** The index in the second text, from 0. For a removed line: the index at which it is not. */
  readonly after: number;
}

interface Cursor {
  readonly before: number;
  readonly after: number;
}

interface Comparison {
  readonly before: ReadonlyArray<string>;
  readonly after: ReadonlyArray<string>;
  /** `lengths[i][j]`: the longest common list of lines of `before` from `i` and `after` from `j`. */
  readonly lengths: ReadonlyArray<ReadonlyArray<number>>;
}

const descending = (count: number) => Array.from({ length: count }, (_, index) => count - 1 - index);

const commonLengths = (before: ReadonlyArray<string>, after: ReadonlyArray<string>) => {
  const lengths = Array.from({ length: before.length + 1 }, () =>
    Array.from({ length: after.length + 1 }, () => 0),
  );
  for (const i of descending(before.length)) {
    for (const j of descending(after.length)) {
      lengths[i][j] =
        before[i] === after[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  return lengths;
};

function nextRow(
  { before, after, lengths }: Comparison,
  cursor: Cursor,
): Option.Option<readonly [DiffRow, Cursor]> {
  const i = cursor.before;
  const j = cursor.after;
  if (i >= before.length && j >= after.length) return Option.none();
  if (i < before.length && j < after.length && before[i] === after[j]) {
    return Option.some([
      { change: "same", text: before[i], before: i, after: j },
      { before: i + 1, after: j + 1 },
    ]);
  }
  const takesAfter = j < after.length && (i >= before.length || lengths[i][j + 1] >= lengths[i + 1][j]);
  if (takesAfter) {
    return Option.some([
      { change: "added", text: after[j], before: i, after: j },
      { before: i, after: j + 1 },
    ]);
  }
  return Option.some([
    { change: "removed", text: before[i], before: i, after: j },
    { before: i + 1, after: j },
  ]);
}

const rowsOf = (before: ReadonlyArray<string>, after: ReadonlyArray<string>) => {
  const comparison = { before, after, lengths: commonLengths(before, after) };
  return Arr.unfold({ before: 0, after: 0 }, (cursor: Cursor) => nextRow(comparison, cursor));
};

const firstDifference = (before: ReadonlyArray<string>, after: ReadonlyArray<string>) => {
  const limit = Math.min(before.length, after.length);
  const index = before.slice(0, limit).findIndex((line, at) => line !== after[at]);
  return index === -1 ? limit : index;
};

const moved = (row: DiffRow, by: Cursor): DiffRow => ({
  change: row.change,
  text: row.text,
  before: row.before + by.before,
  after: row.after + by.after,
});

const sameRow = (text: string, before: number, after: number): DiffRow => ({
  change: "same",
  text,
  before,
  after,
});

/** The lines of two texts, in order: each one is in the two texts, only in the first, or only in the second. */
export const diffLines = (beforeText: string, afterText: string): ReadonlyArray<DiffRow> => {
  const before = linesOf(beforeText);
  const after = linesOf(afterText);
  const head = firstDifference(before, after);
  const tail = firstDifference(before.slice(head).toReversed(), after.slice(head).toReversed());
  const beforeEnd = before.length - tail;
  const afterEnd = after.length - tail;
  const middle = rowsOf(before.slice(head, beforeEnd), after.slice(head, afterEnd));
  return [
    ...before.slice(0, head).map((text, index) => sameRow(text, index, index)),
    ...middle.map((row) => moved(row, { before: head, after: head })),
    ...before.slice(beforeEnd).map((text, index) => sameRow(text, beforeEnd + index, afterEnd + index)),
  ];
};

type DiffGroup = ReadonlyArray<DiffRow>;

const takeGroup = (rows: Arr.NonEmptyReadonlyArray<DiffRow>): readonly [DiffGroup, DiffGroup] => {
  const same = rows[0].change === "same";
  const end = rows.findIndex((row) => (row.change === "same") !== same);
  return end === -1 ? [rows, []] : [rows.slice(0, end), rows.slice(end)];
};

/** The rows in groups: a group of lines that are the same, then a group of lines that are different. */
const groupsOf = (rows: ReadonlyArray<DiffRow>): ReadonlyArray<DiffGroup> => Arr.chop(rows, takeGroup);

const isChange = (group: DiffGroup) => group[0]?.change !== "same";

export type LineChange = "added" | "changed";

export interface LineChanges {
  /** The lines of the second text that the first text does not have, by their line from 1. */
  readonly changed: ReadonlyMap<number, LineChange>;
  /** The lines of the second text, from 1, before which the first text has lines that went. */
  readonly cuts: ReadonlyArray<number>;
}

const changedEntries = (group: DiffGroup): ReadonlyArray<readonly [number, LineChange]> => {
  const removed = group.filter((row) => row.change === "removed").length;
  return group
    .filter((row) => row.change === "added")
    .map((row, index) => [row.after + 1, index < removed ? "changed" : "added"]);
};

const cutOf = (group: DiffGroup): ReadonlyArray<number> =>
  group.every((row) => row.change === "removed") ? [group[0].after + 1] : [];

export const lineChangesOf = (rows: ReadonlyArray<DiffRow>): LineChanges => {
  const groups = groupsOf(rows).filter(isChange);
  return { changed: new Map(groups.flatMap(changedEntries)), cuts: groups.flatMap(cutOf) };
};

export const lineChangesBetween = (beforeText: string, afterText: string) =>
  lineChangesOf(diffLines(beforeText, afterText));

export interface CompareRow {
  /** The line of the first text. `null`: the first text has no line at this place. */
  readonly left: DiffRow | null;
  readonly right: DiffRow | null;
  readonly different: boolean;
}

const pairedRows = (group: DiffGroup): ReadonlyArray<CompareRow> => {
  const removed = group.filter((row) => row.change === "removed");
  const added = group.filter((row) => row.change === "added");
  return Array.from({ length: Math.max(removed.length, added.length) }, (_, index) => ({
    left: removed[index] ?? null,
    right: added[index] ?? null,
    different: true,
  }));
};

const compareRowsOf = (group: DiffGroup): ReadonlyArray<CompareRow> =>
  isChange(group) ? pairedRows(group) : group.map((row) => ({ left: row, right: row, different: false }));

/** Two texts side by side: a line that is only in one text has an empty place in the other. */
export const compareRows = (leftText: string, rightText: string): ReadonlyArray<CompareRow> =>
  groupsOf(diffLines(leftText, rightText)).flatMap(compareRowsOf);
