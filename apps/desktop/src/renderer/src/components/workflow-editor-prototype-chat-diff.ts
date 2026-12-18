// PROTOTYPE — throwaway. The line diff of two revisions of a Workflow document, for the card of a
// `workflows` replace in a chat thread (wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files.

export interface DiffLine {
  readonly kind: "same" | "removed" | "added";
  readonly text: string;
  /** The line in the revision that has it, from 1: the old one for a removed line, else the new one. */
  readonly line: number;
}

const linesOf = (text: string) => text.replace(/\n$/, "").split("\n");

/** `lengths[i][j]` is the number of lines that `before` from `i` and `after` from `j` share, in order. */
function sharedLengths(before: ReadonlyArray<string>, after: ReadonlyArray<string>) {
  const lengths = Array.from({ length: before.length + 1 }, () =>
    Array.from({ length: after.length + 1 }, () => 0),
  );
  for (const i of Array.from(before.keys()).reverse()) {
    for (const j of Array.from(after.keys()).reverse()) {
      const row = lengths[i];
      const below = lengths[i + 1];
      if (row === undefined || below === undefined) continue;
      row[j] = before[i] === after[j] ? (below[j + 1] ?? 0) + 1 : Math.max(below[j] ?? 0, row[j + 1] ?? 0);
    }
  }
  return lengths;
}

interface Walk {
  readonly before: ReadonlyArray<string>;
  readonly after: ReadonlyArray<string>;
  readonly lengths: ReadonlyArray<ReadonlyArray<number>>;
}

const removedFrom = (lines: ReadonlyArray<string>, from: number): ReadonlyArray<DiffLine> =>
  lines.slice(from).map((text, offset) => ({ kind: "removed", text, line: from + offset + 1 }));

const addedFrom = (lines: ReadonlyArray<string>, from: number): ReadonlyArray<DiffLine> =>
  lines.slice(from).map((text, offset) => ({ kind: "added", text, line: from + offset + 1 }));

function walk(state: Walk, i: number, j: number): ReadonlyArray<DiffLine> {
  const { before, after, lengths } = state;
  const old = before[i];
  const next = after[j];
  if (old === undefined) return addedFrom(after, j);
  if (next === undefined) return removedFrom(before, i);
  if (old === next) return [{ kind: "same", text: next, line: j + 1 }, ...walk(state, i + 1, j + 1)];
  const withoutOld = lengths[i + 1]?.[j] ?? 0;
  const withoutNext = lengths[i]?.[j + 1] ?? 0;
  if (withoutOld >= withoutNext)
    return [{ kind: "removed", text: old, line: i + 1 }, ...walk(state, i + 1, j)];
  return [{ kind: "added", text: next, line: j + 1 }, ...walk(state, i, j + 1)];
}

/** Each line of the two texts, in the order of the new text: the same, removed, or added. */
export function lineDiff(beforeText: string, afterText: string) {
  const before = linesOf(beforeText);
  const after = linesOf(afterText);
  return walk({ before, after, lengths: sharedLengths(before, after) }, 0, 0);
}

/** The changed lines with `context` lines around them. Two changes that are far apart are two hunks. */
export function diffHunks(lines: ReadonlyArray<DiffLine>, context: number) {
  const changed = lines.flatMap((line, index) => (line.kind === "same" ? [] : [index]));
  const shown = lines.map((_, index) => changed.some((at) => Math.abs(at - index) <= context));
  const hunks: Array<Array<DiffLine>> = [];
  for (const [index, line] of lines.entries()) {
    if (shown[index] !== true) continue;
    const last = hunks.at(-1);
    if (last !== undefined && shown[index - 1] === true) last.push(line);
    else hunks.push([line]);
  }
  return hunks;
}

export const diffCounts = (lines: ReadonlyArray<DiffLine>) => ({
  added: lines.filter((line) => line.kind === "added").length,
  removed: lines.filter((line) => line.kind === "removed").length,
});
