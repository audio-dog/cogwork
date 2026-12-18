// PROTOTYPE — throwaway. The syntax colour of the rows of variant B of the Workflow editor
// prototype (wayfinder ticket #1536), as CSS highlights.
//
// A row must wrap where the text field wraps. A browser measures each inline element by itself and
// rounds its width up, so a line of coloured `span` elements can be a part of a pixel wider than
// the same line in the text field, and it then wraps one word earlier. A CSS highlight is only
// paint: the text of a row stays one text node, and its colour comes from ranges into that node.
//
// Delete this file with the other workflow-editor-prototype files.

import type { Token, TokenKind } from "./workflow-editor-prototype-variant-b-syntax";

const paintedKinds: ReadonlyArray<TokenKind> = [
  "fence",
  "key",
  "punctuation",
  "text",
  "comment",
  "dash",
  "heading",
  "code",
  "tool",
  "skill",
  "server",
];

/** The name of the highlight of a token kind, for `::highlight()` in the style sheet. */
const highlightOf = (kind: TokenKind) => `wfb-${kind}`;

interface PaintedToken {
  readonly kind: TokenKind;
  readonly range: Range;
}

const isText = (node: ChildNode): node is Text => node.nodeType === Node.TEXT_NODE;

const rangeIn = (node: Text, start: number, end: number) => {
  const range = new Range();
  range.setStart(node, Math.min(start, node.length));
  range.setEnd(node, Math.min(end, node.length));
  return range;
};

const startsOf = (tokens: ReadonlyArray<Token>) =>
  tokens.map((_, index) => tokens.slice(0, index).reduce((sum, before) => sum + before.text.length, 0));

/** The ranges of the tokens of one row. The text of a row is its one text node. */
const paintedTokensOf = (row: Element, tokens: ReadonlyArray<Token>): ReadonlyArray<PaintedToken> => {
  const node = Array.from(row.childNodes).find(isText);
  if (node === undefined) return [];
  const starts = startsOf(tokens);
  return tokens.flatMap((token, index) =>
    token.kind === "plain"
      ? []
      : [{ kind: token.kind, range: rangeIn(node, starts[index], starts[index] + token.text.length) }],
  );
};

/** A browser with no CSS highlights shows the text with no syntax colour. */
const registryOf = () => ("CSS" in globalThis && "Highlight" in globalThis ? CSS.highlights : undefined);

/**
 * Sets the highlights of the rows. `lines` has the tokens of each row, in the order of the rows.
 * With no element, the highlights go.
 */
export const paintSyntax = (rows: Element | null, lines: ReadonlyArray<ReadonlyArray<Token>>) => {
  const registry = registryOf();
  if (registry === undefined) return;
  const painted = Array.from(rows?.children ?? []).flatMap((row, index) =>
    paintedTokensOf(row, lines[index] ?? []),
  );
  for (const kind of paintedKinds) {
    const ranges = painted.flatMap((token) => (token.kind === kind ? [token.range] : []));
    if (ranges.length === 0) registry.delete(highlightOf(kind));
    else registry.set(highlightOf(kind), new Highlight(...ranges));
  }
};
