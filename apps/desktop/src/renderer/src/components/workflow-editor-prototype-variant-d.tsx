// PROTOTYPE — throwaway. Variant D of the Workflow editor, "Combined" (wayfinder ticket #1536): the
// answer of the maintainer to variants A, B and C. The main view is the composer of A. A switch at
// the top changes it to the text editor of B. The conversation of C is at the right, so a person
// edits by hand or asks the chat agent. Delete this file with the other workflow-editor-prototype
// files.

import { Alert, AlertDescription, AlertTitle } from "@cogwork/ui/components/alert";
import { Button } from "@cogwork/ui/components/button";
import { Tabs, TabsList, TabsTrigger } from "@cogwork/ui/components/tabs";
import { useKeyboardEvent } from "@react-hookz/web";
import { RiErrorWarningLine, RiRobot2Line } from "@remixicon/react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { WorkflowComposer } from "./workflow-editor-prototype-variant-a-composer";
import { EditorHeader } from "./workflow-editor-prototype-variant-a-header";
import { StopsBanner } from "./workflow-editor-prototype-variant-a-notices";
import { MarkTimers } from "./workflow-editor-prototype-variant-a-text";
import { WhenSection } from "./workflow-editor-prototype-variant-a-triggers";
import { DocumentEditorProvider } from "./workflow-editor-prototype-variant-b-provider";
import { DocumentText } from "./workflow-editor-prototype-variant-b-text";
import { Conversation } from "./workflow-editor-prototype-variant-c-conversation";
import { VariantCProvider } from "./workflow-editor-prototype-variant-c-provider";
import { useEditorView } from "./workflow-editor-prototype-variant-d-view";

function ViewSwitch() {
  const { view, setView } = useEditorView();
  return (
    <Tabs value={view} onValueChange={setView}>
      <TabsList>
        <TabsTrigger value="editor">Editor</TabsTrigger>
        <TabsTrigger value="text">Text</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}

/** The chips do not show which of them the chat agent wrote. The text view marks the lines. */
function SeeTheChange() {
  const { view, setView } = useEditorView();
  if (view === "text") return null;
  return (
    <Button size="xs" variant="ghost" onClick={() => setView("text")}>
      See the change
    </Button>
  );
}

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
        <SeeTheChange />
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

/** The front matter does not parse, so no chip can read or write it. The text view can repair it. */
function UnreadableSettings() {
  const { meta } = useWorkflowEditor();
  const { setView } = useEditorView();
  if (meta.view !== null || meta.reading.kind === "decoded") return null;
  return (
    <Alert variant="error">
      <RiErrorWarningLine />
      <AlertTitle className="flex items-center gap-2">
        <span className="min-w-0 flex-1">The settings of this Workflow do not parse</span>
        <Button size="xs" variant="outline" onClick={() => setView("text")}>
          Open the text
        </Button>
      </AlertTitle>
      <AlertDescription>{meta.reading.refusal.message}</AlertDescription>
    </Alert>
  );
}

function ComposerView() {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[50rem] flex-col gap-6 px-8 pt-3 pb-16">
        <StopsBanner />
        <UnreadableSettings />
        <WhenSection />
        <WorkflowComposer />
      </div>
    </div>
  );
}

/** `wfb-root` has the colours of the text editor. The bottom padding is the height of the prototype bar. */
function TextView() {
  return (
    <DocumentEditorProvider>
      <div className="wfb-root flex min-h-0 flex-1 flex-col pb-13">
        <div className="flex min-h-0 flex-1 border-y">
          <DocumentText />
        </div>
      </div>
    </DocumentEditorProvider>
  );
}

function OpenView() {
  const { view } = useEditorView();
  if (view === "text") return <TextView />;
  return <ComposerView />;
}

const isSaveKey = (event: KeyboardEvent) =>
  (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "s";

function Editor() {
  const { actions } = useWorkflowEditor();
  useKeyboardEvent(
    isSaveKey,
    (event) => {
      event.preventDefault();
      actions.save();
    },
    [actions.save],
  );
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[50rem] shrink-0 flex-col gap-3 px-8 pt-7 pb-3">
        <EditorHeader />
        <ViewSwitch />
        <AgentChangeNotice />
      </div>
      <OpenView />
    </div>
  );
}

export function VariantD() {
  return (
    <VariantCProvider>
      <div className="flex min-h-0 flex-1">
        <Editor />
        <Conversation />
      </div>
      <MarkTimers />
    </VariantCProvider>
  );
}
