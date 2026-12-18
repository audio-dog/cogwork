// PROTOTYPE — throwaway. The parse side of the Markdown of the chat home layout prototype (wayfinder
// ticket #1535): the streamed-block split after `markdownStreamBlocks.ts` of t3code, the syntax that
// TanStack Markdown does not read (math, `<details>`, `★ Insight`, autolinks, `thread:` links,
// `data:` images), and the
// table serializers after `markdown-clipboard.ts` of t3code.
// Delete this file with the other layout-prototype files.

import type {
  ComponentNode,
  InlineNode,
  MarkdownDocument,
  MarkdownExtension,
  TableNode,
} from "@tanstack/markdown";
import { streamingMarkdownExtension } from "@tanstack/markdown/extensions/streaming";
import { parseMarkdown } from "@tanstack/markdown/parser";

/** Starts the value of an inline code node that holds `$…$` math, so emphasis never parses inside it. */
export const inlineMathMark = "\uE000";
/**
 * The parser drops every `data:` URL, and `features/safe-href.ts` must keep dropping them from
 * links. An image keeps its `data:` source under this fragment prefix instead.
 */
export const imageSourcePrefix = "#md-image:";
/** The parser drops unknown schemes, so `thread:<id>` travels as this fragment. */
export const threadHrefPrefix = "#thread:";

const fencePattern = /^ {0,3}(`{3,}(?![^`\n]*`)|~{3,})/;
const blankLinePattern = /^[ \t]*$/;
// After a blank line these still continue the previous block: a list item or indented content.
const continuationPattern = /^(?:[ \t]|(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$))/;
// Footnotes and link definitions apply across the whole text.
const documentWidePattern = /\[\^|^[ \t]*\[[^\]]+\]:/m;
const mathOpenPattern = /^ {0,3}\$\$/;
const detailsOpenPattern = /<details[\s>]/gi;
const detailsClosePattern = /<\/details>/gi;
const dataImagePattern = /!\[[^\]]*\]\(data:/;
const inlineMathPattern = /(?<![\\$\w])\$(?![\s$])([^$\n`]+?)(?<!\s)\$(?![\w$])/g;

interface FenceState {
  readonly fence: string | undefined;
  readonly math: boolean;
}

const closesFence = (fence: string, line: string) => {
  const opener = fencePattern.exec(line)?.[1];
  return (
    opener !== undefined &&
    opener[0] === fence[0] &&
    opener.length >= fence.length &&
    blankLinePattern.test(line.slice(line.indexOf(opener) + opener.length))
  );
};

const opensMath = (line: string) => mathOpenPattern.test(line) && !/\$\$\s*$/.test(line.trim().slice(2));

/** The fence and `$$` state after a line, and whether the line itself is prose. */
interface FenceStep {
  readonly state: FenceState;
  readonly prose: boolean;
}

function stepFences(state: FenceState, line: string): FenceStep {
  if (state.fence !== undefined) {
    return {
      state: { fence: closesFence(state.fence, line) ? undefined : state.fence, math: false },
      prose: false,
    };
  }
  if (state.math) return { state: { fence: undefined, math: !/\$\$\s*$/.test(line) }, prose: false };
  const opener = fencePattern.exec(line)?.[1];
  if (opener !== undefined) return { state: { fence: opener, math: false }, prose: false };
  if (opensMath(line)) return { state: { fence: undefined, math: true }, prose: false };
  return { state, prose: !mathOpenPattern.test(line) };
}

const delta = (char: string) => {
  if (char === "(") return 1;
  if (char === ")") return -1;
  return 0;
};

/** The index of the `)` that closes the destination starting at `from`, or -1. */
function closingParen(text: string, from: number) {
  let depth = 0;
  for (let index = from; index < text.length; index++) {
    depth += delta(text[index] ?? "");
    if (depth < 0) return index;
  }
  return -1;
}

const encodeSource = (url: string) => encodeURIComponent(url).replaceAll("(", "%28").replaceAll(")", "%29");

