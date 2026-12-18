// PROTOTYPE — throwaway. The comparison of two lists for variant C of the Workflow editor
// (wayfinder ticket #1536): which items stay, go, come, or change, and the words of a text that
// changed. Delete this file with the other workflow-editor-prototype files.

export type DiffOp<Item> =
  | { readonly kind: "same"; readonly before: Item; readonly after: Item }
  | { readonly kind: "removed"; readonly before: Item }
  | { readonly kind: "added"; readonly after: Item };

/** A `changed` row is an item that went and an item that came in its place, and that are alike. */
export type DiffRow<Item> =
  | DiffOp<Item>
  | { readonly kind: "changed"; readonly before: Item; readonly after: Item };

export interface Sequences<Item> {
  readonly before: ReadonlyArray<Item>;
  readonly after: ReadonlyArray<Item>;
  readonly same: (before: Item, after: Item) => boolean;
}

// The comparison keeps a number for each pair of items. Above this count, all items go and come.
const maxPairs = 400_000;

const indexesFromEnd = (length: number) => Array.from({ length }, (_, index) => length - 1 - index);

/** For each pair of places, the length of the longest list that the two tails share. */
const sharedLengths = <Item>({ before, after, same }: Sequences<Item>) => {
  const lengths = Array.from({ length: before.length + 1 }, () =>
    Array.from({ length: after.length + 1 }, () => 0),
  );
  for (const i of indexesFromEnd(before.length)) {
    for (const j of indexesFromEnd(after.length)) {
      lengths[i][j] = same(before[i], after[j])
        ? lengths[i + 1][j + 1] + 1
        : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  return lengths;
};

interface Walk<Item> {
  readonly sequences: Sequences<Item>;
  readonly lengths: ReadonlyArray<ReadonlyArray<number>>;
  readonly ops: Array<DiffOp<Item>>;
}

const walk = <Item>(input: Walk<Item>, i: number, j: number): void => {
  const { before, after, same } = input.sequences;
  if (i === before.length && j === after.length) return;
  if (i < before.length && j < after.length && same(before[i], after[j])) {
    input.ops.push({ kind: "same", before: before[i], after: after[j] });
    return walk(input, i + 1, j + 1);
  }
  if (j === after.length || (i < before.length && input.lengths[i + 1][j] >= input.lengths[i][j + 1])) {
    input.ops.push({ kind: "removed", before: before[i] });
    return walk(input, i + 1, j);
  }
  input.ops.push({ kind: "added", after: after[j] });
  return walk(input, i, j + 1);
};

const allReplaced = <Item>({ before, after }: Sequences<Item>): ReadonlyArray<DiffOp<Item>> => [
  ...before.map((item) => ({ kind: "removed" as const, before: item })),
  ...after.map((item) => ({ kind: "added" as const, after: item })),
];

/** The items of two lists in one order: each one stays, goes, or comes. */
export const diffSequence = <Item>(sequences: Sequences<Item>): ReadonlyArray<DiffOp<Item>> => {
  if (sequences.before.length * sequences.after.length > maxPairs) return allReplaced(sequences);
  const ops: Array<DiffOp<Item>> = [];
  walk({ sequences, lengths: sharedLengths(sequences), ops }, 0, 0);
  return ops;
};

interface Hunk<Item> {
  readonly kind: "hunk";
  readonly removed: Array<Item>;
  readonly added: Array<Item>;
}

type Segment<Item> = Extract<DiffOp<Item>, { kind: "same" }> | Hunk<Item>;

const openHunk = <Item>(segments: Array<Segment<Item>>) => {
  const hunk: Hunk<Item> = { kind: "hunk", removed: [], added: [] };
  segments.push(hunk);
  return hunk;
};

/** The items that go and come between two items that stay are one hunk. */
const segmentsOf = <Item>(ops: ReadonlyArray<DiffOp<Item>>) => {
  const segments: Array<Segment<Item>> = [];
  for (const op of ops) {
    if (op.kind === "same") {
      segments.push(op);
      continue;
    }
    const last = segments.at(-1);
    const hunk = last?.kind === "hunk" ? last : openHunk(segments);
    if (op.kind === "removed") {
      hunk.removed.push(op.before);
      continue;
    }
    hunk.added.push(op.after);
  }
  return segments;
};

type Alike<Item> = (before: Item, after: Item) => boolean;

const pairRows = <Item>(before: Item, after: Item, alike: Alike<Item>): ReadonlyArray<DiffRow<Item>> =>
  alike(before, after)
    ? [{ kind: "changed", before, after }]
    : [
        { kind: "removed", before },
        { kind: "added", after },
      ];

const hunkRows = <Item>(hunk: Hunk<Item>, alike: Alike<Item>): ReadonlyArray<DiffRow<Item>> => {
  const paired = Math.min(hunk.removed.length, hunk.added.length);
  return [
    ...hunk.removed.slice(0, paired).flatMap((before, index) => pairRows(before, hunk.added[index], alike)),
    ...hunk.removed.slice(paired).map((before) => ({ kind: "removed" as const, before })),
    ...hunk.added.slice(paired).map((after) => ({ kind: "added" as const, after })),
  ];
};

/**
 * The rows of a page part: an item that went and the item that came in its place are one row with
 * the two, when `alike` says that the second is a change of the first.
 */
export const diffRows = <Item>(
  sequences: Sequences<Item>,
  alike: Alike<Item>,
): ReadonlyArray<DiffRow<Item>> =>
  segmentsOf(diffSequence(sequences)).flatMap((segment) =>
    segment.kind === "same" ? [segment] : hunkRows(segment, alike),
  );

// A code span with the punctuation after it is one word, so a change never cuts a span.
const wordPattern = /`[^`\n]+`\S*\s*|\S+\s*/g;

const wordsOf = (text: string): ReadonlyArray<string> => text.match(wordPattern) ?? [];

const sameWord = (before: string, after: string) => before.trim() === after.trim();

export interface TextRun {
  readonly kind: "same" | "removed" | "added";
  readonly text: string;
}

interface OpenRun {
  readonly kind: TextRun["kind"];
  readonly words: Array<string>;
}

/** A text that changed, as runs of words that stay, go and come. */
export const wordRuns = (before: string, after: string): ReadonlyArray<TextRun> => {
  const runs: Array<OpenRun> = [];
  for (const op of diffSequence({ before: wordsOf(before), after: wordsOf(after), same: sameWord })) {
    const word = op.kind === "removed" ? op.before : op.after;
    const last = runs.at(-1);
    if (last?.kind === op.kind) {
      last.words.push(word);
      continue;
    }
    runs.push({ kind: op.kind, words: [word] });
  }
  return runs.map((run) => ({ kind: run.kind, text: run.words.join("") }));
};

// Below this part of shared words, a text that came is a new text, not a change of the old one.
const alikeShare = 0.35;

/** Two texts share enough words that the second reads as a change of the first. */
export const alikeTexts = (before: string, after: string) => {
  const sequences = { before: wordsOf(before), after: wordsOf(after), same: sameWord };
  const shared = diffSequence(sequences).filter((op) => op.kind === "same").length;
  return shared >= alikeShare * Math.max(sequences.before.length, sequences.after.length, 1);
};
