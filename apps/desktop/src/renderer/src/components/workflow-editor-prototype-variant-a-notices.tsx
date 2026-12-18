// PROTOTYPE — throwaway. The notices below the header of variant A of the Workflow editor
// (wayfinder ticket #1536): the chat agent changed the Workflow (WM-70), and a Diagnostic stops
// the Workflow (WM-22). Delete this file with the other workflow-editor-prototype files.

import { Alert, AlertTitle } from "@cogwork/ui/components/alert";
import { Button } from "@cogwork/ui/components/button";
import { RiErrorWarningLine, RiRobot2Line } from "@remixicon/react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { FrontMatterPath } from "./workflow-editor-prototype-document";
import { useShowPath } from "./workflow-editor-prototype-variant-a-ui";

/** The chat agent wrote the last revision. Revision 0 before it: the chat agent created the Workflow. */
function AgentChangeNotice() {
  const { state, actions } = useWorkflowEditor();
  if (state.agentChange === null) return null;
  return (
    <Alert>
      <RiRobot2Line />
      <AlertTitle className="flex items-center gap-1.5">
        <span className="min-w-0 flex-1">
          {state.agentChange.previousRevision === 0
            ? "The chat agent created this Workflow"
            : "The chat agent changed this Workflow"}
        </span>
        <Button size="xs" variant="ghost" onClick={() => actions.undoAgentChange()}>
          Undo
        </Button>
        <Button size="xs" variant="outline" onClick={() => actions.acceptAgentChange()}>
          Keep
        </Button>
      </AlertTitle>
    </Alert>
  );
}

/** One Diagnostic, with the button that scrolls to the control of its path and marks it. */
function StopLine({ path, children }: { path: FrontMatterPath; children: string }) {
  const showPath = useShowPath();
  return (
    <AlertTitle className="flex items-center gap-2">
      <span className="min-w-0 flex-1">{children}</span>
      <Button
        size="xs"
        variant="link"
        className="h-auto p-0 text-current underline"
        onClick={() => showPath(path)}
      >
        Show
      </Button>
    </AlertTitle>
  );
}

/** Open point 6: one banner for the Diagnostics that stop the Workflow. Advice is not here. */
export function StopsBanner() {
  const { meta } = useWorkflowEditor();
  const stops = meta.diagnostics.filter((diagnostic) => diagnostic.class === "stops");
  if (stops.length === 0) return null;
  return (
    <Alert variant="error">
      <RiErrorWarningLine />
      <div className="col-start-2 flex flex-col gap-1">
        {stops.map((diagnostic, position) => (
          <StopLine key={diagnostic.message} path={diagnostic.path}>
            {position === 0 ? `This Workflow does not run: ${diagnostic.message}` : diagnostic.message}
          </StopLine>
        ))}
      </div>
    </Alert>
  );
}

export function EditorNotices() {
  return (
    <>
      <AgentChangeNotice />
      <StopsBanner />
    </>
  );
}