/** C16: an image `![alt](data:…)` keeps its source; its parentheses may nest, as in `hsl(…)`. */
function protectDataImages(line: string): string {
  const match = dataImagePattern.exec(line);
  if (!match) return line;
  const urlStart = match.index + match[0].length - "data:".length;
  const end = closingParen(line, urlStart);
  if (end === -1) return line;
  const url = line.slice(urlStart, end);
  return `${line.slice(0, urlStart)}${imageSourcePrefix}${encodeSource(url)}${protectDataImages(line.slice(end))}`;
}

const protectMathSegment = (segment: string, index: number) =>
  index % 2 === 1
    ? segment
    : segment.replace(inlineMathPattern, (_whole, tex: string) => `\`${inlineMathMark}${tex}\``);

/** C15: `$…$` becomes inline code with a mark; code spans keep their dollars. */
const protectInlineMath = (line: string) =>
  line.includes("$")
    ? line
        .split(/(`+[^`]*`+)/)
        .map(protectMathSegment)
        .join("")
    : line;

const protectProse = (line: string) =>
  protectInlineMath(protectDataImages(line).replaceAll("](thread:", `](${threadHrefPrefix}`));

/** Rewrites the syntax the parser would drop or misread, outside code fences and `$$` blocks. */
export function prepareMarkdown(text: string): string {
  const lines = text.split("\n");
  const prepared: string[] = [];
  let state: FenceState = { fence: undefined, math: false };
  for (const line of lines) {
    const step = stepFences(state, line);
    state = step.state;
    prepared.push(step.prose ? protectProse(line) : line);
  }
  return prepared.join("\n");
}

// Claude's insight fences: one callout from the opening line to a rule at the same indentation.
const insightOpenPattern = /^( {0,3})(`?)★ Insight[ \t]+─{3,}\2[ \t]*$/u;
const insightClosePattern = /^( {0,3})(`?)─{3,}\2[ \t]*$/u;

interface SplitState {
  readonly fences: FenceState;
  readonly details: number;
  readonly afterBlankLine: boolean;
  /** The indentation of the open insight block. */
  readonly insight: string | undefined;
}

const countMatches = (line: string, pattern: RegExp) => line.match(pattern)?.length ?? 0;

/** The split state after a line, and whether a new block starts at the line. */
interface SplitStep {
  readonly state: SplitState;
  readonly boundary: boolean;
}

function stepSplit(state: SplitState, line: string, first: boolean): SplitStep {
  const insideFence = state.fences.fence !== undefined || state.fences.math;
  const fences = stepFences(state.fences, line).state;
  if (insideFence) return { state: { ...state, fences, afterBlankLine: false }, boundary: false };
  if (state.insight !== undefined) {
    const closes = insightClosePattern.exec(line)?.[1] === state.insight;
    return { state: { ...state, fences, insight: closes ? undefined : state.insight }, boundary: false };
  }
  if (blankLinePattern.test(line)) return { state: { ...state, afterBlankLine: true }, boundary: false };
  const boundary = !first && state.afterBlankLine && state.details === 0 && !continuationPattern.test(line);
  const details = Math.max(
    0,
    state.details + countMatches(line, detailsOpenPattern) - countMatches(line, detailsClosePattern),
  );
  const insight = insightOpenPattern.exec(line)?.[1];
  return { state: { fences, details, afterBlankLine: false, insight }, boundary };
}

/**
 * C1: cuts Markdown at blank lines that close every open block, so each piece renders as it would
 * inside the whole text, and a streamed reply re-renders only its last piece. `undefined` when the
 * text uses syntax that ties blocks together.
 */
export function splitMarkdownBlocks(text: string): ReadonlyArray<string> | undefined {
  if (documentWidePattern.test(text)) return undefined;
  const starts: number[] = [0];
  let state: SplitState = {
    fences: { fence: undefined, math: false },
    details: 0,
    afterBlankLine: false,
    insight: undefined,
  };
  let offset = 0;
  for (const line of text.split("\n")) {
    const step = stepSplit(state, line, offset === 0);
    if (step.boundary) starts.push(offset);
    state = step.state;
    offset += line.length + 1;
  }
  return starts.map((start, index) => text.slice(start, starts[index + 1]));
}

const mathNode = (tex: string): ComponentNode => ({
  type: "component",
  name: "math",
  attributes: { tex: tex.trim() },
  children: [],
});

/** C15: a `$$ … $$` block. An unclosed block while streaming takes the rest of the text. */
const mathBlockExtension: MarkdownExtension = {
  name: "math-block",
  parseBlock(context) {
    const first = context.lines[context.index] ?? "";
    if (!mathOpenPattern.test(first)) return undefined;
    const rest = first.trim().slice(2);
    const single = /^(.*)\$\$\s*$/.exec(rest);
    if (single) {
      context.consume(1);
      return mathNode(single[1] ?? "");
    }
    const after = context.lines.slice(context.index + 1);
    const closing = after.findIndex((line) => /\$\$\s*$/.test(line));
    const body = closing === -1 ? after : after.slice(0, closing + 1);
    context.consume(body.length + 1);
    return mathNode([rest, ...body].join("\n").replace(/\$\$\s*$/, ""));
  },
};

const detailsDepthDelta = (line: string) =>
  countMatches(line, detailsOpenPattern) - countMatches(line, detailsClosePattern);

/** The index in `lines` of the line that closes the `<details>` opened at `from`, or -1. */
function closingDetails(lines: ReadonlyArray<string>, from: number) {
  let depth = 0;
  for (let index = from; index < lines.length; index++) {
    depth += detailsDepthDelta(lines[index] ?? "");
    if (depth <= 0) return index;
  }
  return -1;
}

const summaryPattern = /^\s*<summary>(.*?)<\/summary>\s*$/i;

/** C14: a `<details>` block with an optional `<summary>`, its body parsed as Markdown. */
const detailsExtension: MarkdownExtension = {
  name: "details",
  parseBlock(context) {
    const first = context.lines[context.index] ?? "";
    const opening = /^ {0,3}<details(\s+open)?\s*>\s*$/i.exec(first);
    if (!opening) return undefined;
    const closing = closingDetails(context.lines, context.index);
    const end = closing === -1 ? context.lines.length : closing;
    const body = context.lines.slice(context.index + 1, end);
    const summaryIndex = body.findIndex((line) => !blankLinePattern.test(line));
    const summary = summaryPattern.exec(body[summaryIndex] ?? "")?.[1]?.trim() ?? "";
    const content = summary ? body.filter((_, index) => index !== summaryIndex) : body;
    context.consume(end - context.index + (closing === -1 ? 0 : 1));
    return {
      type: "component",
      name: "details",
      attributes: { summary, open: opening[1] ? "true" : "false" },
      children: context.parseBlocks(content.join("\n")),
    };
  },
};

const quoteLinePattern = /^ {0,3}>\s?(.*)$/;
const alertOpenPattern = /^\[!([A-Za-z]+)\]\s*$/;

/**
 * C8: a quote ends at a blank line, as in GFM, so two alerts in a row stay two. TanStack's own
 * quote and callout parsers run on across a blank line into the next quote.
 */
const quoteExtension: MarkdownExtension = {
  name: "quote",
  parseBlock(context) {
    const after = context.lines.slice(context.index);
    const end = after.findIndex((line) => !quoteLinePattern.test(line));
    const body = (end === -1 ? after : after.slice(0, end)).map(
      (line) => quoteLinePattern.exec(line)?.[1] ?? "",
    );
    if (body.length === 0) return undefined;
    context.consume(body.length);
    const kind = alertOpenPattern.exec(body[0] ?? "")?.[1]?.toLowerCase();
    if (kind === undefined) return { type: "blockquote", children: context.parseBlocks(body.join("\n")) };
    return { type: "callout", kind, title: kind, children: context.parseBlocks(body.slice(1).join("\n")) };
  },
};

/** C8: Claude's `★ Insight ───` block, closed by a `───` rule; the end of the text closes it too. */
const insightExtension: MarkdownExtension = {
  name: "insight",
  parseBlock(context) {
    const indent = insightOpenPattern.exec(context.lines[context.index] ?? "")?.[1];
    if (indent === undefined) return undefined;
    const after = context.lines.slice(context.index + 1);
    const closing = after.findIndex((line) => insightClosePattern.exec(line)?.[1] === indent);
    const body = closing === -1 ? after : after.slice(0, closing);
    context.consume(body.length + 1 + (closing === -1 ? 0 : 1));
    return {
      type: "callout",
      kind: "insight",
      title: "Insight",
      children: context.parseBlocks(body.join("\n")),
    };
  },
};

const urlPattern = /<(https?:\/\/[^\s<>]+)>|https?:\/\/[^\s<]*[^\s<.,:;"'!?)\]*_~]/g;

function autolinkText(value: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let cursor = 0;
  for (const match of value.matchAll(urlPattern)) {
    const href = match[1] ?? match[0];
    nodes.push({ type: "text", value: value.slice(cursor, match.index) });
    nodes.push({ type: "link", href, children: [{ type: "text", value: href }] });
    cursor = match.index + match[0].length;
  }
  nodes.push({ type: "text", value: value.slice(cursor) });
  return nodes.filter((node) => node.type !== "text" || node.value !== "");
}

function autolinkNode(node: InlineNode): InlineNode[] {
  if (node.type === "text") return autolinkText(node.value);
  if (node.type === "strong" || node.type === "emphasis" || node.type === "strike") {
    return [{ ...node, children: node.children.flatMap(autolinkNode) }];
  }
  return [node];
}

/** C18: GFM autolinks, `<https://…>` and a bare `https://…` in prose, as t3code renders them. */
const autolinkExtension: MarkdownExtension = {
  name: "autolink",
  transformInline: (nodes) => nodes.flatMap(autolinkNode),
};

const blockExtensions = [
  insightExtension,
  quoteExtension,
  mathBlockExtension,
  detailsExtension,
  autolinkExtension,
];
const streamingExtensions = [...blockExtensions, streamingMarkdownExtension()];

export const parseMarkdownBlock = (text: string, streaming: boolean): MarkdownDocument =>
  parseMarkdown(text, { headingIds: false, extensions: streaming ? streamingExtensions : blockExtensions });

function inlineNodeText(node: InlineNode): string {
  if (node.type === "text") return node.value;
  if (node.type === "inlineCode") return node.value.replace(inlineMathMark, "");
  if (node.type === "image") return node.alt;
  if (node.type === "break") return "\n";
  if ("children" in node) return inlineText(node.children);
  return "";
}

export const inlineText = (nodes: ReadonlyArray<InlineNode>) => nodes.map(inlineNodeText).join("");

const fileExtensions = new Set([
  "c",
  "cjs",
  "cpp",
  "css",
  "go",
  "h",
  "html",
  "java",
  "js",
  "json",
  "jsonl",
  "jsx",
  "kt",
  "lock",
  "md",
  "mdc",
  "mdx",
  "mjs",
  "py",
  "rb",
  "rs",
  "scss",
  "sh",
  "sql",
  "svg",
  "swift",
  "toml",
  "ts",
  "tsx",
  "txt",
  "yaml",
  "yml",
]);
const pathPattern =
  /^(?:\.{0,2}\/)?(?:[\w@.-]+\/)*[\w@.-]*[\w@-]\.([A-Za-z][A-Za-z0-9]{0,7})(?::\d+(?::\d+)?)?$/;

/** C9: inline code that names a workspace file, such as `apps/web/src/Sidebar.tsx` or `README.md`. */
export function workspacePathOf(value: string): string | undefined {
  const match = pathPattern.exec(value.trim());
  if (!match) return undefined;
  const extension = match[1]?.toLowerCase() ?? "";
  return value.includes("/") || fileExtensions.has(extension) ? value.trim() : undefined;
}

const skillPattern = /(^|\s)\$([a-zA-Z][a-zA-Z0-9_-]*(?::[a-zA-Z0-9_-]+)*)(?=$|[\s.,;:!?)])/g;

