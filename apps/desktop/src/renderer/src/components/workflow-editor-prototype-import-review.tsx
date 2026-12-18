// PROTOTYPE — throwaway. The second step of an import of a Workflow: what the person must know
// before the Workflow exists, or the refusal of a text that does not decode (wayfinder ticket
// #1536). Delete this file with the other workflow-editor-prototype files.

import { Alert, AlertDescription, AlertTitle } from "@cogwork/ui/components/alert";
import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { RiArrowDownSLine, RiArrowRightSLine, RiCloseCircleLine } from "@remixicon/react";

import { DocumentText } from "./workflow-editor-prototype-chat-document";
import type { Refusal, WorkflowView } from "./workflow-editor-prototype-document-read";
import { AgentSection, MessageSection } from "./workflow-editor-prototype-import-agent";
import { useWorkflowImport } from "./workflow-editor-prototype-import-context";
import {
  DiagnosticsSection,
  InstructionsSection,
  NameChoice,
  RequirementsSection,
  TriggersSection,
} from "./workflow-editor-prototype-import-sections";

const nameOf = (view: WorkflowView | null) => (view === null || view.name === "" ? "Untitled" : view.name);

/** The name of the Workflow that the import makes, its form, and where the text is from. */
function ReviewHeader({ view }: { view: WorkflowView | null }) {
  const { state, actions } = useWorkflowImport();
  return (
    <header className="flex items-start gap-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h2 className="truncate text-lg leading-tight font-semibold">{nameOf(view)}</h2>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {view !== null && (
            <Badge variant="outline">
              {view.form === "message" ? "Sends a message to a thread" : "Starts a Run"}
            </Badge>
          )}
          <span className="truncate font-mono">{state.fileName ?? "Pasted text"}</span>
        </div>
      </div>
      <Button size="xs" variant="outline" className="ms-auto shrink-0" onClick={actions.changeText}>
        Change the text
      </Button>
    </header>
  );
}

const pathWords = (refusal: Refusal) => (refusal.path.length === 0 ? "" : `${refusal.path.join(".")} · `);

/** WM-22: a text that does not decode is refused, with the path. The line of the refusal is marked. */
function RefusedText({ refusal }: { refusal: Refusal }) {
  const { meta } = useWorkflowImport();
  return (
    <>
      <Alert variant="error">
        <RiCloseCircleLine aria-hidden />
        <AlertTitle>This text does not decode</AlertTitle>
        <AlertDescription>
          {refusal.message}
          <span className="block font-mono text-xs text-muted-foreground">
            {pathWords(refusal)}
            {refusal.line === null ? "No line" : `line ${refusal.line}`}
          </span>
        </AlertDescription>
      </Alert>
      <DocumentText text={meta.importText} markedLine={refusal.line} />
    </>
  );
}

/** The text that the import makes the Workflow from, with the name of the copy and the mapped Projects. */
function DocumentSection() {
  const { meta } = useWorkflowImport();
  return (
    <Collapsible className="flex flex-col gap-2">
      <CollapsibleTrigger
        render={
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="-ms-2 self-start text-muted-foreground"
          />
        }
      >
        <RiArrowRightSLine data-icon="inline-start" className="group-data-panel-open/button:hidden" />
        <RiArrowDownSLine data-icon="inline-start" className="hidden group-data-panel-open/button:block" />
        Document
      </CollapsibleTrigger>
      <CollapsibleContent>
        <DocumentText text={meta.importText} />
      </CollapsibleContent>
    </Collapsible>
  );
}

export function ReviewText() {
  const { meta } = useWorkflowImport();
  const { reading } = meta;
  if (reading.kind === "refused") {
    return (
      <>
        <ReviewHeader view={reading.view} />
        <RefusedText refusal={reading.refusal} />
      </>
    );
  }
  const { view } = reading;
  return (
    <>
      <ReviewHeader view={view} />
      <NameChoice />
      <TriggersSection view={view} />
      {view.form === "message" ? <MessageSection view={view} /> : <AgentSection view={view} />}
      {view.form === "run" && <RequirementsSection />}
      <InstructionsSection view={view} />
      <DiagnosticsSection />
      <DocumentSection />
    </>
  );
}
