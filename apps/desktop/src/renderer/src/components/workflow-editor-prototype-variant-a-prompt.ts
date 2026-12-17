// PROTOTYPE — throwaway. The instructions field of variant A of the Workflow editor (wayfinder
// ticket #1536). A text field of the browser shows only text, so the field is an editable element:
// its children are text and chips, as in the composer of t3code. A chip is the code span of a
// Cogwork Tool, a Skill or an MCP server. The document keeps the code span; the field shows the
// chip. React gives this element no children, and these functions own them. Delete this file with
// the other workflow-editor-prototype files.

import type { CaretAnchor } from "../store/workflow-editor-prototype-variant-a";
import type { MentionKind } from "./workflow-editor-prototype-data";

export interface PromptChip {
  readonly kind: MentionKind;
  readonly name: string;
  /** The text of the browser tooltip. */
  readonly title: string;
  /** An MCP server that is not ready. */
  readonly warning: boolean;
}

export type PromptChipLookup = (name: string) => PromptChip | undefined;

// The paths of `RiToolsLine`, `RiSparkling2Line` and `RiPlugLine` of `@remixicon/react`, which are
// the icons of the mention menu. A chip is not a React element, so it cannot render the components.
const iconPaths = new Map<MentionKind, string>([
  [
    "tool",
    "M5.32943 3.27158C6.56252 2.8332 7.9923 3.10749 8.97927 4.09446C10.1002 5.21537 10.3019 6.90741 9.5843 8.23385L20.293 18.9437L18.8788 20.3579L8.16982 9.64875C6.84325 10.3669 5.15069 10.1654 4.02952 9.04421C3.04227 8.05696 2.7681 6.62665 3.20701 5.39332L5.44373 7.63C6.02952 8.21578 6.97927 8.21578 7.56505 7.63C8.15084 7.04421 8.15084 6.09446 7.56505 5.50868L5.32943 3.27158ZM15.6968 5.15512L18.8788 3.38736L20.293 4.80157L18.5252 7.98355L16.7574 8.3371L14.6361 10.4584L13.2219 9.04421L15.3432 6.92289L15.6968 5.15512ZM8.97927 13.2868L10.3935 14.7011L5.09018 20.0044C4.69966 20.3949 4.06649 20.3949 3.67597 20.0044C3.31334 19.6417 3.28744 19.0699 3.59826 18.6774L3.67597 18.5902L8.97927 13.2868Z",
  ],
  [
    "skill",
    "M17.0007 1.20825 18.3195 3.68108 20.7923 4.99992 18.3195 6.31876 17.0007 8.79159 15.6818 6.31876 13.209 4.99992 15.6818 3.68108 17.0007 1.20825ZM10.6673 9.33325 15.6673 11.9999 10.6673 14.6666 8.00065 19.6666 5.33398 14.6666.333984 11.9999 5.33398 9.33325 8.00065 4.33325 10.6673 9.33325ZM11.4173 11.9999 9.18905 10.8115 8.00065 8.58325 6.81224 10.8115 4.58398 11.9999 6.81224 13.1883 8.00065 15.4166 9.18905 13.1883 11.4173 11.9999ZM19.6673 16.3333 18.0007 13.2083 16.334 16.3333 13.209 17.9999 16.334 19.6666 18.0007 22.7916 19.6673 19.6666 22.7923 17.9999 19.6673 16.3333Z",
  ],
  [
    "server",
    "M13 18V20H19V22H13C11.8954 22 11 21.1046 11 20V18H8C5.79086 18 4 16.2091 4 14V7C4 6.44772 4.44772 6 5 6H8V2H10V6H14V2H16V6H19C19.5523 6 20 6.44772 20 7V14C20 16.2091 18.2091 18 16 18H13ZM8 16H16C17.1046 16 18 15.1046 18 14V11H6V14C6 15.1046 6.89543 16 8 16ZM18 8H6V9H18V8ZM12 14.5C11.4477 14.5 11 14.0523 11 13.5C11 12.9477 11.4477 12.5 12 12.5C12.5523 12.5 13 12.9477 13 13.5C13 14.0523 12.5523 14.5 12 14.5Z",
  ],
]);

const svgNamespace = "http://www.w3.org/2000/svg";