export type TextSegment =
  | { readonly kind: "text"; readonly value: string }
  | { readonly kind: "skill"; readonly name: string };

/** C19: splits prose at each `$skill-name`. */
export function skillSegments(text: string): ReadonlyArray<TextSegment> {
  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(skillPattern)) {
    const start = match.index + (match[1]?.length ?? 0);
    segments.push({ kind: "text", value: text.slice(cursor, start) });
    segments.push({ kind: "skill", name: match[2] ?? "" });
    cursor = start + 1 + (match[2]?.length ?? 0);
  }
  segments.push({ kind: "text", value: text.slice(cursor) });
  return segments.filter((segment) => segment.kind === "skill" || segment.value !== "");
}

const fenceTitleAttributePattern = /(?:^|\s)(?:title|file(?:name)?)=(?:"([^"]+)"|'([^']+)'|(\S+))/i;
const fenceFileNamePattern = /^[\w@][\w@./-]*\.[A-Za-z0-9]+$/;

/** C7: the title of a fence, from `title=`, `file=`, or a file name in its info string. */
export function fenceTitleOf(meta: string | undefined): string | undefined {
  if (!meta) return undefined;
  const match = fenceTitleAttributePattern.exec(meta);
  const title = match?.[1] ?? match?.[2] ?? match?.[3];
  if (title) return title;
  return meta.split(/\s+/).find((candidate) => fenceFileNamePattern.test(candidate));
}

