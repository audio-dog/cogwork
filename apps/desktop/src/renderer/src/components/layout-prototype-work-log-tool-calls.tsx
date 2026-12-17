// PROTOTYPE — throwaway. The tool calls of the work log of the chat home layout prototype (wayfinder
// ticket #1535): the result of one call, its row, and the group that lists the calls, after
// `TimelineWorkGroupRows.tsx`, `TimelineWorkEntryRow.tsx`, `V2ItemInspector.tsx`, `CommandBlock.tsx`,
// `CommandOutputPanel.tsx`, `FileReadResult.tsx`, `FileSearchResults.tsx` and `FileToolResult.tsx`
// of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { highlightLines } from "@cogwork/ui/lib/highlighter";
import { cn } from "@cogwork/ui/lib/utils";
import { RiCloseLine, RiExternalLinkLine } from "@remixicon/react";
import { Fragment, type ReactNode, use } from "react";

import type { ToolCall } from "./layout-prototype-chat-tools";
import { usePrototype } from "./layout-prototype-context";
import type { WorkToolCall } from "./layout-prototype-timeline-rows";
import {
  actionIcon,
  actionOf,
  callFailed,
  callLabel,
  callPending,
  failedLabel,
} from "./layout-prototype-work-log-summaries";
import {
  DisclosureChevron,
  focusRing,
  GroupedRows,
  LiveWorkGroup,
  mono,
  ShimmerText,
  useRowClassName,
  WorkIcon,
  WorkLogLine,
} from "./layout-prototype-work-log-visual-system";

// ---------------------------------------------------------------------------------------------
// A9, C10, C11, C19: the result of one call
// ---------------------------------------------------------------------------------------------

interface CodeToken {
  readonly value: string;
  readonly className?: string | undefined;
}

function codeLanguageOf(path: string) {
  switch (path.split(".").at(-1)) {
    case "tsx":
      return "tsx";
    case "ts":
      return "ts";
    case "json":
      return "json";
    case "md":
      return "markdown";
    case "sh":
      return "shell";
    default:
      return undefined;
  }
}

const plainLines = (code: string): ReadonlyArray<ReadonlyArray<CodeToken>> =>
  code
    .replace(/\n$/, "")
    .split("\n")
    .map((value) => [{ value }]);

const codeLines = (code: string, lang: string | undefined): ReadonlyArray<ReadonlyArray<CodeToken>> =>
  lang === undefined ? plainLines(code) : highlightLines(code, lang);

function CodeTokens({ tokens }: { tokens: ReadonlyArray<CodeToken> }) {
  return tokens.map((token, index) =>
    token.className ? (
      <span key={`${index}:${token.value}`} className={cn("th-token", `th-${token.className}`)}>
        {token.value}
      </span>
    ) : (
      <Fragment key={`${index}:${token.value}`}>{token.value}</Fragment>
    ),
  );
}

/** `ShellCommandBlock` of t3code, with the `$` of `CommandBlock`. */
function ShellCommand({ command }: { command: string }) {
  return (
    <div className="text-foreground/85">
      <span aria-hidden className="mr-2 text-muted-foreground select-none">
        $
      </span>
      {codeLines(command.trim(), "shell").map((tokens, line) => (
        <Fragment key={line}>
          {line > 0 && "\n"}
          <CodeTokens tokens={tokens} />
        </Fragment>
      ))}
    </div>
  );
}

function NoOutput() {
  return <div className="text-muted-foreground italic">No output.</div>;
}

/** `CommandOutputPanel` of t3code: nothing while the command runs, then its output. */
function CommandOutput({ call }: { call: ToolCall<"bash"> }) {
  if (call.output === undefined) return call.failed ? <NoOutput /> : null;
  if (call.output.output.trim() === "") return <NoOutput />;
  return <div className="max-h-80 overflow-auto text-muted-foreground">{call.output.output}</div>;
}

