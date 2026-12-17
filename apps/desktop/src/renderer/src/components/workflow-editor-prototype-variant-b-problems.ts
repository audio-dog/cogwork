// PROTOTYPE — throwaway. The problems of the open Workflow as variant B of the Workflow editor
// prototype shows them (wayfinder ticket #1536): the refusal of the decode and the Diagnostics in
// one list, the mark of each line in the gutter, and the line of a setting. Delete this file with
// the other workflow-editor-prototype files.

import * as Predicate from "effect/Predicate";

import { type FrontMatterPath, splitDocument } from "./workflow-editor-prototype-document";
import type { Diagnostic } from "./workflow-editor-prototype-document-check";
import { lineOfPath, type Refusal, type WorkflowReading } from "./workflow-editor-prototype-document-read";

/** `refused`: the text does not decode. `stops`: the Workflow does not run. `advice`: it runs. */
export type ProblemKind = "refused" | "stops" | "advice";

export interface Problem {
  readonly kind: ProblemKind;
  readonly message: string;
  readonly path: FrontMatterPath;
  /** The line in the whole text, from 1. */
  readonly line: number | null;
}

export const problemLabels: Readonly<Record<ProblemKind, string>> = {
  refused: "A save refuses this text",
  stops: "This Workflow does not run",
  advice: "Advice",
};

/** WM-22: the reason for which a save refuses a text, with the path of the setting. */
export const refusalText = (refusal: Refusal) =>
  refusal.path.length === 0 ? refusal.message : `${refusal.path.join(".")}: ${refusal.message}`;

const refusalProblems = (reading: WorkflowReading): ReadonlyArray<Problem> =>
  reading.kind === "refused"
    ? [
        {
          kind: "refused",
          message: reading.refusal.message,
          path: reading.refusal.path,
          line: reading.refusal.line,
        },
      ]
    : [];

const hasField = (text: string, key: string) =>
  (splitDocument(text).frontMatter ?? "").split("\n").some((line) => line.startsWith(`${key}:`));

/**
 * The line of a setting, from 1. `lineOfPath` gives the first line of the front matter for a field
 * that the document does not have, so a field that is not there has no line.
 */
export const lineOfSetting = (text: string, path: FrontMatterPath) => {
  const [first] = path;
  const absent = path.length === 1 && Predicate.isString(first) && !hasField(text, first);
  return absent ? null : lineOfPath(text, path);
};

/** The first line that names, in a code span, the MCP server that the message of a Diagnostic has in quotes. */
const lineOfNamedServer = (text: string, message: string) => {
  const name = /"([^"]+)"/.exec(message)?.[1] ?? "";
  const index = text.split("\n").findIndex((line) => line.includes(`\`${name}\``));
  return index === -1 ? null : index + 1;
};

/**
 * The line of a Diagnostic. The advice for an MCP server that `requires` does not list is at the
 * line of the instructions that names the server. A Diagnostic for a field that the document does
 * not have, such as `result`, has no line.
 */
const lineOfDiagnostic = (text: string, diagnostic: Diagnostic) =>
  diagnostic.class === "advice" && diagnostic.path[0] === "requires"
    ? lineOfNamedServer(text, diagnostic.message)
    : lineOfSetting(text, diagnostic.path);

const diagnosticProblems = (
  text: string,
  diagnostics: ReadonlyArray<Diagnostic>,
  kind: Diagnostic["class"],
): ReadonlyArray<Problem> =>
  diagnostics.flatMap((diagnostic) =>
    diagnostic.class === kind
      ? [
          {
            kind,
            message: diagnostic.message,
            path: diagnostic.path,
            line: lineOfDiagnostic(text, diagnostic),
          },
        ]
      : [],
  );

/** The refusal of the decode first, then the Diagnostics that stop the Workflow, then the advice. */
export const problemsOf = (
  text: string,
  reading: WorkflowReading,
  diagnostics: ReadonlyArray<Diagnostic>,
): ReadonlyArray<Problem> => [
  ...refusalProblems(reading),
  ...diagnosticProblems(text, diagnostics, "stops"),
  ...diagnosticProblems(text, diagnostics, "advice"),
];

export interface LineMark {
  /** The kind of the worst problem of the line. */
  readonly kind: ProblemKind;
  readonly problems: ReadonlyArray<Problem>;
}

/** `problemsOf` puts the worst kind first, so the first problem of a line gives the mark. */
const markOf = (line: number, problems: ReadonlyArray<Problem>): readonly [number, LineMark] => {
  const onLine = problems.filter((problem) => problem.line === line);
  return [line, { kind: onLine[0].kind, problems: onLine }];
};

/** The mark of each line that has a problem, by the line from 1. */
export const lineMarksOf = (problems: ReadonlyArray<Problem>): ReadonlyMap<number, LineMark> => {
  const lines = new Set(problems.flatMap((problem) => (problem.line === null ? [] : [problem.line])));
  return new Map(Array.from(lines, (line) => markOf(line, problems)));
};

const samePath = (left: FrontMatterPath, right: FrontMatterPath) =>
  left.length === right.length && left.every((segment, index) => segment === right[index]);

/** The problems of one setting: of its path, and of each path below it. */
export const problemsAt = (problems: ReadonlyArray<Problem>, path: FrontMatterPath) =>
  problems.filter((problem) => samePath(problem.path.slice(0, path.length), path));
