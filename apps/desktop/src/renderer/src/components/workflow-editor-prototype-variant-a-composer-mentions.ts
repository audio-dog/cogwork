// PROTOTYPE — throwaway. The `@` of the instructions in variant A of the Workflow editor
// (wayfinder ticket #1536): the token before the caret, the rows of the mention menu, the text
// after a choice, and the place of the caret in the field. Delete this file with the other
// workflow-editor-prototype files.

import type { CaretAnchor } from "../store/workflow-editor-prototype-variant-a";
import type { McpServer, McpServerState, Mention, MentionGroup } from "./workflow-editor-prototype-data";

export interface MentionToken {
  /** The text after the `@`, in lower case. */
  readonly query: string;
  readonly start: number;
  readonly end: number;
}

/** The token before the caret opens the menu when it starts with `@`, as in the chat composer. */
export const mentionTokenAt = (body: string, caret: number): MentionToken | undefined => {
  const before = body.slice(0, caret);
  const start = before.search(/\S*$/);
  const token = before.slice(start);
  return token.startsWith("@") ? { query: token.slice(1).toLowerCase(), start, end: caret } : undefined;
};

export interface MentionRow {
  readonly mention: Mention;
  /** The place of the row in the whole menu, for the arrow keys. */
  readonly index: number;
  /** The state of an MCP server. `null`: the row is a Cogwork Tool or a Skill. */
  readonly serverState: McpServerState | null;
}

export interface MentionRowGroup {
  readonly kind: Mention["kind"];
  readonly label: string;
  readonly rows: ReadonlyArray<MentionRow>;
}

const noMatch = 3;

const startsWord = (text: string, query: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .some((word) => word.startsWith(query));

/** A description is a match only from three letters, so two letters do not find each "list". */
const rankOf = (mention: Mention, query: string) => {
  if (mention.name.startsWith(query)) return 0;
  if (startsWord(mention.name, query)) return 1;
  return query.length >= 3 && startsWord(mention.description, query) ? 2 : noMatch;
};

const ranked = (mention: Mention, query: string) => {
  const rank = rankOf(mention, query);
  return rank === noMatch ? [] : [{ mention, rank }];
};

/** The group with only the mentions that the query finds, the best first. Empty: it finds none. */
const matchedGroup = (group: MentionGroup, query: string) => {
  const mentions = group.mentions
    .flatMap((mention) => ranked(mention, query))
    .toSorted((left, right) => left.rank - right.rank)
    .map((match) => match.mention);
  return mentions.length === 0 ? [] : [{ kind: group.kind, label: group.label, mentions }];
};

const serverStateOf = (mention: Mention, servers: ReadonlyArray<McpServer>) =>
  mention.kind === "server" ? (servers.find((server) => server.name === mention.name)?.state ?? null) : null;

/** The groups of the menu that have a row for the query, each row with its place in the menu. */
export const mentionRowGroups = (
  groups: ReadonlyArray<MentionGroup>,
  servers: ReadonlyArray<McpServer>,
  query: string,
): ReadonlyArray<MentionRowGroup> => {
  const matched = groups.flatMap((group) => matchedGroup(group, query));
  const rowsBefore = (position: number) =>
    matched.slice(0, position).reduce((count, group) => count + group.mentions.length, 0);
  return matched.map((group, position) => ({
    kind: group.kind,
    label: group.label,
    rows: group.mentions.map((mention, place) => ({
      mention,
      index: rowsBefore(position) + place,
      serverState: serverStateOf(mention, servers),
    })),
  }));
};

export interface MentionInsert {
  readonly body: string;
  readonly caret: number;
}

/** The instructions with the mention in place of the `@` token, and a space when no space follows. */
export const withMention = (body: string, token: MentionToken, mention: Mention): MentionInsert => {
  const before = body.slice(0, token.start);
  const after = body.slice(token.end);
  const gap = /^[\s.,;:!?)]/.test(after) ? "" : " ";
  return {
    body: `${before}${mention.insert}${gap}${after}`,
    caret: before.length + mention.insert.length + gap.length,
  };
};

/** The instructions with an `@` at the caret, as its own token. */
export const withAtSign = (body: string, caret: number): MentionInsert => {
  const before = body.slice(0, caret);
  const lead = before === "" || /\s$/.test(before) ? "" : " ";
  return { body: `${before}${lead}@${body.slice(caret)}`, caret: caret + lead.length + 1 };
};

const mirroredStyles = [
  "boxSizing",
  "width",
  "fontFamily",
  "fontSize",
  "fontWeight",
  "fontStyle",
  "letterSpacing",
  "lineHeight",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "tabSize",
  "textIndent",
  "wordSpacing",
] as const;

/** The width of the mention menu: `w-88`. The menu stays inside the field. */
const menuWidth = 352;

/** The room that the menu needs below the line: its greatest height (`max-h-72`), and the prototype bar. */
const menuRoom = 360;

/**
 * Where a position of the text is in the field: the left of its character, and the two edges of
 * its line. A text field does not give this, so a hidden copy of the field with the same text
 * gives it. The menu goes above the line when the window has no room below it.
 */
export const caretAnchorOf = (field: HTMLTextAreaElement, position: number): CaretAnchor => {
  const style = getComputedStyle(field);
  const mirror = document.createElement("div");
  mirroredStyles.forEach((property) => {
    mirror.style[property] = style[property];
  });
  mirror.style.position = "absolute";
  mirror.style.visibility = "hidden";
  mirror.style.top = "0";
  mirror.style.left = "0";
  mirror.style.whiteSpace = "pre-wrap";
  mirror.style.overflowWrap = "break-word";
  mirror.textContent = field.value.slice(0, position);
  const marker = document.createElement("span");
  marker.textContent = field.value.slice(position) || ".";
  mirror.append(marker);
  document.body.append(mirror);
  const lineHeight = Number.parseFloat(style.lineHeight) || marker.offsetHeight;
  const lineTop = marker.offsetTop - field.scrollTop;
  const left = Math.max(0, Math.min(marker.offsetLeft, field.clientWidth - menuWidth));
  mirror.remove();
  const roomAbove = field.getBoundingClientRect().top + lineTop;
  const roomBelow = window.innerHeight - roomAbove - lineHeight;
  return {
    left,
    top: lineTop + lineHeight,
    bottom: field.offsetHeight - lineTop,
    above: roomBelow < menuRoom && roomAbove > roomBelow,
  };
};