/** C10: `ToolCallBody` of t3code for a command. */
function CommandDetails({ call }: { call: ToolCall<"bash"> }) {
  const { output } = call;
  return (
    <div className={cn("ms-1 mt-0.5 mb-1.5 flex flex-col gap-1.5 pb-2", mono)}>
      <ShellCommand command={call.input.command} />
      <CommandOutput call={call} />
      {output !== undefined && output.exitCode !== 0 && (
        <div className="text-destructive">exit {output.exitCode}</div>
      )}
    </div>
  );
}

const fileFrame = "rounded-md border border-border/70 bg-muted/45";
const fileText = "font-mono text-[0.6875rem] leading-relaxed select-text";
const fileGrid = "grid grid-cols-[auto_minmax(0,1fr)] gap-x-3";
const lineNumber = "text-right tabular-nums select-none";

/** `FileToolResultPath` of t3code: the folder is muted, the file name stays in view. */
function FilePath({ path }: { path: string }) {
  const slash = path.lastIndexOf("/");
  return (
    <span className="flex min-w-0 items-baseline overflow-hidden">
      {slash >= 0 && (
        <span className="min-w-0 truncate text-muted-foreground/70 [direction:rtl]">
          <bdi dir="ltr">{path.slice(0, slash + 1)}</bdi>
        </span>
      )}
      <span className="max-w-full shrink-0 truncate text-foreground/90">{path.slice(slash + 1)}</span>
    </span>
  );
}

function lineRange(start: number, end: number) {
  if (start === end) return { visible: `L${start}`, spoken: `Line ${start}` };
  return { visible: `L${start}-${end}`, spoken: `Lines ${start}–${end}` };
}

function LineRange({ start, count }: { start: number; count: number }) {
  const range = lineRange(start, start + count - 1);
  return (
    <span className="shrink-0 text-muted-foreground tabular-nums">
      <span aria-hidden>{range.visible}</span>
      <span className="sr-only">{range.spoken}</span>
    </span>
  );
}

/** C11: `FileReadResult` of t3code. */
function FileReadDetails({ call }: { call: ToolCall<"read_file"> }) {
  if (call.output === undefined) return null;
  const { startLine, path } = call.input;
  const lines = codeLines(call.output.content, codeLanguageOf(path));
  return (
    <div className="ms-1 mt-0.5 mb-1.5 pb-2">
      <section className={cn(fileFrame, fileText)}>
        <div className="flex min-w-0 items-baseline justify-between gap-2 border-b border-border/60 px-2.5 py-1.5">
          <FilePath path={path} />
          {startLine !== undefined && <LineRange start={startLine} count={lines.length} />}
        </div>
        <section
          aria-label="File contents"
          dir="ltr"
          className="max-h-64 cursor-text overflow-auto overscroll-contain rounded-b-md px-2.5 py-1.5"
        >
          <div className={startLine === undefined ? "grid grid-cols-1" : fileGrid}>
            {lines.map((tokens, index) => (
              <div key={index} className="contents">
                {startLine !== undefined && (
                  <span aria-hidden className={cn(lineNumber, "text-muted-foreground/80")}>
                    {startLine + index}
                  </span>
                )}
                <code className="block min-h-[1lh] font-mono wrap-anywhere whitespace-pre-wrap text-foreground/90">
                  <CodeTokens tokens={tokens} />
                </code>
              </div>
            ))}
          </div>
        </section>
        {call.output.note !== undefined && (
          <p className="border-t border-border/60 px-2.5 py-1.5 wrap-anywhere whitespace-pre-wrap text-muted-foreground">
            {call.output.note}
          </p>
        )}
      </section>
    </div>
  );
}

/** The pattern as literal text, so that no pattern can throw or hang the render. */
function patternMatcher(pattern: string) {
  if (pattern.trim() === "") return undefined;
  return new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
}

