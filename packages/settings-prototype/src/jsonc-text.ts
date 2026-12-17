import * as Predicate from "effect/Predicate";
import * as Jsonc from "jsonc-parser";

/**
 * `jsonc-parser` tolerates a fault and returns a part of the value. A caller must never use that
 * part, so `parseJsonc` gives the value only when the list of faults is empty.
 */
const parseOptions = {
  allowTrailingComma: true,
  disallowComments: false,
  allowEmptyContent: true,
} satisfies Jsonc.ParseOptions;

export interface JsoncFault {
  readonly message: string;
  readonly line: number;
  readonly column: number;
}

export type ParsedJsonc<A> =
  | { readonly _tag: "Good"; readonly value: A }
  | { readonly _tag: "NotValid"; readonly faults: ReadonlyArray<JsoncFault> };

const faultMessages: Readonly<Record<string, string>> = {
  InvalidSymbol: "This text is not JSON.",
  InvalidNumberFormat: "This number is not valid.",
  PropertyNameExpected: "A key in double quotes must be here.",
  ValueExpected: "A value must be here.",
  ColonExpected: "A colon must be here.",
  CommaExpected: "A comma must be here.",
  CloseBraceExpected: "A closing brace must be here.",
  CloseBracketExpected: "A closing bracket must be here.",
  EndOfFileExpected: "The file must end here.",
  UnexpectedEndOfComment: "This comment has no end.",
  UnexpectedEndOfString: "This text in quotes has no end.",
};

export const positionOf = (text: string, offset: number) => {
  const before = text.slice(0, offset);
  return { line: before.split("\n").length, column: offset - before.lastIndexOf("\n") };
};

const faultOf = (text: string, error: Jsonc.ParseError): JsoncFault => {
  const code = Jsonc.printParseErrorCode(error.error);
  return { message: faultMessages[code] ?? code, ...positionOf(text, error.offset) };
};

const parseJsonc = (text: string): ParsedJsonc<unknown> => {
  const errors: Array<Jsonc.ParseError> = [];
  const value: unknown = Jsonc.parse(text, errors, parseOptions);
  if (errors.length > 0) return { _tag: "NotValid", faults: errors.map((error) => faultOf(text, error)) };
  return { _tag: "Good", value };
};

const wrongRoot = (expected: string): ParsedJsonc<never> => ({
  _tag: "NotValid",
  faults: [{ message: `The file must hold one ${expected}.`, line: 1, column: 1 }],
});

/** A file with no value, such as an empty file or a file of comments, holds no member. */
export const parseJsoncObject = (text: string): ParsedJsonc<Readonly<Record<string, unknown>>> => {
  const parsed = parseJsonc(text);
  if (parsed._tag === "NotValid") return parsed;
  if (parsed.value === undefined) return { _tag: "Good", value: {} };
  if (!Predicate.isObject(parsed.value)) return wrongRoot("object");
  return { _tag: "Good", value: parsed.value };
};

export const parseJsoncArray = (text: string): ParsedJsonc<ReadonlyArray<unknown>> => {
  const parsed = parseJsonc(text);
  if (parsed._tag === "NotValid") return parsed;
  if (parsed.value === undefined) return { _tag: "Good", value: [] };
  if (!Array.isArray(parsed.value)) return wrongRoot("list");
  return { _tag: "Good", value: parsed.value };
};

interface TextStyle {
  readonly eol: string;
  readonly unit: string;
}

const styleOf = (text: string): TextStyle => ({
  eol: text.includes("\r\n") ? "\r\n" : "\n",
  unit: /^([ \t]+)\S/m.exec(text)?.[1] ?? "  ",
});

const formatValue = (value: unknown, style: TextStyle, indent: string) =>
  JSON.stringify(value, null, style.unit).split("\n").join(`${style.eol}${indent}`);

interface RootTrivia {
  readonly comments: ReadonlyArray<{
    readonly offset: number;
    readonly length: number;
    readonly line: number;
  }>;
  readonly commas: ReadonlyArray<number>;
}

const triviaOf = (text: string): RootTrivia => {
  const comments: Array<{ offset: number; length: number; line: number }> = [];
  const commas: Array<number> = [];
  Jsonc.visit(
    text,
    {
      onComment: (offset, length, line) => comments.push({ offset, length, line }),
      onSeparator: (character, offset) => {
        if (character === ",") commas.push(offset);
      },
    },
    parseOptions,
  );
  return { comments, commas };
};

const lineIndent = (text: string, offset: number, fallback: string) => {
  const prefix = text.slice(text.lastIndexOf("\n", offset - 1) + 1, offset);
  return prefix.trim() === "" ? prefix : fallback;
};

const insertIntoEmptyRoot = (text: string, root: Jsonc.Node, member: (indent: string) => string) => {
  const style = styleOf(text);
  const close = root.offset + root.length - 1;
  const inside = text.slice(root.offset + 1, close).trimEnd();
  return `${text.slice(0, root.offset + 1)}${inside}${style.eol}${style.unit}${member(style.unit)}${style.eol}${text.slice(close)}`;
};

/**
 * Puts a new member after the last member of the root. A comment at the end of the line of the last
 * member stays with that member: the new member starts on the next line, after that comment.
 * `Jsonc.modify` puts the new member between the last member and its comment.
 */
