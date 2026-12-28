import * as Arr from "effect/Array";
import * as Formatter from "effect/Formatter";
import { identity, pipe } from "effect/Function";
import * as Result from "effect/Result";
import type * as Schema from "effect/Schema";
import * as Jsonc from "jsonc-parser";

const parseOptions = { allowTrailingComma: true, allowEmptyContent: true } satisfies Jsonc.ParseOptions;

const lineBreak = /\r\n|\r|\n/;

const isBlank = (text: string) => /^[ \t]*$/.test(text);

const linesBefore = (text: string, offset: number) => text.slice(0, offset).split(lineBreak);

const lineAt = (text: string, offset: number) => linesBefore(text, offset).length;

const startOfLineTo = (text: string, offset: number) => linesBefore(text, offset).at(-1) ?? "";

const endOf = (node: Jsonc.Node) => node.offset + node.length;

export interface JsoncFault {
  readonly message: string;
  readonly line: number;
}

const faultAt = (line: number, message: string) => Result.fail<JsoncFault>({ message, line });

const messageOf = (error: Jsonc.ParseError) =>
  Jsonc.printParseErrorCode(error.error).replace(/\B[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);

const rootNames = { object: "object", array: "list" } as const;

const readRoot = (text: string, rootType: keyof typeof rootNames) => {
  const errors: Array<Jsonc.ParseError> = [];
  const root = Jsonc.parseTree(text, errors, parseOptions);
  const [error] = errors;
  if (error !== undefined) return faultAt(lineAt(text, error.offset), messageOf(error));
  if (root !== undefined && root.type !== rootType) {
    return faultAt(1, `The file must hold one ${rootNames[rootType]}`);
  }
  return Result.succeed(root);
};

const parseRoot = <A>(
  text: string,
  rootType: keyof typeof rootNames,
  read: (root: Jsonc.Node | undefined) => A,
) =>
  Result.try({
    try: () => Result.map(readRoot(text, rootType), read),
    // The parser calls itself for each level, so a file with thousands of levels overflows the stack.
    catch: (): JsoncFault => ({ message: "The file has too many levels", line: 1 }),
  }).pipe(Result.flatMap(identity));

const linesOf = (text: string, nodes: ReadonlyArray<Jsonc.Node>) => {
  const lineAfter = (from: { offset: number; line: number }, { offset }: Jsonc.Node) =>
    from.line + text.slice(from.offset, offset).split(lineBreak).length - 1;
  const [, lines] = Arr.mapAccum(nodes, { offset: 0, line: 1 }, (from, node) =>
    pipe(lineAfter(from, node), (line) => [{ offset: node.offset, line }, line] as const),
  );
  return lines;
};

// `Jsonc.parse` assigns each key to an object with a prototype, so a key `__proto__` would hide its values from a check
// of the keys. `Jsonc.getNodeValue` makes objects with no prototype.
const objectOf = (root: Jsonc.Node | undefined): Readonly<Record<string, Schema.Json>> =>
  root === undefined ? {} : Jsonc.getNodeValue(root);

const listOf = (root: Jsonc.Node | undefined): ReadonlyArray<Schema.Json> =>
  root === undefined ? [] : Jsonc.getNodeValue(root);

const keyOf = (property: Jsonc.Node) => String(property.children?.[0]?.value);

const keyLinesOf = (text: string, properties: ReadonlyArray<Jsonc.Node>) =>
  new Map(Arr.zip(properties.map(keyOf), linesOf(text, properties)));

export const parseJsoncObject = (text: string) =>
  parseRoot(text, "object", (root) => ({
    value: objectOf(root),
    lines: keyLinesOf(text, root?.children ?? []),
  }));

export const parseJsoncArray = (text: string) =>
  parseRoot(text, "array", (root) => ({ value: listOf(root), lines: linesOf(text, root?.children ?? []) }));

interface TextStyle {
  readonly eol: string;
  readonly unit: string;
}

const firstIndent = (text: string) => /^([ \t]+)[^\s*]/m.exec(text)?.[1];

const styleOf = (text: string) => ({
  eol: lineBreak.exec(text)?.[0] ?? "\n",
  unit: firstIndent(Jsonc.stripComments(text)) ?? firstIndent(text) ?? "  ",
});

const indentAt = (text: string, offset: number, fallback: string) => {
  const before = startOfLineTo(text, offset);
  return isBlank(before) ? before : fallback;
};

const formatValue = (value: Schema.Json, style: TextStyle, indent: string) =>
  Formatter.formatJson(value, { space: style.unit }).replaceAll("\n", `${style.eol}${indent}`);

interface Range {
  readonly offset: number;
  readonly end: number;
}

// Between two members, a text that parses has only spaces, comments and one comma.
const commasAndCommentsBetween = (text: string, from: number, to: number) =>
  Array.from(text.slice(from, to).matchAll(/,|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g), ({ 0: token, index }) => ({
    isComma: token === ",",
    offset: from + index,
    end: from + index + token.length,
  }));

const endOnLine = (text: string, from: number, tokens: ReadonlyArray<Range>) => {
  const endBefore = (index: number) => tokens[index - 1]?.end ?? from;
  const below = tokens.findIndex(({ offset }, index) => !isBlank(text.slice(endBefore(index), offset)));
  return endBefore(below === -1 ? tokens.length : below);
};

type FormatMember = (style: TextStyle, indent: string) => string;

const closeOf = (root: Jsonc.Node) => endOf(root) - 1;

const placeInEmptyRoot = (text: string, root: Jsonc.Node, style: TextStyle) => {
  const start = root.offset + 1;
  const comments = commasAndCommentsBetween(text, start, closeOf(root));
  const offset = comments.at(-1)?.end ?? start;
  // A comment directly above a key goes with the key. The empty line keeps the comment of the person after a reset.
  const isBelowComment = offset > endOnLine(text, start, comments);
  return { offset, lead: isBelowComment ? style.eol : "", indent: style.unit, commaAt: undefined, tail: "" };
};

const placeAfterMember = (text: string, root: Jsonc.Node, last: Jsonc.Node, style: TextStyle) => {
  const end = endOf(last);
  const tokens = commasAndCommentsBetween(text, end, closeOf(root));
  const comma = tokens.find(({ isComma }) => isComma);
  const from = comma?.end ?? end;
  const place = {
    offset: endOnLine(
      text,
      from,
      tokens.filter(({ offset }) => offset >= from),
    ),
    lead: "",
    indent: indentAt(text, last.offset, style.unit),
  };
  return comma === undefined
    ? { ...place, commaAt: end, tail: "" }
    : { ...place, commaAt: undefined, tail: "," };
};

const insertIntoRoot = (text: string, root: Jsonc.Node, member: FormatMember) => {
  const style = styleOf(text);
  const last = root.children?.at(-1);
  const place =
    last === undefined ? placeInEmptyRoot(text, root, style) : placeAfterMember(text, root, last, style);
  const spacesBeforeClose = /^[ \t]*(?=[\]}])/.exec(text.slice(place.offset))?.[0];
  const line = `${style.eol}${place.lead}${place.indent}${member(style, place.indent)}${place.tail}`;
  return Jsonc.applyEdits(text, [
    ...(place.commaAt === undefined ? [] : [{ offset: place.commaAt, length: 0, content: "," }]),
    {
      offset: place.offset,
      length: spacesBeforeClose?.length ?? 0,
      content: spacesBeforeClose === undefined ? line : `${line}${style.eol}`,
    },
  ]);
};

