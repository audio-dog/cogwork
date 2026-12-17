// PROTOTYPE — throwaway. The prototype bar of the Definitions tab: the variant of the Workflow
// editor, the states that a person puts the open Workflow in on demand, and the notes of the
// ticket (wayfinder ticket #1536). It is not part of the design that a person judges. Delete this
// file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { RiToggleLine } from "@remixicon/react";

import type { EditorVariant } from "../store/workflow-editor-prototype";
import {
  type CyclerOption,
  PrototypeArrowKeys,
  PrototypeCycler,
  PrototypeNotes,
  PrototypeSwitcher,
} from "./prototype-switcher";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";

const editorVariants: ReadonlyArray<CyclerOption<EditorVariant>> = [
  { key: "A", name: "Composer" },
  { key: "B", name: "Document" },
  { key: "C", name: "Conversation" },
  { key: "D", name: "Combined" },
];

function StatesMenu() {
  const { actions } = useWorkflowEditor();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="sm" variant="ghost" />}>
        <RiToggleLine data-icon="inline-start" />
        States
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="center" className="min-w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Put the open Workflow in a state</DropdownMenuLabel>
          <DropdownMenuItem onClick={actions.simulateNewerRevision}>A newer revision exists</DropdownMenuItem>
          <DropdownMenuItem onClick={actions.simulateAgentChange}>The chat agent changed it</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function EditorNotes() {
  return (
    <PrototypeNotes title="The Workflow editor">
      <dl className="flex flex-col gap-2 text-sm">
        <div className="grid grid-cols-[1.5rem_1fr] gap-2">
          <dt className="text-muted-foreground">A</dt>
          <dd>The instructions are a composer. The settings are chips.</dd>
        </div>
        <div className="grid grid-cols-[1.5rem_1fr] gap-2">
          <dt className="text-muted-foreground">B</dt>
          <dd>The text is the editor. A form writes the front matter.</dd>
        </div>
        <div className="grid grid-cols-[1.5rem_1fr] gap-2">
          <dt className="text-muted-foreground">C</dt>
          <dd>The chat agent writes. The document shows what changed.</dd>
        </div>
        <div className="grid grid-cols-[1.5rem_1fr] gap-2">
          <dt className="text-muted-foreground">D</dt>
          <dd>The composer of A, with a switch to the text of B, and the conversation of C at the right.</dd>
        </div>
      </dl>
    </PrototypeNotes>
  );
}

/** The bar of the Definitions tab of the Workflows page. */
export function WorkflowEditorBar() {
  const { state, actions } = useWorkflowEditor();
  return (
    <PrototypeSwitcher>
      <PrototypeCycler
        label="Editor"
        options={editorVariants}
        current={state.variant}
        onSelect={actions.setVariant}
      />
      <PrototypeArrowKeys
        label="Editor"
        options={editorVariants}
        current={state.variant}
        onSelect={actions.setVariant}
      />
      <StatesMenu />
      <EditorNotes />
    </PrototypeSwitcher>
  );
}