export interface TableText {
  readonly header: ReadonlyArray<string>;
  readonly rows: ReadonlyArray<ReadonlyArray<string>>;
  readonly align: TableNode["align"];
}

export const tableTextOf = (table: TableNode): TableText => ({
  header: table.header.map((cell) => inlineText(cell.children)),
  rows: table.rows.map((row) => row.map((cell) => inlineText(cell.children))),
  align: table.align,
});

const markdownCell = (value: string) => value.replaceAll("|", "\\|").replaceAll("\n", " ");

const alignRule = (align: TableNode["align"][number]) => {
  if (align === "center") return ":---:";
  if (align === "right") return "---:";
  if (align === "left") return ":---";
  return "---";
};

const markdownRow = (cells: ReadonlyArray<string>) => `| ${cells.map(markdownCell).join(" | ")} |`;

/** C14: "Copy as Markdown". */
export const tableToMarkdown = ({ header, rows, align }: TableText) =>
  [
    markdownRow(header),
    `| ${header.map((_, index) => alignRule(align[index])).join(" | ")} |`,
    ...rows.map(markdownRow),
  ].join("\n");

const csvCell = (value: string) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);

/** C14: "Copy as CSV". */
export const tableToCsv = ({ header, rows }: TableText) =>
  [header, ...rows].map((cells) => cells.map(csvCell).join(",")).join("\n");