const withEmptyRoot = (text: string, brackets: string) => {
  const { eol } = styleOf(text);
  if (text.trim() === "") return `${brackets}${eol}`;
  return `${text}${/[\r\n]$/.test(text) ? "" : eol}${brackets}${eol}`;
};

const insertMember = (text: string, brackets: "{}" | "[]", member: FormatMember): string => {
  const root = Jsonc.parseTree(text, [], parseOptions);
  return root === undefined
    ? insertMember(withEmptyRoot(text, brackets), brackets, member)
    : insertIntoRoot(text, root, member);
};

const isDirectlyAbove = (space: string) => space.trim() === "" && space.split(lineBreak).length <= 2;

const startWithCommentsAbove = (text: string, from: number, memberOffset: number) => {
  const comments = commasAndCommentsBetween(text, from, memberOffset);
  const lineEnd = endOnLine(text, from, comments);
  const below = comments.filter(({ offset }) => offset >= lineEnd);
  const lastApart = below.findLastIndex(
    ({ end }, index) => !isDirectlyAbove(text.slice(end, below[index + 1]?.offset ?? memberOffset)),
  );
  return below[lastApart + 1]?.offset ?? memberOffset;
};

const withSpacesAfter = (text: string, end: number) =>
  end + (/^[ \t]*/.exec(text.slice(end))?.[0].length ?? 0);

