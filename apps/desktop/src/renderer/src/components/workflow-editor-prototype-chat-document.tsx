// PROTOTYPE — throwaway. How a Workflow document shows where a person only reads it: the whole text
// with line numbers, the line diff of two revisions, and the instructions with a chip for each
// mention (wayfinder ticket #1536). The cards of the chat thread and the review page of an import
// use them. Delete this file with the other workflow-editor-prototype files.

import { cn } from "@cogwork/ui/lib/utils";
import { RiBookOpenLine, RiPlugLine, RiToolsLine } from "@remixicon/react";
import { Fragment } from "react";

import type { DiffLine } from "./workflow-editor-prototype-chat-diff";
import { type Mention, type MentionKind, mentionNamed } from "./workflow-editor-prototype-data";

const frame = "rounded-md border border-border/70 bg-muted/45";
const mono = "font-mono text-[0.6875rem] leading-relaxed select-text";
const lineNumber = "text-right tabular-nums select-none";
const lineText = "block min-h-[1lh] font-mono wrap-anywhere whitespace-pre-wrap";

/** The whole text of a document, read-only. `markedLine` is the line that a refusal names, from 1. */
export function DocumentText({
  text,
  markedLine = null,
  className,
}: {
  text: string;
  markedLine?: number | null;
  className?: string;
}) {
  const lines = text.replace(/\n$/, "").split("\n");
  return (
    <section
      aria-label="Workflow document"
      dir="ltr"
      className={cn(frame, mono, "cursor-text overflow-auto overscroll-contain py-1.5", className)}
    >
      {lines.map((line, index) => (
        // A line has no id: its number is its name.
        <div
          key={index}
          data-marked={index + 1 === markedLine ? "" : undefined}
          className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 px-2.5 data-marked:bg-destructive/10"
        >
          <span
            aria-hidden
            className={cn(
              lineNumber,
              index + 1 === markedLine ? "text-destructive" : "text-muted-foreground/70",
            )}
          >
            {index + 1}
          </span>
          <code
            className={cn(lineText, index + 1 === markedLine ? "text-destructive" : "text-foreground/90")}
          >
            {line}
          </code>
        </div>
      ))}
    </section>
  );
}

const diffSigns = { same: " ", removed: "-", added: "+" };

function DiffRow({ line }: { line: DiffLine }) {
  return (
    <div
      className={cn(
        "grid grid-cols-[0.75rem_2rem_minmax(0,1fr)] gap-x-2 px-2.5",
        line.kind === "removed" && "bg-destructive/10 text-destructive",
        line.kind === "added" && "text-success-foreground bg-success/10",
        line.kind === "same" && "text-muted-foreground",
      )}
    >
      <span aria-hidden className="text-center select-none">
        {diffSigns[line.kind]}
      </span>
      <span aria-hidden className={cn(lineNumber, "opacity-70")}>
        {line.line}
      </span>
      <code className={lineText}>
        {line.kind !== "same" && <span className="sr-only">{line.kind}: </span>}
        {line.text}
      </code>
    </div>
  );
}

/** The hunks of a line diff: removed and added lines, with the lines around them. */
export function DiffView({ hunks }: { hunks: ReadonlyArray<ReadonlyArray<DiffLine>> }) {
  return (
    <section
      aria-label="Changed lines"
      dir="ltr"
      className={cn(frame, mono, "max-h-80 cursor-text overflow-auto overscroll-contain py-1.5")}
    >
      {hunks.map((hunk, index) => (
        // A hunk has no id: its place in the diff is its name.
        <Fragment key={index}>
          {index > 0 && (
            <div aria-hidden className="px-2.5 py-0.5 text-center text-muted-foreground/60 select-none">
              ⋯
            </div>
          )}
          {hunk.map((line) => (
            <DiffRow key={`${line.kind}:${line.line}`} line={line} />
          ))}
        </Fragment>
      ))}
    </section>
  );
}

const mentionIcons = { tool: RiToolsLine, skill: RiBookOpenLine, server: RiPlugLine };

const mentionKindLabels: Readonly<Record<MentionKind, string>> = {
  tool: "Cogwork Tool",
  skill: "Skill",
  server: "MCP server",
};

/** A mention in the instructions: a Cogwork Tool, a Skill, or an MCP server. */
export function MentionChip({ mention }: { mention: Mention }) {
  const Icon = mentionIcons[mention.kind];
  return (
    <span
      title={`${mentionKindLabels[mention.kind]}: ${mention.description}`}
      className="mx-px inline-flex items-center gap-1 rounded-md border border-border/70 bg-muted/60 px-1.5 align-baseline font-mono text-[0.75rem] leading-5 whitespace-nowrap text-foreground"
    >
      <Icon aria-hidden className="size-3 shrink-0 text-muted-foreground" />
      <span className="sr-only">{mentionKindLabels[mention.kind]} </span>
      {mention.name}
    </span>
  );
}

const codeSpans = /`([^`\n]+)`/g;

/** The text cut at each code span. The parts at odd places are code spans, with their backticks. */
function partsOf(text: string) {
  const matches = [...text.matchAll(codeSpans)];
  const cuts = [0, ...matches.flatMap((match) => [match.index, match.index + match[0].length]), text.length];
  return cuts
    .slice(0, -1)
    .flatMap((start, index) =>
      start === cuts[index + 1]
        ? []
        : [{ start, code: index % 2 === 1, text: text.slice(start, cuts[index + 1]) }],
    );
}

function CodeSpan({ text }: { text: string }) {
  const name = text.slice(1, -1);
  const mention = mentionNamed(name);
  if (mention) return <MentionChip mention={mention} />;
  return <code className="rounded-sm bg-muted px-1 font-mono text-[0.8em]">{name}</code>;
}

/**
 * The lines of a paragraph and of a list item as one line each, so that the pane wraps the text and
 * the file does not.
 */
const unwrapped = (body: string) =>
  body
    .trim()
    .replace(/([^\n])\n(?!\n|[-*] |\d+\. |#|>|\||```|\s)/g, "$1 ")
    .replace(/([^\n])\n {2,}(?![-*] |\d+\. )(?=\S)/g, "$1 ");

/** The instructions of a Workflow, read-only, with a chip for each mention. */
export function MentionedText({ body, className }: { body: string; className?: string }) {
  return (
    <div className={cn("text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap select-text", className)}>
      {partsOf(unwrapped(body)).map((part) =>
        part.code ? (
          <CodeSpan key={part.start} text={part.text} />
        ) : (
          <Fragment key={part.start}>{part.text}</Fragment>
        ),
      )}
    </div>
  );
}