/** The text of a line, cut at each match. The parts at odd places are matches. */
function highlightedParts(text: string, matcher: RegExp | undefined) {
  const matches = matcher === undefined ? [] : [...text.matchAll(matcher)].filter((match) => match[0] !== "");
  const cuts = [0, ...matches.flatMap((match) => [match.index, match.index + match[0].length]), text.length];
  return cuts
    .slice(0, -1)
    .flatMap((start, index) =>
      start === cuts[index + 1]
        ? []
        : [{ text: text.slice(start, cuts[index + 1]), highlighted: index % 2 === 1, start }],
    );
}

function MatchedLine({ text, matcher }: { text: string; matcher: RegExp | undefined }) {
  return highlightedParts(text, matcher).map((part) =>
    part.highlighted ? (
      <mark key={part.start} className="rounded-xs bg-warning/20 text-foreground">
        {part.text}
      </mark>
    ) : (
      <Fragment key={part.start}>{part.text}</Fragment>
    ),
  );
}

/** C11: `FileSearchResults` of t3code: the matches grouped by file. */
function FileSearchDetails({ call }: { call: ToolCall<"search_files"> }) {
  if (call.output === undefined) return null;
  const matcher = patternMatcher(call.input.pattern);
  return (
    <div className="ms-1 mt-0.5 mb-1.5 pb-2">
      <div className={cn("max-h-96 divide-y divide-border/60 overflow-y-auto", fileFrame, fileText)}>
        {call.output.files.map((file) => (
          <section key={file.path} className="min-w-0 px-2.5 py-1.5">
            <div className="flex min-w-0 items-baseline gap-2">
              <FilePath path={file.path} />
              {file.matches.length > 1 && (
                <span className="shrink-0 text-muted-foreground/60 tabular-nums">
                  {file.matches.length} matches
                </span>
              )}
            </div>
            <div className={cn("mt-0.5", fileGrid)}>
              {file.matches.map((match) => (
                <div key={match.line} className="contents">
                  <span className={cn(lineNumber, "text-muted-foreground/45")}>{match.line}</span>
                  <span className="line-clamp-3 break-words whitespace-pre-wrap text-muted-foreground">
                    <MatchedLine text={match.preview.trim()} matcher={matcher} />
                  </span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** C11: the file of an edit, its counts, and "Open diff" (`V2ItemInspector.tsx`). */
function FileEditDetails({ call }: { call: ToolCall<"edit_file"> }) {
  const { actions } = usePrototype();
  const { output } = call;
  return (
    <div className="my-0.5 ms-1 flex flex-col gap-1 text-xs">
      <div className={cn("wrap-anywhere text-foreground", mono)}>{call.input.path}</div>
      <div className="flex items-center gap-2">
        {output !== undefined && (
          <span>
            <span className="sr-only">
              {output.additions} additions, {output.deletions} deletions
            </span>
            <span aria-hidden className="text-success-foreground">
              +{output.additions.toLocaleString("en-US")}
            </span>{" "}
            <span aria-hidden className="text-destructive">
              -{output.deletions.toLocaleString("en-US")}
            </span>
          </span>
        )}
        <Button size="xs" variant="outline" onClick={() => actions.showPanelTab("diff")}>
          Open diff
        </Button>
      </div>
    </div>
  );
}

/** C19: the query and the results of a web search, as links. */
function WebSearchDetails({ call }: { call: ToolCall<"web_search"> }) {
  return (
    <div className="ms-1 mt-0.5 mb-1.5 flex flex-col gap-2 pb-2 text-xs">
      <div className={cn("text-foreground/85", mono)}>{call.input.query}</div>
      {call.output !== undefined && call.output.results.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {call.output.results.map((result) => (
            <li key={result.url}>
              <a
                href={result.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
              >
                {result.title}
                <RiExternalLinkLine aria-hidden className="size-3" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const fileNameOf = (path: string) => path.split("/").at(-1) ?? path;

function ViewedImageDetails({ call }: { call: ToolCall<"view_image"> }) {
  if (call.output === undefined) return null;
  return (
    <div className="ms-1 mt-1">
      <img
        src={call.output.url}
        alt={fileNameOf(call.input.path)}
        className="max-h-64 max-w-full rounded-lg border border-border/60 object-contain"
      />
    </div>
  );
}

function ToolCallDetails({ call }: { call: WorkToolCall }) {
  switch (call.name) {
    case "bash":
      return <CommandDetails call={call} />;
    case "read_file":
      return <FileReadDetails call={call} />;
    case "search_files":
      return <FileSearchDetails call={call} />;
    case "edit_file":
      return <FileEditDetails call={call} />;
    case "web_search":
      return <WebSearchDetails call={call} />;
    case "view_image":
      return <ViewedImageDetails call={call} />;
  }
}

/** A9: one call, a row that expands to show its result. */
export function ToolCallRow({ call, summary }: { call: WorkToolCall; summary?: string }) {
  const rowClassName = useRowClassName();
  const live = use(LiveWorkGroup) && callPending(call);
  const failed = callFailed(call);
  const label = summary ?? callLabel(call, live);
  return (
    <Collapsible className={rowClassName} data-tool-call={call.name}>
      <CollapsibleTrigger
        aria-label={failed ? failedLabel(label) : undefined}
        className={cn("group/call flex w-full min-w-0 cursor-pointer text-left", focusRing)}
      >
        <WorkLogLine
          icon={
            <WorkIcon icon={actionIcon(actionOf(call))} className={cn(failed && "text-destructive/70")} />
          }
          label={live ? <ShimmerText>{label}</ShimmerText> : label}
          trailing={
            <>
              {failed && <RiCloseLine aria-hidden className="size-3 shrink-0 text-destructive/70" />}
              <DisclosureChevron group="call" />
            </>
          }
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="cursor-auto">
        <ToolCallDetails call={call} />
      </CollapsibleContent>
    </Collapsible>
  );
}

/** A8: the list of an expanded group. It scrolls inside `min(18rem, 50dvh)`. */
function ToolCallList({ calls }: { calls: ReadonlyArray<WorkToolCall> }) {
  return (
    <section
      aria-label="Tool calls"
      className="max-h-[min(18rem,50dvh)] scroll-fade-y scroll-py-6 scrollbar-gutter-stable overflow-x-hidden overflow-y-auto rounded-md"
    >
      <GroupedRows value>
        <div className="flex min-w-0 flex-col">
          {calls.map((call) => (
            <ToolCallRow key={call.id} call={call} />
          ))}
        </div>
      </GroupedRows>
    </section>
  );
}

/** A8: a group of calls: its header, and the list that the header opens. */
export function ToolGroup({
  calls,
  label,
  children,
}: {
  calls: ReadonlyArray<WorkToolCall>;
  label: string | undefined;
  children: ReactNode;
}) {
  const rowClassName = useRowClassName();
  return (
    <Collapsible className="flex min-w-0 flex-col">
      <CollapsibleTrigger aria-label={label} className={cn(rowClassName, "cursor-pointer", focusRing)}>
        {children}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ToolCallList calls={calls} />
      </CollapsibleContent>
    </Collapsible>
  );
}

/** A19: the images that `view_image` read, below their group. */
export function ViewedImages({ calls }: { calls: ReadonlyArray<WorkToolCall> }) {
  const images = calls.flatMap((call) =>
    call.name === "view_image" && call.output !== undefined
      ? [{ id: call.id, src: call.output.url, alt: fileNameOf(call.input.path) }]
      : [],
  );
  if (images.length === 0) return null;
  return (
    <div className="flex flex-wrap items-start gap-2 px-0.5">
      {images.map((image) => (
        <img
          key={image.id}
          src={image.src}
          alt={image.alt}
          className="max-h-40 max-w-full rounded-lg border border-border/60 object-contain"
        />
      ))}
    </div>
  );
}
