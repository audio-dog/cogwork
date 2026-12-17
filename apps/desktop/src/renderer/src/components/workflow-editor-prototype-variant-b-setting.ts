// PROTOTYPE — throwaway. The write of one setting from a form control of variant B of the Workflow
// editor prototype (wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files.

import * as Predicate from "effect/Predicate";
import { parseDocument } from "yaml";

import {
  type FrontMatterPath,
  type FrontMatterValue,
  writeFrontMatter,
} from "./workflow-editor-prototype-document";
import { lineOfPath } from "./workflow-editor-prototype-document-read";

/** YAML reads the text with no quotes as the same text: not as a number, a yes-or-no value or a comment. */
const needsNoQuotes = (value: string) => {
  const probe = parseDocument(`key: ${value}\n`);
  return probe.errors.length === 0 && probe.get("key") === value;
};

const withoutQuotes = (line: string, value: string) => {
  const quoted = [`: "${value}"`, `: '${value}'`].find((end) => line.endsWith(end));
  return quoted === undefined ? line : `${line.slice(0, -quoted.length)}: ${value}`;
};

const withLine = (text: string, line: number, change: (line: string) => string) =>
  text
    .split("\n")
    .map((current, index) => (index === line - 1 ? change(current) : current))
    .join("\n");

/**
 * `writeFrontMatter`, with one correction. A scalar keeps the quotes of the scalar that it
 * replaces. A text field writes each character, and an empty text or a number is in quotes, so the
 * word that the person types after it stays in quotes: `label: "ready"`. The line of the setting
 * loses the quotes when the text needs none.
 */
export const writeSetting = (text: string, path: FrontMatterPath, value: FrontMatterValue) => {
  const written = writeFrontMatter(text, path, value);
  const line = Predicate.isString(value) && needsNoQuotes(value) ? lineOfPath(written, path) : null;
  return line === null || !Predicate.isString(value)
    ? written
    : withLine(written, line, (current) => withoutQuotes(current, value));
};
