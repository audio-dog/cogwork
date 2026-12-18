// PROTOTYPE — throwaway. The bars of the reading view of variant C of the Workflow editor: the
// change of the chat agent with "Keep" and "Undo", the Diagnostics that stop the Workflow, and the
// save of a change by hand (wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files.

import { Alert, AlertDescription, AlertTitle } from "@cogwork/ui/components/alert";
import { Button } from "@cogwork/ui/components/button";
import { RiArrowGoBackLine, RiCheckLine, RiErrorWarningFill, RiSparkling2Line } from "@remixicon/react";
import type { ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { Refusal } from "./workflow-editor-prototype-document-read";
import { useVariantC } from "./workflow-editor-prototype-variant-c-context";

const changeWords = (count: number, wrote: boolean) => {
  if (wrote) return "The chat agent wrote this Workflow";
  if (count === 0) return "The chat agent changed the text";
  return `The chat agent changed ${count} ${count === 1 ? "thing" : "things"}`;
};

/**
 * WM-70: the last revision is from the chat agent. The marks stay on the page until the person
 * keeps the change or goes back to the revision before it.
 */
export function AgentChangeBar() {
  const { state, actions } = useWorkflowEditor();
  const { meta } = useVariantC();
  if (state.agentChange === null) return null;
  const wrote = state.agentChange.previousRevision === 0;
  return (
    <div className="@container flex h-10 shrink-0 items-center gap-2 border-b bg-success/10 px-4 text-sm motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0">
      <RiSparkling2Line aria-hidden className="hidden size-4 shrink-0 text-muted-foreground @md:block" />
      <p className="min-w-0 flex-1 truncate">
        <span className="font-medium">{changeWords(meta.changeCount, wrote)}</span>
        {!wrote && (
          <span className="ms-2 hidden text-xs text-muted-foreground tabular-nums @lg:inline">
            Revision {state.agentChange.previousRevision} → {state.revision}
          </span>
        )}
      </p>
      <Button size="xs" variant="ghost" onClick={() => actions.undoAgentChange()}>
        <RiArrowGoBackLine data-icon="inline-start" />
        Undo
      </Button>
      <Button size="xs" onClick={() => actions.acceptAgentChange()}>
        <RiCheckLine data-icon="inline-start" />
        Keep
      </Button>
    </div>
  );
}

/** The sentence that the page puts in the conversation for the person. */
const correctionRequest = "Correct what stops this Workflow";

/** WM-22: a Diagnostic stops the Workflow. Its Runs wait until the cause goes. */
export function StopsBanner() {
  const { meta } = useWorkflowEditor();
  const variant = useVariantC();
  const stops = meta.diagnostics.filter((diagnostic) => diagnostic.class === "stops");
  if (stops.length === 0) return null;
  return (
    <Alert variant="warning">
      <RiErrorWarningFill />
      <AlertTitle className="text-foreground">This Workflow does not run</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-2.5">
        <ul className="flex flex-col gap-0.5">
          {stops.map((diagnostic) => (
            <li key={diagnostic.message}>{diagnostic.message}.</li>
          ))}
        </ul>
        <Button
          size="xs"
          variant="outline"
          disabled={variant.state.runningTurn !== null}
          onClick={() => variant.actions.send(correctionRequest)}
        >
          Ask the agent to correct it
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function FloatingBar({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-16 z-10 flex justify-center px-4">
      <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-xl border bg-background py-1.5 ps-3.5 pe-1.5 text-sm shadow-lg motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2">
        {children}
      </div>
    </div>
  );
}

function SaveButtons() {
  const { actions } = useWorkflowEditor();
  return (
    <>
      <Button size="sm" variant="ghost" onClick={actions.discard}>
        Discard
      </Button>
      <Button size="sm" onClick={actions.save}>
        Save
      </Button>
    </>
  );
}

/** WM-22: the save refuses a text that does not decode, with the place. */
function RefusedSave({ refusal }: { refusal: Refusal }) {
  return (
    <FloatingBar>
      <p className="min-w-0 flex-1 text-destructive">
        The save refused the text. {refusal.message}
        {refusal.line !== null && `, at line ${refusal.line}`}.
      </p>
      <SaveButtons />
    </FloatingBar>
  );
}

/** WM-21: a different session saved a revision after the editor read the Workflow. */
function NewerRevision() {
  const { actions } = useWorkflowEditor();
  return (
    <FloatingBar>
      <p className="min-w-0 flex-1 font-medium">A newer revision exists</p>
      <Button size="sm" onClick={actions.reloadNewest}>
        Reload
      </Button>
    </FloatingBar>
  );
}

/** After a change by hand: "Save" and "Discard", and what the daemon answered to the last save. */
export function SaveBar() {
  const { state } = useWorkflowEditor();
  const { meta } = useVariantC();
  if (meta.isNew || state.save.kind === "saved") return null;
  if (state.save.kind === "conflict") return <NewerRevision />;
  if (state.save.kind === "refused") return <RefusedSave refusal={state.save.refusal} />;
  return (
    <FloatingBar>
      <p className="min-w-0 flex-1 text-muted-foreground">Not saved</p>
      <SaveButtons />
    </FloatingBar>
  );
}