const iconOf = (kind: MentionKind) => {
  const icon = document.createElementNS(svgNamespace, "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("fill", "currentColor");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("class", "me-1 inline-block size-3.5 align-[-0.15em] text-muted-foreground");
  const path = document.createElementNS(svgNamespace, "path");
  path.setAttribute("d", iconPaths.get(kind) ?? "");
  icon.append(path);
  return icon;
};

// The chip is `inline`, not `inline-flex`, so its name is on the baseline of the text of the line.
const chipClassName =
  "mx-px inline rounded-md border border-foreground/10 bg-muted px-1.5 py-0.5 text-[0.8125rem] font-medium whitespace-nowrap data-warning:border-warning/50 data-warning:bg-warning/15";

const chipElement = (chip: PromptChip) => {
  const element = document.createElement("span");
  element.contentEditable = "false";
  element.dataset.wfaChip = chip.name;
  element.dataset.kind = chip.kind;
  if (chip.warning) element.dataset.warning = "";
  element.title = chip.title;
  element.className = chipClassName;
  element.append(iconOf(chip.kind), chip.name);
  return element;
};

const isText = (node: Node) => node.nodeType === Node.TEXT_NODE;

/** The text of the document for one node: a chip is its code span, and a line break is a new line. */
const textOfNode = (node: Node): string => {
  if (isText(node)) return node.nodeValue ?? "";
  if (!(node instanceof HTMLElement)) return "";
  if (node.dataset.wfaChip !== undefined) return `\`${node.dataset.wfaChip}\``;
  if (node.tagName === "BR") return "\n";
  return Array.from(node.childNodes, textOfNode).join("");
};

const textOfNodes = (nodes: NodeListOf<ChildNode>) => Array.from(nodes, textOfNode).join("");

/**
 * The browser adds a new line at the end of the field for the caret, and the field does not show
 * the last new line of a text. The text of the field is thus the text without the new lines at
 * its end, and the document keeps the new lines that it had.
 */
export const withoutEndLines = (text: string) => text.replace(/\n+$/, "");

export const endLinesOf = (text: string) => text.slice(withoutEndLines(text).length);

export const promptText = (root: HTMLElement) => withoutEndLines(textOfNodes(root.childNodes));

/** The place of the caret in the text of the field. The end, when the caret is not in the field. */
export const promptCaret = (root: HTMLElement) => {
  const selection = document.getSelection();
  const focus = selection?.focusNode ?? null;
  if (selection === null || focus === null || !root.contains(focus)) return promptText(root).length;
  const range = document.createRange();
  range.selectNodeContents(root);
  range.setEnd(focus, selection.focusOffset);
  return textOfNodes(range.cloneContents().childNodes).length;
};

interface CaretPlace {
  readonly node: Node;
  readonly offset: number;
}

interface Walk {
  readonly remaining: number;
  readonly place: CaretPlace | undefined;
}

/** A place in the text is in a text node, or between two children of the field: never in a chip. */
const placeAt = (root: HTMLElement, position: number): CaretPlace => {
  function step(walk: Walk, child: ChildNode, index: number): Walk {
    if (walk.place !== undefined) return walk;
    const { length } = textOfNode(child);
    if (isText(child) && walk.remaining <= length) {
      return { remaining: 0, place: { node: child, offset: walk.remaining } };
    }
    if (walk.remaining === 0) return { remaining: 0, place: { node: root, offset: index } };
    if (walk.remaining < length) return { remaining: 0, place: { node: root, offset: index + 1 } };
    return { remaining: walk.remaining - length, place: undefined };
  }
  const walk = Array.from(root.childNodes).reduce<Walk>(step, {
    remaining: Math.max(position, 0),
    place: undefined,
  });
  return walk.place ?? { node: root, offset: root.childNodes.length };
};

export const placePromptCaret = (root: HTMLElement, position: number) => {
  const place = placeAt(root, position);
  const range = document.createRange();
  range.setStart(place.node, place.offset);
  range.collapse(true);
  const selection = document.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
};

/** The box of the character at a place. An empty range has no box in each case, so it takes one character. */
const rectAt = (root: HTMLElement, position: number) => {
  const place = placeAt(root, position);
  const { length } = isText(place.node) ? (place.node.nodeValue ?? "") : "";
  const range = document.createRange();
  range.setStart(place.node, place.offset);
  range.setEnd(place.node, place.offset < length ? place.offset + 1 : place.offset);
  return range.getClientRects().item(0) ?? root.getBoundingClientRect();
};

/** The width of the mention menu: `w-88`. The menu stays inside the field. */
const menuWidth = 352;

/** The room that the menu needs below the line: its greatest height (`max-h-72`), and the prototype bar. */
const menuRoom = 360;

/** Where the mention menu opens: at the `@` of the token, above the line when the window has no room below. */
export const promptAnchorOf = (root: HTMLElement, position: number): CaretAnchor => {
  const field = root.getBoundingClientRect();
  const line = rectAt(root, position);
  const lineTop = line.top - field.top;
  const roomBelow = window.innerHeight - line.bottom;
  return {
    left: Math.max(0, Math.min(line.left - field.left, root.clientWidth - menuWidth)),
    top: lineTop + line.height,
    bottom: field.height - lineTop,
    above: roomBelow < menuRoom && line.top > roomBelow,
  };
};

const tokenPattern = /(`[a-z0-9][a-z0-9-]*`)/;

const isToken = (part: string) => /^`[a-z0-9][a-z0-9-]*`$/.test(part);

const chipOfPart = (part: string, lookup: PromptChipLookup) =>
  isToken(part) ? lookup(part.slice(1, -1)) : undefined;

const nodeOfPart = (part: string, lookup: PromptChipLookup) => {
  const chip = chipOfPart(part, lookup);
  return chip === undefined ? document.createTextNode(part) : chipElement(chip);
};

const partsOf = (text: string) => text.split(tokenPattern).filter((part) => part !== "");

/** Puts a text in the field: each code span that the lookup knows becomes a chip. */
export const buildPrompt = (root: HTMLElement, text: string, lookup: PromptChipLookup) => {
  root.replaceChildren(...partsOf(text).map((part) => nodeOfPart(part, lookup)));
  root.normalize();
};

/** A person typed or pasted a code span that the lookup knows, and the field shows it as text. */
export const promptLacksChips = (root: HTMLElement, lookup: PromptChipLookup) => {
  const known = partsOf(promptText(root)).filter((part) => chipOfPart(part, lookup) !== undefined);
  return known.length !== root.querySelectorAll("[data-wfa-chip]").length;
};
