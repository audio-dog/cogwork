// PROTOTYPE — throwaway. A plain outline of the open Workflow, which each variant of the editor
// shows until its own agent builds it (wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files, or earlier, when no variant uses it.

import { Badge } from "@cogwork/ui/components/badge";
import type { ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { describeTrigger } from "./workflow-editor-prototype-document-check";

function OutlineHeading({ children }: { children: ReactNode }) {
  return <h2 className="text-xs font-medium text-muted-foreground">{children}</h2>;
}

function TriggerSentences() {
  const { meta } = useWorkflowEditor();
  const triggers = meta.view?.triggers ?? [];
  return (
    <section className="flex flex-col gap-1.5">
      <OutlineHeading>Triggers</OutlineHeading>
      <ul className="flex flex-col gap-1 text-sm">
        {triggers.map((trigger, index) => (
          // A Trigger has no id: its place in the list is its name in a path.
          <li key={index}>{describeTrigger(trigger)}</li>
        ))}
      </ul>
    </section>
  );
}

function DiagnosticLines() {
  const { meta } = useWorkflowEditor();
  if (meta.diagnostics.length === 0) return null;
  return (
    <section className="flex flex-col gap-1.5">
      <OutlineHeading>Diagnostics</OutlineHeading>
      <ul className="flex flex-col gap-1 text-sm">
        {meta.diagnostics.map((diagnostic) => (
          <li
            key={`${diagnostic.path.join(".")}:${diagnostic.message}`}
            className="flex items-baseline gap-2"
          >
            <Badge variant={diagnostic.class === "stops" ? "destructive" : "outline"}>
              {diagnostic.class === "stops" ? "Stops" : "Advice"}
            </Badge>
            {diagnostic.message}
          </li>
        ))}
      </ul>
    </section>
  );
}

function RefusalLine() {
  const { meta } = useWorkflowEditor();
  if (meta.reading.kind === "decoded") return null;
  const { refusal } = meta.reading;
  return (
    <p className="text-sm text-destructive">
      A save refuses this text: {refusal.message}
      {refusal.line !== null && ` (line ${refusal.line})`}
    </p>
  );
}

/** The name, the form, the Triggers, the Diagnostics and the text of the open Workflow. */
export function WorkflowOutline({ children }: { children: ReactNode }) {
  const { state, meta } = useWorkflowEditor();
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-auto p-8">
      <header className="flex items-center gap-3">
        <h1 className="text-lg font-semibold">{meta.view?.name ?? "Untitled"}</h1>
        <Badge variant="outline">
          {meta.view?.form === "message" ? "Sends a message to a thread" : "Starts a Run"}
        </Badge>
        <span className="text-xs text-muted-foreground">Revision {state.revision}</span>
        <span className="ml-auto text-xs font-medium text-muted-foreground">{children}</span>
      </header>
      <RefusalLine />
      <TriggerSentences />
      <DiagnosticLines />
      <section className="flex flex-col gap-1.5">
        <OutlineHeading>Instructions</OutlineHeading>
        <pre className="font-mono text-xs leading-5 whitespace-pre-wrap">{state.body}</pre>
      </section>
    </div>
  );
}