const escapeHtml = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const htmlCells = (tag: "th" | "td", cells: ReadonlyArray<string>) =>
  cells.map((cell) => `<${tag}>${escapeHtml(cell)}</${tag}>`).join("");

/** C14: "Copy as HTML". */
export const tableToHtml = ({ header, rows }: TableText) =>
  `<table><thead><tr>${htmlCells("th", header)}</tr></thead><tbody>${rows.map((row) => `<tr>${htmlCells("td", row)}</tr>`).join("")}</tbody></table>`;

const padCell = (value: string, width: number, align: TableNode["align"][number]) => {
  if (align === "right") return value.padStart(width);
  if (align === "center") return value.padStart(Math.floor((width + value.length) / 2)).padEnd(width);
  return value.padEnd(width);
};

/** C14: "Copy for chat apps": the columns aligned in a code fence, and a `<pre>` for rich targets. */
export function tableForChat({ header, rows, align }: TableText) {
  const all = [header, ...rows];
  const widths = header.map((_, column) => Math.max(1, ...all.map((cells) => (cells[column] ?? "").length)));
  const line = (cells: ReadonlyArray<string>) =>
    widths
      .map((width, column) => padCell(cells[column] ?? "", width, align[column]))
      .join("  ")
      .trimEnd();
  const aligned = [line(header), widths.map((width) => "-".repeat(width)).join("  "), ...rows.map(line)].join(
    "\n",
  );
  return {
    text: `\`\`\`\n${aligned}\n\`\`\``,
    html: `<meta charset="utf-8"><pre>${escapeHtml(aligned)}</pre>`,
  };
}
