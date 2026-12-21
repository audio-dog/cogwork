// PROTOTYPE — throwaway. The edits that a key makes in the text column of variant B of the Workflow
// editor prototype (wayfinder ticket #1536): Tab and Shift+Tab move the lines of the selection by
// two spaces, and Enter keeps the indent of the line. Delete this file with the other
// workflow-editor-prototype files.

import type { TextSelection } from "../store/workflow-editor-prototype-variant-b";
import { bodyStartOf } from "./workflow-editor-prototype-variant-b-completion";
import { lineEndOf, lineStartOf } from "./workflow-editor-prototype-variant-b-lines";

/** A text after an edit, with the selection that the text field gets. */
export interface TextEdit {
  readonly text: string;
  readonly selection: TextSelection;
}

const indent = "  ";

/** The text with `inserted` in place of the selection, and the caret after it. */
export const replaceSelection = (text: string, selection: TextSelection, inserted: string): TextEdit => {
  const caret = selection.start + inserted.length;
  return {
    text: text.slice(0, selection.start) + inserted + text.slice(selection.end),
    selection: { start: caret, end: caret },
  };
};

/** The text with a different text from `start` to `end`. The selection is the caller's. */
export const replaceRange = (text: string, range: TextSelection, inserted: string) =>
  text.slice(0, range.start) + inserted + text.slice(range.end);

interface LineBlock {
  readonly start: number;
  readonly end: number;
  readonly lines: ReadonlyArray<string>;
}

/** The full lines that the selection touches. */
const blockOf = (text: string, selection: TextSelection): LineBlock => {
  const start = lineStartOf(text, selection.start);
  const end = lineEndOf(text, selection.end);
  return { start, end, lines: text.slice(start, end).split("\n") };
};

const withBlock = (text: string, block: LineBlock, lines: ReadonlyArray<string>) =>
  text.slice(0, block.start) + lines.join("\n") + text.slice(block.end);

/** Tab: two spaces at the caret, or two spaces before each line of a selection of more than one line. */
export const indentEdit = (text: string, selection: TextSelection): TextEdit => {
  const block = blockOf(text, selection);
  if (block.lines.length === 1) return replaceSelection(text, selection, indent);
  return {
    text: withBlock(
      text,
      block,
      block.lines.map((line) => indent + line),
    ),
    selection: {
      start: selection.start + indent.length,
      end: selection.end + indent.length * block.lines.length,
    },
  };
};

const leadingSpaces = (line: string) => /^ {0,2}/.exec(line)?.[0].length ?? 0;

/** Shift+Tab: two spaces less before each line of the selection. */
export const outdentEdit = (text: string, selection: TextSelection): TextEdit => {
  const block = blockOf(text, selection);
  const removed = block.lines.map(leadingSpaces);
  const total = removed.reduce((sum, count) => sum + count, 0);
  return {
    text: withBlock(
      text,
      block,
      block.lines.map((line, index) => line.slice(removed[index])),
    ),
    selection: {
      start: Math.max(block.start, selection.start - removed[0]),
      end: Math.max(block.start, selection.end - total),
    },
  };
};

/** In the front matter, the line after a key with no value, or after a list item, is one step in. */
const stepIn = (lineBefore: string, inFrontMatter: boolean) => {
  if (!inFrontMatter) return "";
  return /:\s*$/.test(lineBefore) || /^\s*- /.test(lineBefore) ? indent : "";
};

/** Enter: a new line with the indent of the line of the caret. */
export const newLineEdit = (text: string, selection: TextSelection): TextEdit => {
  const lineBefore = text.slice(lineStartOf(text, selection.start), selection.start);
  const leading = /^[ \t]*/.exec(lineBefore)?.[0] ?? "";
  const more = lineBefore.trim() === "" ? "" : stepIn(lineBefore, selection.start < bodyStartOf(text));
  return replaceSelection(text, selection, `\n${leading}${more}`);
};
