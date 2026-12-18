// PROTOTYPE — throwaway. The chips of the place of the work in the footer of the composer of
// variant A of the Workflow editor (wayfinder ticket #1536): where a Run works and its Projects,
// and, for a Workflow that sends a message, the chat thread and the new session. Delete this file
// with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { ComboboxTrigger } from "@cogwork/ui/components/combobox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { cn } from "@cogwork/ui/lib/utils";
import { RiChatNewLine, RiFolderLine, RiGitBranchLine, RiQuestionAnswerLine } from "@remixicon/react";
import type { ReactNode } from "react";

import { usePrototype } from "./layout-prototype-context";
import { ProjectScopeMenu, ScopeTriggerMark } from "./layout-prototype-project-scope";
import {
  ProjectScopeContext,
  type ProjectScopeValue,
  useProjectScope,
} from "./layout-prototype-project-scope-context";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import {
  chipClassName,
  quietChipClassName,
  settingsDefaults,
} from "./workflow-editor-prototype-variant-a-chips";
import { markedClassName } from "./workflow-editor-prototype-variant-a-diagnostic";
import { useMarkTarget, useSettingWrites } from "./workflow-editor-prototype-variant-a-ui";

function WorksInIcon({ worksIn }: { worksIn: "worktree" | "project" }) {
  if (worksIn === "project") return <RiFolderLine data-icon="inline-start" />;
  return <RiGitBranchLine data-icon="inline-start" />;
}

/** WM-26: a Run works in a worktree, or in the Project folder. */
function WorksInChip() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const path = ["works-in"];
  const mark = useMarkTarget(path);
  const chosen = meta.view?.worksIn ?? null;
  const worksIn = chosen ?? settingsDefaults.worksIn;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            {...mark}
            size="sm"
            variant="ghost"
            aria-label="Where the Run works"
            className={cn(chipClassName, markedClassName, chosen === null && quietChipClassName)}
          />
        }
      >
        <WorksInIcon worksIn={worksIn} />
        {worksIn === "project" ? "Project folder" : "Worktree"}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-auto min-w-48">
        <DropdownMenuRadioGroup value={worksIn} onValueChange={(next: string) => writes.set(path, next)}>
          <DropdownMenuRadioItem value="worktree" closeOnClick>
            <RiGitBranchLine />
            Worktree
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="project" closeOnClick>
            <RiFolderLine />
            Project folder
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem disabled={chosen === null} onClick={() => writes.remove(path)}>
            Use the default
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const projectsLabel = (projects: ReadonlyArray<string>) =>
  projects.length > 2 ? `${projects.length} Projects` : projects.join(", ");

/** PM-27: each Project, or a list. A list with no Project is each Project again. */
function WorkflowProjectScope({ children }: { children: ReactNode }) {
  const { meta } = useWorkflowEditor();
  const prototype = usePrototype();
  const writes = useSettingWrites();
  const projects = meta.view?.projects ?? "each";
  const scope = projects === "each" ? [] : projects;
  const setScope = (next: ReadonlyArray<string>) =>
    writes.set(["projects"], next.length === 0 ? "each" : [...next]);
  const value: ProjectScopeValue = {
    state: { scope, pinned: prototype.state.pinnedProjects },
    actions: {
      setScope,
      toggleScope: (project) =>
        setScope(scope.includes(project) ? scope.filter((name) => name !== project) : [...scope, project]),
      togglePin: prototype.actions.toggleProjectPin,
    },
    meta: { allLabel: "Each Project" },
  };
  return <ProjectScopeContext value={value}>{children}</ProjectScopeContext>;
}

function ProjectsLabel() {
  const { state, meta } = useProjectScope();
  return state.scope.length === 0 ? meta.allLabel : projectsLabel(state.scope);
}

/** The Projects menu is that of the thread list. The arrow of `ComboboxTrigger` is not shown. */
function ProjectsChip() {
  const mark = useMarkTarget(["projects"]);
  return (
    <WorkflowProjectScope>
      <ProjectScopeMenu>
        <ComboboxTrigger
          render={
            <Button
              {...mark}
              size="sm"
              variant="ghost"
              aria-label="Projects"
              className={cn(chipClassName, markedClassName, "[&>svg:last-child]:hidden")}
            />
          }
        >
          <ScopeTriggerMark />
          <ProjectsLabel />
        </ComboboxTrigger>
      </ProjectScopeMenu>
    </WorkflowProjectScope>
  );
}

/** Where a Workflow that starts a Run works. */
export function PlaceChips() {
  return (
    <>
      <WorksInChip />
      <ProjectsChip />
    </>
  );
}

/** WM-04: the chat thread that gets the message. The thread keeps its own Harness and model. */
function SendsToChip() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const path = ["sends-to"];
  const mark = useMarkTarget(path);
  const sendsTo = meta.view?.sendsTo ?? "";
  const thread = meta.catalogs.threads.find((candidate) => candidate.id === sendsTo);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button {...mark} size="sm" variant="ghost" className={cn(chipClassName, markedClassName)} />}
      >
        <RiQuestionAnswerLine data-icon="inline-start" />
        <span className={quietChipClassName}>Sends to</span>
        <span className="max-w-64 min-w-0 truncate">{thread?.title ?? sendsTo}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-auto max-w-96 min-w-64">
        <DropdownMenuRadioGroup value={sendsTo} onValueChange={(next: string) => writes.set(path, next)}>
          {meta.catalogs.threads.map((candidate) => (
            <DropdownMenuRadioItem key={candidate.id} value={candidate.id} closeOnClick>
              <span className="min-w-0 truncate">{candidate.title}</span>
              <span className="ms-auto shrink-0 ps-4 text-xs text-muted-foreground">
                {candidate.project ?? "No project"}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The message starts a new session of the thread. With no key, it goes into the session that is there. */
function NewSessionChip() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const path = ["new-session"];
  const mark = useMarkTarget(path);
  const on = meta.view?.newSession ?? false;
  function toggle() {
    if (on) return writes.remove(path);
    writes.set(path, true);
  }
  return (
    <Button
      {...mark}
      size="sm"
      variant="ghost"
      aria-pressed={on}
      className={cn(chipClassName, markedClassName, on ? "bg-muted" : quietChipClassName)}
      onClick={toggle}
    >
      <RiChatNewLine data-icon="inline-start" />
      New session
    </Button>
  );
}

/** The two forms (WM-20): a Workflow that sends a message has no setting of an agent. */
export function MessageChips() {
  return (
    <>
      <SendsToChip />
      <NewSessionChip />
    </>
  );
}
