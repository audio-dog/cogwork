// PROTOTYPE — throwaway. The prototype bar of the Workflow editor: the layout variant of wayfinder
// ticket #1755, and the states that a person puts the open Workflow in on demand (wayfinder ticket
// #1536). The editor is variant D, which the maintainer chose; the `editor` search param still
// opens A, B or C. It is not part of the design that a person judges. Delete this file with the
// other workflow-editor-prototype files.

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

import { LayoutCycler, PlaceNotes } from "./layout-prototype-runs-bar";
import { PrototypeSwitcher } from "./prototype-switcher";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";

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

export function WorkflowEditorBar() {
  return (
    <PrototypeSwitcher>
      <LayoutCycler />
      <StatesMenu />
      <PlaceNotes />
    </PrototypeSwitcher>
  );
}