const withLineBreakAfter = (text: string, end: number) =>
  end + (/^[ \t]*(?:\r\n|\r|\n)/.exec(text.slice(end))?.[0].length ?? 0);

const commaAfter = (text: string, root: Jsonc.Node, index: number) => {
  const members = root.children ?? [];
  const member = members[index];
  if (member === undefined) return undefined;
  const to = members[index + 1]?.offset ?? closeOf(root);
  return commasAndCommentsBetween(text, endOf(member), to).find(({ isComma }) => isComma);
};

const rangesOfMember = (
  text: string,
  root: Jsonc.Node,
  member: Jsonc.Node,
  index: number,
): ReadonlyArray<Range> => {
  const next = root.children?.[index + 1];
  const end = endOf(member);
  const lineEnd = endOnLine(text, end, commasAndCommentsBetween(text, end, next?.offset ?? closeOf(root)));
  const comma = commaAfter(text, root, index);
  const commaRange =
    comma === undefined ? [] : [{ offset: comma.offset, end: withSpacesAfter(text, comma.end) }];
  if (next !== undefined && isBlank(text.slice(lineEnd, next.offset))) {
    return [{ offset: member.offset, end }, ...commaRange];
  }
  const from = commaAfter(text, root, index - 1)?.end ?? root.offset + 1;
  const start = startWithCommentsAbove(text, from, member.offset);
  const linesAbove = text.slice(from, start).split(lineBreak);
  const before = linesAbove.at(-1) ?? "";
  const isAloneOnLine = linesAbove.length > 1 && isBlank(before);
  return [
    {
      offset: start - (before.length - before.trimEnd().length),
      end: isAloneOnLine ? withLineBreakAfter(text, lineEnd) : lineEnd,
    },
    ...commaRange.filter(({ offset }) => offset >= lineEnd),
  ];
};

const withoutRanges = (text: string, ranges: ReadonlyArray<Range>) => {
  const [end, kept] = Arr.mapAccum(ranges, 0, (from, range) => [
    Math.max(from, range.end),
    text.slice(from, Math.max(from, range.offset)),
  ]);
  return `${kept.join("")}${text.slice(end)}`;
};

const removeMembers = (
  text: string,
  root: Jsonc.Node | undefined,
  isRemoved: (member: Jsonc.Node, index: number) => boolean,
) => {
  if (root === undefined) return text;
  const members = root.children ?? [];
  const lastIndex = members.length - 1;
  const lastKept = members.findLastIndex((member, index) => !isRemoved(member, index));
  const needsNoComma = lastKept < lastIndex && commaAfter(text, root, lastIndex) === undefined;
  const lastComma = needsNoComma ? commaAfter(text, root, lastKept) : undefined;
  const ranges = members.flatMap((member, index) =>
    isRemoved(member, index) ? rangesOfMember(text, root, member, index) : [],
  );
  return withoutRanges(
    text,
    [...ranges, ...(lastComma === undefined ? [] : [lastComma])].sort((a, b) => a.offset - b.offset),
  );
};

// Each edit below needs a text that parses. In a text with a fault, the positions of the tree are not reliable.

export const setObjectKey = (text: string, key: string, value: Schema.Json) => {
  const root = Jsonc.parseTree(text, [], parseOptions);
  const property = root?.children?.findLast((candidate) => keyOf(candidate) === key);
  const current = property?.children?.[1];
  if (property === undefined || current === undefined) {
    return insertMember(
      text,
      "{}",
      (style, indent) => `${Formatter.formatJson(key)}: ${formatValue(value, style, indent)}`,
    );
  }
  const style = styleOf(text);
  const content = formatValue(value, style, indentAt(text, property.offset, style.unit));
  return Jsonc.applyEdits(text, [{ offset: current.offset, length: current.length, content }]);
};

export const removeObjectKey = (text: string, key: string) =>
  removeMembers(text, Jsonc.parseTree(text, [], parseOptions), (property) => keyOf(property) === key);

export const appendListItem = (text: string, value: Schema.Json) =>
  insertMember(text, "[]", (style, indent) => formatValue(value, style, indent));

export const removeListItem = (text: string, index: number) =>
  removeMembers(text, Jsonc.parseTree(text, [], parseOptions), (_item, itemIndex) => itemIndex === index);
