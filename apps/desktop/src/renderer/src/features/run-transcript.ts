import type { RunStatus } from "@cogwork/contracts";
import {
  RiBrainLine,
  RiCloudLine,
  RiDeleteBinLine,
  RiFileEditLine,
  RiFileTextLine,
  RiGitBranchLine,
  RiSearchLine,
  RiTerminalBoxLine,
  RiTestTubeLine,
} from "@remixicon/react";
import type { NonEmptyArray } from "effect/Array";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import type { ComponentType } from "react";

import type { SubagentCard, TranscriptEntry } from "./run-activity";

/**
 * A harness puts three shapes on the wire that the AG-UI types do not describe,
 * and reading any of them as a plain string puts raw JSON on the screen:
 * a tool result rides on `content` as a JSON string holding
 * `{aggregated_output, exit_code, status}`; assistant text is the Operation result
 * object (`{_tag, summary}`) rather than prose; and a file edit arrives as
 * `{changes:[{path, kind}]}` instead of a command.
 */

const decodeJson = Schema.decodeOption(Schema.fromJsonString(Schema.Unknown));
const encodePrettyJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown, { space: 2 }));

const recovered = <S extends Schema.Top>(schema: S, fallback: S["Type"]) =>
  schema.pipe(Schema.catchDecoding(() => Effect.succeedSome(fallback)));

const defaulted = <S extends Schema.Top>(schema: S, fallback: S["Type"]) =>
  recovered(schema, fallback).pipe(
    Schema.withDecodingDefaultType<Schema.middlewareDecoding<S, S["DecodingServices"]>>(
      Effect.sync(() => fallback),
    ),
  );

const WireText = defaulted(Schema.String, "");

const StageResult = Schema.Struct({ _tag: Schema.NonEmptyString, summary: WireText, proposal: WireText });

const WireFileChange = defaulted(Schema.Struct({ path: WireText, kind: WireText }), { path: "", kind: "" });

const ToolArgs = Schema.Struct({ command: WireText, changes: defaulted(Schema.Array(WireFileChange), []) });

const ShellResult = Schema.Struct({
  exit_code: defaulted(Schema.Finite, 0),
  status: WireText,
  aggregated_output: Schema.optionalKey(recovered(Schema.String, "")),
});

const decodeStageResult = Schema.decodeOption(Schema.fromJsonString(StageResult));
const decodeToolArgs = Schema.decodeOption(Schema.fromJsonString(ToolArgs));
const decodeShellResult = Schema.decodeOption(Schema.fromJsonString(ShellResult));

const firstLine = (value: string) => value.split("\n", 1)[0] ?? "";

export const stageNote = (text: string) =>
  Option.match(decodeStageResult(text.trim()), {
    onNone: () => null,
    onSome: (result) => result.summary || result.proposal || null,
  });

const unwrapShell = (command: string) => {
  const inner = /^\s*(?:\S*\/)?(?:sh|zsh|bash)\s+-[a-z]*c\s+(.*)$/s.exec(command)?.[1]?.trim();
  if (!inner) return command.trim();
  const quote = inner[0];
  if (quote !== "'" && quote !== '"') return inner;
  const body = inner.endsWith(quote) && inner.length > 1 ? inner.slice(1, -1) : inner.slice(1);
  return body.replaceAll(`\\${quote}`, quote).trim();
};

