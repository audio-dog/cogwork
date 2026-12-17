// PROTOTYPE — throwaway. The light syntax colour of the text column of variant B of the Workflow
// editor prototype (wayfinder ticket #1536). It has simple rules for each line and no parser: the
// fences, a YAML key, a comment and a list dash in the front matter; a heading and a code span in
// the body. Delete this file with the other workflow-editor-prototype files.

import { mentionNamed } from "./workflow-editor-prototype-data";
import { splitDocument } from "./workflow-editor-prototype-document";

export type TokenKind =
  | "plain"
  | "fence"
  | "key"
  | "punctuation"
  | "text"
  | "comment"
  | "dash"
  | "heading"
  | "code"
  | "tool"
  | "skill"
  | "server";

export interface Token {
  readonly kind: TokenKind;
  readonly text: string;
}

export type LinePart = "fence" | "front-matter" | "body";

const token = (kind: TokenKind, text: string): Token => ({ kind, text });

const withText = (tokens: ReadonlyArray<Token>) => tokens.filter((candidate) => candidate.text !== "");

/** The index of the line of the second fence, from 0. `null`: the text has no front matter. */
export const closingFenceOf = (text: string) => {
  const { frontMatter } = splitDocument(text);
  return frontMatter === null ? null : frontMatter.split("\n").length;
};

export const linePartOf = (index: number, closingFence: number | null): LinePart => {
  if (closingFence === null || index > closingFence) return "body";
  return index === 0 || index === closingFence ? "fence" : "front-matter";
};

const endOf = (match: RegExpExecArray | undefined) =>
  match === undefined ? 0 : match.index + match[0].length;

/** The text as tokens: one token for each match of the pattern, and plain text between them. */
const tokensBetween = (
  text: string,
  pattern: RegExp,
  tokenOf: (match: RegExpExecArray) => Token,
): ReadonlyArray<Token> => {
  const matches = Array.from(text.matchAll(pattern));
  return withText([
    ...matches.flatMap((match, index) => [
      token("plain", text.slice(endOf(matches[index - 1]), match.index)),
      tokenOf(match),
    ]),
    token("plain", text.slice(endOf(matches.at(-1)))),
  ]);
};

// A comment after a value, a text in quotes, a key of a map on one line, and the punctuation.
const valueParts = /(\s#.*$)|("[^"]*"|'[^']*')|([A-Za-z][\w-]*)(?=:\s)|([{}[\],:])/g;

const valueToken = (match: RegExpExecArray): Token => {
  if (match[1] !== undefined) return token("comment", match[0]);
  if (match[2] !== undefined) return token("text", match[0]);
  if (match[3] !== undefined) return token("key", match[0]);
  return token("punctuation", match[0]);
};

const valueTokens = (value: string) => tokensBetween(value, valueParts, valueToken);

const fieldLine = /^(\s*)(- )?([A-Za-z][\w-]*)(:)(?=\s|$)(.*)$/;
const itemLine = /^(\s*)(- )(.*)$/;

const frontMatterTokens = (line: string): ReadonlyArray<Token> => {
  if (/^\s*#/.test(line)) return [token("comment", line)];
  const field = fieldLine.exec(line);
  if (field) {
    return withText([
      token("plain", field[1]),
      token("dash", field[2] ?? ""),
      token("key", field[3]),
      token("punctuation", field[4]),
      ...valueTokens(field[5]),
    ]);
  }
  const item = itemLine.exec(line);
  if (item) return withText([token("plain", item[1]), token("dash", item[2]), ...valueTokens(item[3])]);
  return valueTokens(line);
};

const codeSpans = /`[^`\n]+`/g;

/** A code span whose text is a name of the mention catalog is a Tool, a Skill or an MCP server. */
const codeToken = (match: RegExpExecArray): Token =>
  token(mentionNamed(match[0].slice(1, -1))?.kind ?? "code", match[0]);

const spanTokens = (text: string) => tokensBetween(text, codeSpans, codeToken);

const asHeading = (part: Token): Token => (part.kind === "plain" ? token("heading", part.text) : part);

const listLine = /^(\s*)([-*+]|\d+\.)(\s.*)$/;

const bodyTokens = (line: string): ReadonlyArray<Token> => {
  if (/^#{1,6}\s/.test(line)) return spanTokens(line).map(asHeading);
  const item = listLine.exec(line);
  if (item) return withText([token("plain", item[1]), token("dash", item[2]), ...spanTokens(item[3])]);
  return spanTokens(line);
};

export const tokensOfLine = (line: string, part: LinePart): ReadonlyArray<Token> => {
  if (part === "fence") return [token("fence", line)];
  return part === "front-matter" ? frontMatterTokens(line) : bodyTokens(line);
};
