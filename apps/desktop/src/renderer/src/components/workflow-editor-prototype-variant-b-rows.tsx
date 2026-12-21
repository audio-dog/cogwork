// PROTOTYPE — throwaway. The rows behind the text field of variant B of the Workflow editor
// prototype (wayfinder ticket #1536): one row for each line of the document, with its number, its
// mark, its syntax colour, and the fade of a form write. Delete this file with the other
// workflow-editor-prototype files.

import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiCloseCircleFill, RiErrorWarningFill, RiLightbulbLine } from "@remixicon/react";
import type { ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { OpenMenu } from "./workflow-editor-prototype-variant-b-completion";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import { linesOf } from "./workflow-editor-prototype-variant-b-lines";
import { paintSyntax } from "./workflow-editor-prototype-variant-b-paint";
import {
  type LineMark,
  type ProblemKind,
  problemLabels,
} from "./workflow-editor-prototype-variant-b-problems";
import { closingFenceOf, linePartOf, tokensOfLine } from "./workflow-editor-prototype-variant-b-syntax";

export function MarkIcon({ kind }: { kind: ProblemKind }) {
  if (kind === "refused") return <RiCloseCircleFill />;
  if (kind === "stops") return <RiErrorWarningFill />;
  return <RiLightbulbLine />;
}

function GutterMark({ mark }: { mark: LineMark }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="wfb-mark" data-kind={mark.kind} />}>
        <MarkIcon kind={mark.kind} />
      </TooltipTrigger>
      <TooltipContent side="top" align="start" className="max-w-sm flex-col items-start gap-1">
        {mark.problems.map((problem) => (
          <span key={`${problem.kind}:${problem.message}`}>
            <span className="opacity-70">{problemLabels[problem.kind]}. </span>
            {problem.message}
          </span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

function LineGutter({ number, children }: { number: number; children: ReactNode }) {
  const { meta } = useDocumentEditor();
  return (
    <span
      className="wfb-gutter"
      data-change={meta.agentChanges?.changed.get(number)}
      data-cut={meta.agentChanges?.cuts.includes(number) || undefined}
    >
      {children}
      {number}
    </span>
  );
}

/**
 * The place of the open menu: a copy of the line with no colour, above the row, with an element
 * around the text that a choice replaces. The element is the anchor of the menu. It is not in the
 * text of the row, because an element in a line can change where the line wraps.
 */
function MenuPlace({ text, menu }: { text: string; menu: OpenMenu }) {
  return (
    <span className="wfb-text wfb-place">
      {text.slice(0, menu.from)}
      <span className="wfb-anchor">{text.slice(menu.from, menu.to)}</span>
      {text.slice(menu.to)}
    </span>
  );
}

/** One line of the document. Its text is one text node, which `paintSyntax` colours. */
function DocumentLine({ number, text }: { number: number; text: string }) {
  const { state, meta } = useDocumentEditor();
  const mark = meta.marks.get(number);
  return (
    <div
      className="wfb-text wfb-row"
      data-line={number}
      data-mark={mark?.kind}
      data-marked={state.markedLine === number || undefined}
      data-current={state.position.line === number || undefined}
    >
      <LineGutter number={number}>{mark && <GutterMark mark={mark} />}</LineGutter>
      {text}
      {state.menu?.line === number && <MenuPlace text={text} menu={state.menu} />}
      {state.flash.lines.includes(number) && <span key={`fade-${state.flash.id}`} className="wfb-flash" />}
      {state.flash.cuts.includes(number) && <span key={`cut-${state.flash.id}`} className="wfb-flash-cut" />}
    </div>
  );
}

/** The layer behind the text field. A screen reader reads the text field, not this copy. */
export function DocumentRows() {
  const { state } = useWorkflowEditor();
  const closingFence = closingFenceOf(state.text);
  const lines = linesOf(state.text);
  const tokens = lines.map((line, index) => tokensOfLine(line, linePartOf(index, closingFence)));
  return (
    // React calls the ref again when the tokens are new, so the highlights follow each text.
    <div className="wfb-rows" aria-hidden="true" ref={(rows) => paintSyntax(rows, tokens)}>
      {lines.map((text, index) => (
        // A line has no id: its place in the document is its name.
        <DocumentLine key={index} number={index + 1} text={text} />
      ))}
    </div>
  );
}