const homePath = /(?:\/Users|\/home)\/[^/\s'"]+\//g;
const worktreePath = /\.worktrees\/[^/]+\/(.*)$/s;

export const repoRelative = (path: string) => worktreePath.exec(path)?.[1] ?? path.replace(homePath, "~/");

const shellCommand = (command: string) => unwrapShell(command).replace(homePath, "~/");

type DecodedToolArgs = ReturnType<typeof decodeToolArgs>;

const commandFrom = (decoded: DecodedToolArgs, args: string) =>
  Option.match(decoded, {
    onNone: () => shellCommand(args),
    onSome: ({ command }) => (command ? shellCommand(command) : ""),
  });

export const commandOf = (args: string) => commandFrom(decodeToolArgs(args), args);

const programs = [
  { match: /^(?:rg|grep|ag|fd|find)\b/, label: "Searched", icon: RiSearchLine },
  { match: /^(?:cat|sed|head|tail|nl|less|bat)\b/, label: "Read", icon: RiFileTextLine },
  { match: /^git\b/, label: "Git", icon: RiGitBranchLine },
  { match: /^gh\b/, label: "GitHub", icon: RiCloudLine },
  { match: /^(?:pnpm|npm|yarn|bun|node|vitest|tsc)\b/, label: "Ran", icon: RiTestTubeLine },
] as const;

const shellRun = { label: "Ran", icon: RiTerminalBoxLine };

const programOf = (command: string) => {
  const head = command.replace(/^\(\s*/, "").trimStart();
  return programs.find((program) => program.match.test(head)) ?? shellRun;
};

const maxOutput = 8000;

const clip = (value: string, failed: boolean) =>
  value.length > maxOutput
    ? { output: `${value.slice(0, maxOutput)}\n…`, clippedFrom: value.length, failed }
    : { output: value, clippedFrom: 0, failed };

const prettyJson = (content: string) =>
  decodeJson(content).pipe(
    Option.flatMap(encodePrettyJson),
    Option.getOrElse(() => content),
  );

const shellOutput = (content: string) =>
  Option.match(decodeShellResult(content), {
    onNone: () => clip(content, false),
    onSome: (result) =>
      clip(
        result.aggregated_output ?? prettyJson(content),
        result.exit_code !== 0 || result.status === "failed",
      ),
  });

const shellResult = (content: string | null) => (content ? shellOutput(content) : clip("", false));

const fileChanges = (decoded: DecodedToolArgs) =>
  Option.match(decoded, {
    onNone: () => [],
    onSome: ({ changes }) =>
      changes.flatMap(({ path, kind }) => (path ? [{ path, kind: kind || "update" }] : [])),
  });

type FileChange = ReturnType<typeof fileChanges>[number];

const changeTarget = (changes: readonly FileChange[]) => {
  const head = changes[0] ? repoRelative(changes[0].path) : "";
  return changes.length > 1 ? `${head} +${changes.length - 1} more` : head;
};

export type StepStatus = "running" | "done" | "failed";

export interface StepView {
  readonly key: string;
  readonly label: string;
  readonly target: string;
  readonly detail: string;
  readonly icon: ComponentType<{ className?: string }>;
  readonly status: StepStatus;
  readonly note: string | null;
}

type StepEntry = Extract<TranscriptEntry, { kind: "reasoning" | "tool" | "diff" }>;

const isStep = (entry: TranscriptEntry): entry is StepEntry =>
  entry.kind === "reasoning" || entry.kind === "tool" || entry.kind === "diff";

const reasoningView = (entry: Extract<StepEntry, { kind: "reasoning" }>): StepView => {
  const head = firstLine(entry.text);
  return {
    key: entry.key,
    label: "Thought",
    target: head,
    detail: entry.text.slice(head.length).trim(),
    icon: RiBrainLine,
    status: "done",
    note: null,
  };
};

const diffView = (entry: Extract<StepEntry, { kind: "diff" }>): StepView => ({
  key: entry.key,
  label: "Edited",
  target: repoRelative(entry.path),
  detail: entry.diff,
  icon: RiFileEditLine,
  status: "done",
  note: null,
});

const changeView = (
  entry: Extract<StepEntry, { kind: "tool" }>,
  changes: readonly FileChange[],
  complete: boolean,
): StepView => {
  const deleted = changes.every((change) => change.kind === "delete");
  const { failed } = shellResult(entry.result);
  return {
    key: entry.key,
    label: deleted ? "Deleted" : "Edited",
    target: changeTarget(changes),
    detail: changes.map((change) => `${change.kind.padEnd(7)}${repoRelative(change.path)}`).join("\n"),
    icon: deleted ? RiDeleteBinLine : RiFileEditLine,
    status: commandStatus(complete, failed),
    note: null,
  };
};

const commandStatus = (complete: boolean, failed: boolean): StepStatus => {
  if (!complete) return "running";
  return failed ? "failed" : "done";
};

const commandView = (
  entry: Extract<StepEntry, { kind: "tool" }>,
  command: string,
  complete: boolean,
): StepView => {
  const program = programOf(command);
  const result = shellResult(entry.result);
  return {
    key: entry.key,
    label: program.label,
    target: command || entry.name,
    detail: result.output,
    icon: program.icon,
    status: commandStatus(complete, result.failed),
    note: result.clippedFrom ? `Clipped from ${result.clippedFrom.toLocaleString()} characters` : null,
  };
};

const toolView = (entry: Extract<StepEntry, { kind: "tool" }>, complete: boolean): StepView => {
  const decoded = decodeToolArgs(entry.args);
  const changes = fileChanges(decoded);
  if (changes.length > 0) return changeView(entry, changes, complete);
  return commandView(entry, commandFrom(decoded, entry.args), complete);
};

const stepView = (entry: StepEntry, runComplete: boolean): StepView => {
  if (entry.kind === "reasoning") return reasoningView(entry);
  if (entry.kind === "diff") return diffView(entry);
  return toolView(entry, entry.complete || runComplete);
};

export const stepBody = (view: StepView) =>
  [view.target, view.detail].filter((block) => block.trim().length > 0).join("\n\n");

type AlertEntry = Extract<TranscriptEntry, { kind: "warning" | "error" }>;

const isAlertEntry = (entry: TranscriptEntry): entry is AlertEntry =>
  entry.kind === "warning" || entry.kind === "error";

const settledCard = (card: SubagentCard, runComplete: boolean): SubagentCard => {
  if (!runComplete || card.status !== "running") return card;
  return { ...card, status: "error", message: "The Run ended before this Subagent finished." };
};

export type TranscriptRow =
  | {
      readonly kind: "work";
      readonly key: string;
      readonly steps: readonly StepView[];
      readonly foldNoun: "tool call" | "step";
    }
  | { readonly kind: "note"; readonly key: string; readonly text: string }
  | AlertEntry
  | SubagentCard;

export type TranscriptRowKind = TranscriptRow["kind"];

export type TranscriptRowOf<Kind extends TranscriptRowKind> = Extract<TranscriptRow, { kind: Kind }>;

type EntryGroup = NonEmptyArray<TranscriptEntry>;

const appendEntry = (groups: EntryGroup[], entry: TranscriptEntry) => {
  const group = groups.at(-1);
  if (isStep(entry) && group?.every(isStep)) group.push(entry);
  else groups.push([entry]);
  return groups;
};

const groupEntries = (entries: Iterable<TranscriptEntry>) =>
  Array.from(entries).reduce<EntryGroup[]>(appendEntry, []);

const noteRow = (entry: Extract<TranscriptEntry, { kind: "text" }>): Option.Option<TranscriptRow> => {
  const note = stageNote(entry.text);
  if (note) return Option.some({ kind: "note", key: entry.key, text: note });
  if (entry.text.trimStart().startsWith("{")) return Option.none();
  return Option.some({ kind: "note", key: entry.key, text: entry.text });
};

const toRow = (group: EntryGroup, runComplete: boolean): Option.Option<TranscriptRow> => {
  const [first] = group;
  if (isAlertEntry(first)) return Option.some(first);
  if (first.kind === "subagent") return Option.some(settledCard(first, runComplete));
  if (first.kind === "text") return noteRow(first);
  const steps = group.filter(isStep);
  return Option.some({
    kind: "work",
    key: first.key,
    steps: steps.map((entry) => stepView(entry, runComplete)),
    foldNoun: steps.every((entry) => entry.kind === "tool") ? "tool call" : "step",
  });
};

export const transcriptRows = (entries: Iterable<TranscriptEntry>, runComplete: boolean) =>
  groupEntries(entries).flatMap((group) => Option.toArray(toRow(group, runComplete)));

const terminalLine: Partial<Record<RunStatus, string>> = {
  succeeded: "Run finished.",
  declined: "Run declined.",
  failed: "Run failed.",
  crashed: "Run failed.",
  exhausted: "Run failed.",
  interrupted: "Run interrupted.",
};

const maxLineTarget = 72;

const clipTarget = (target: string) =>
  target.length > maxLineTarget ? `${target.slice(0, maxLineTarget - 1)}…` : target;

const workLine = (steps: readonly StepView[]) => {
  const latest = steps.at(-1);
  if (!latest) return "Working…";
  return latest.status === "running"
    ? `Running ${clipTarget(latest.target)}…`
    : `Ran ${clipTarget(latest.target)}`;
};

type RowLines = { readonly [Kind in TranscriptRowKind]: (row: TranscriptRowOf<Kind>) => string };

const rowLine: RowLines = {
  work: (row) => workLine(row.steps),
  note: (row) => firstLine(row.text),
  warning: (row) => row.message,
  error: (row) => row.message,
  subagent: (row) => `${row.name} ${row.status}`,
};

const lineOf = <Kind extends TranscriptRowKind>(kind: Kind, row: TranscriptRowOf<Kind>) => rowLine[kind](row);

export const runLine = (rows: readonly TranscriptRow[], status: RunStatus) => {
  const terminal = terminalLine[status];
  if (terminal) return terminal;
  const last = rows.at(-1);
  if (!last) return "Starting…";
  return lineOf(last.kind, last);
};

export const headingLine = (rows: readonly TranscriptRow[], status: RunStatus, replaying: boolean) =>
  runLine(replaying ? [] : rows, status);

export const statusLine = (entries: Iterable<TranscriptEntry>, status: RunStatus) =>
  runLine(transcriptRows(entries, status !== "running"), status);