const insertAfterLastMember = (text: string, last: Jsonc.Node, member: (indent: string) => string) => {
  const style = styleOf(text);
  const end = last.offset + last.length;
  const trivia = triviaOf(text);
  const endLine = positionOf(text, end).line - 1;
  const comma = trivia.commas.find((offset) => offset >= end);
  const lineComments = trivia.comments.filter((comment) => comment.offset >= end && comment.line === endLine);
  const lastComment = lineComments.at(-1);
  const afterComma = comma === undefined ? end : comma + 1;
  const insertAt =
    lastComment === undefined ? afterComma : Math.max(afterComma, lastComment.offset + lastComment.length);
  const indent = lineIndent(text, last.offset, style.unit);
  const closingComma = comma === undefined ? "" : ",";
  const addComma: ReadonlyArray<Jsonc.Edit> =
    comma === undefined ? [{ offset: end, length: 0, content: "," }] : [];
  return Jsonc.applyEdits(text, [
    ...addComma,
    { offset: insertAt, length: 0, content: `${style.eol}${indent}${member(indent)}${closingComma}` },
  ]);
};

interface Brackets {
  readonly open: string;
  readonly close: string;
}

const insertMember = (
  text: string,
  brackets: Brackets,
  member: (style: TextStyle, indent: string) => string,
) => {
  const style = styleOf(text);
  const root = Jsonc.parseTree(text, [], parseOptions);
  if (root === undefined) {
    const comments = text.trim() === "" ? "" : `${text.trimEnd()}${style.eol}`;
    return `${comments}${brackets.open}${style.eol}${style.unit}${member(style, style.unit)}${style.eol}${brackets.close}${style.eol}`;
  }
  const last = root.children?.at(-1);
  if (last === undefined) return insertIntoEmptyRoot(text, root, (indent) => member(style, indent));
  return insertAfterLastMember(text, last, (indent) => member(style, indent));
};

const propertyOf = (root: Jsonc.Node | undefined, key: string) =>
  root?.children?.findLast((property) => property.children?.[0]?.value === key);

/** Sets one key of the root object and keeps the other text. The text must parse: see `parseJsoncObject`. */
export const setObjectKey = (text: string, key: string, value: unknown) => {
  const property = propertyOf(Jsonc.parseTree(text, [], parseOptions), key);
  const existing = property?.children?.[1];
  if (property === undefined || existing === undefined) {
    return insertMember(
      text,
      { open: "{", close: "}" },
      (style, indent) => `${JSON.stringify(key)}: ${formatValue(value, style, indent)}`,
    );
  }
  const style = styleOf(text);
  const content = formatValue(value, style, lineIndent(text, property.offset, style.unit));
  return Jsonc.applyEdits(text, [{ offset: existing.offset, length: existing.length, content }]);
};

const commaToDrop = (commas: ReadonlyArray<number>, from: number, before: number) => {
  const comma = commas.find((offset) => offset >= from && offset < before);
  return comma === undefined ? [] : [{ offset: comma, length: 1, content: "" }];
};

/**
 * Removes one member of the root, with the comment at the end of its line. Each other comment
 * stays. `Jsonc.modify` removes more. For the first member, it removes the comments above the next
 * member. For a later member, it removes the comment at the end of the line of the member before.
 */
const removeMember = (text: string, root: Jsonc.Node, member: Jsonc.Node) => {
  const members = root.children ?? [];
  const index = members.indexOf(member);
  const previous = index > 0 ? members.at(index - 1) : undefined;
  const next = members.at(index + 1);
  const limit = next?.offset ?? root.offset + root.length - 1;
  const end = member.offset + member.length;
  const trivia = triviaOf(text);
  const endLine = positionOf(text, end).line;
  const comma = trivia.commas.find((offset) => offset >= end && offset < limit);
  const commaEnd = comma !== undefined && positionOf(text, comma).line === endLine ? comma + 1 : end;
  const commentEnds = trivia.comments
    .filter((comment) => comment.offset >= end && comment.offset < limit && comment.line === endLine - 1)
    .map((comment) => comment.offset + comment.length);
  const segmentEnd = Math.max(commaEnd, ...commentEnds);
  const lineStart = text.lastIndexOf("\n", member.offset - 1) + 1;
  const lineBreak = text.indexOf("\n", segmentEnd);
  const ownsLine =
    text.slice(lineStart, member.offset).trim() === "" &&
    lineBreak !== -1 &&
    text.slice(segmentEnd, lineBreak).trim() === "";
  const begin = ownsLine ? lineStart : member.offset;
  const finish = ownsLine ? lineBreak + 1 : segmentEnd;
  const becomesLast = next === undefined && comma === undefined && previous !== undefined;
  return Jsonc.applyEdits(text, [
    ...(becomesLast ? commaToDrop(trivia.commas, previous.offset + previous.length, member.offset) : []),
    { offset: begin, length: finish - begin, content: "" },
    ...commaToDrop(trivia.commas, Math.max(end, finish), limit),
  ]);
};

/** Removes each member of the root object that has the key. A file can have the same key two times. */
export const removeObjectKey = (text: string, key: string): string => {
  const root = Jsonc.parseTree(text, [], parseOptions);
  const member = propertyOf(root, key);
  if (root === undefined || member === undefined) return text;
  return removeObjectKey(removeMember(text, root, member), key);
};

/** Puts one item at the end of the root list and keeps the other text. */
export const appendListItem = (text: string, value: unknown) =>
  insertMember(text, { open: "[", close: "]" }, (style, indent) => formatValue(value, style, indent));

export const removeListItem = (text: string, index: number) => {
  const root = Jsonc.parseTree(text, [], parseOptions);
  const member = root?.children?.at(index);
  if (root === undefined || member === undefined || index < 0) return text;
  return removeMember(text, root, member);
};
