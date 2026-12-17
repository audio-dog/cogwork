// PROTOTYPE — throwaway. The reading view of variant C of the Workflow editor: the Workflow as a
// page that a person reads, for each of the two forms, with what the chat agent changed (wayfinder
// ticket #1536). Delete this file with the other workflow-editor-prototype files.

import { Switch } from "@cogwork/ui/components/switch";
import type { ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { earlierWords } from "./workflow-editor-prototype-variant-c-changes";
import { useVariantC, useWorkflowView } from "./workflow-editor-prototype-variant-c-context";
import { Changed } from "./workflow-editor-prototype-variant-c-marks";
import { AgentPart } from "./workflow-editor-prototype-variant-c-page-agent";
import { AgentChangeBar, SaveBar, StopsBanner } from "./workflow-editor-prototype-variant-c-page-bars";
import { InstructionsPart } from "./workflow-editor-prototype-variant-c-page-instructions";
import { NeedsPart, ResultPart, SendsToPart } from "./workflow-editor-prototype-variant-c-page-parts";
import { WholeText } from "./workflow-editor-prototype-variant-c-page-text";
import { WhenPart } from "./workflow-editor-prototype-variant-c-page-when";

/** The name as the title, and one line of facts: on or off, the last Run, the revision. */
function PageHeader() {
  const { state, actions } = useWorkflowEditor();
  const { meta } = useVariantC();
  const view = useWorkflowView();
  return (
    <header className="flex flex-col gap-2.5">
      <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance">
        <Changed earlier={earlierWords(meta.previous, view, "name")}>{view.name || "Untitled"}</Changed>
      </h1>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Switch
            size="sm"
            aria-label="The Workflow is on"
            checked={state.on}
            onCheckedChange={(on) => actions.setOn(on)}
          />
          {state.on ? "On" : "Off"}
        </span>
        <span aria-hidden>·</span>
        <span>{state.lastRun === null ? "No Run yet" : `Last run ${state.lastRun}`}</span>
        <span aria-hidden>·</span>
        <span className="tabular-nums">Revision {state.revision}</span>
      </div>
    </header>
  );
}

function PageColumn({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <article className="mx-auto flex w-full max-w-[40rem] flex-col gap-7 px-8 pt-9 pb-36 text-sm leading-relaxed">
        {children}
      </article>
    </div>
  );
}

/** WM-04: a Workflow that starts a Run. */
function RunPage() {
  return (
    <PageColumn>
      <StopsBanner />
      <PageHeader />
      <WhenPart />
      <AgentPart />
      <NeedsPart />
      <InstructionsPart>Instructions</InstructionsPart>
      <ResultPart />
      <WholeText />
    </PageColumn>
  );
}

/** WM-04: a Workflow that sends a message to a chat thread. It has no setting of an agent. */
function MessagePage() {
  return (
    <PageColumn>
      <StopsBanner />
      <PageHeader />
      <SendsToPart />
      <WhenPart />
      <InstructionsPart>Message</InstructionsPart>
      <WholeText />
    </PageColumn>
  );
}

/** A new Workflow has no text to read yet: the chat agent writes the first one. */
function EmptyPage() {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-8 pb-16">
      <p className="text-sm text-muted-foreground">Tell the chat agent what this Workflow must do.</p>
    </div>
  );
}

/** The front matter does not parse, so the page has no setting to show: the reason, and the text. */
function UnreadablePage() {
  const { state, meta } = useWorkflowEditor();
  return (
    <PageColumn>
      {meta.reading.kind === "refused" && (
        <p className="text-destructive">
          The editor cannot read this text. {meta.reading.refusal.message}
          {meta.reading.refusal.line !== null && `, at line ${meta.reading.refusal.line}`}.
        </p>
      )}
      <pre className="overflow-auto rounded-md border border-border/70 bg-muted/45 p-3 font-mono text-[0.6875rem] leading-relaxed whitespace-pre-wrap select-text">
        {state.text}
      </pre>
    </PageColumn>
  );
}

function Page() {
  const { meta } = useWorkflowEditor();
  const variant = useVariantC();
  if (variant.meta.isNew) return <EmptyPage />;
  if (meta.view === null) return <UnreadablePage />;
  if (meta.view.form === "message") return <MessagePage />;
  return <RunPage />;
}

export function ReadingView() {
  return (
    <section aria-label="Workflow" className="relative flex min-w-0 flex-1 flex-col">
      <AgentChangeBar />
      <Page />
      <SaveBar />
    </section>
  );
}
