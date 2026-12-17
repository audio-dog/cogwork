// PROTOTYPE — throwaway (#1739).
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@cogwork/ui/components/alert-dialog";
import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import { Switch } from "@cogwork/ui/components/switch";
import { ToggleGroup, ToggleGroupItem } from "@cogwork/ui/components/toggle-group";
import { type ComponentType, useState } from "react";

import type { PrototypeProject } from "./settings-prototype-data";
import { SettingsRow } from "./settings-prototype-layout";
import { projectFileName, projectsTargets } from "./settings-prototype-page-projects-data";
import {
  approvalKey,
  type LayoutCommand,
  type LayoutCommandKind,
  layoutCommandsByProject,
  useProjectsPrototype,
} from "./settings-prototype-page-projects-state";
import { SettingsLayoutSection } from "./settings-prototype-row";

const commandTitles: Readonly<Record<LayoutCommandKind, string>> = {
  create: "Create command",
  remove: "Remove command",
};

const commandLabels: Readonly<Record<LayoutCommandKind, string>> = {
  create: "Runs when a worktree thread starts, and when its folder is restored",
  remove: "Runs when a thread's worktree is removed",
};

const whenTurnedOff: Readonly<Record<LayoutCommandKind, string>> = {
  create: "Off: Cogwork makes no worktree folder, and a Work item waits.",
  remove: "Off: Cogwork removes the worktrees itself.",
};

const commandTargets: Readonly<Record<LayoutCommandKind, string>> = {
  create: projectsTargets.createCommand,
  remove: projectsTargets.removeCommand,
};

const commandTextClass =
  "max-h-48 overflow-auto rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs wrap-anywhere whitespace-pre-wrap";

interface CommandRowProps {
  readonly command: LayoutCommand;
  readonly approved: boolean;
  readonly onChange: (approved: boolean) => void;
}

function ApprovalRow({ command, approved, onChange }: CommandRowProps) {
  return (
    <SettingsRow
      id={commandTargets[command.kind]}
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate">{commandTitles[command.kind]}</span>
          {approved ? (
            <Badge variant="outline" className="border-success/40 text-success">
              Approved
            </Badge>
          ) : (
            <Badge variant="outline" className="border-warning/40 text-warning">
              Needs approval
            </Badge>
          )}
        </span>
      }
      description={commandLabels[command.kind]}
      control={
        <Button
          size="xs"
          variant={approved ? "ghost" : "outline"}
          aria-label={
            approved ? `Revoke approval of the ${command.kind} command` : `Approve the ${command.kind} command`
          }
          onClick={() => onChange(!approved)}
        >
          {approved ? "Revoke" : "Approve"}
        </Button>
      }
    >
      <pre className={`mb-2 ${commandTextClass}`}>{command.command}</pre>
    </SettingsRow>
  );
}

function SwitchRow({ command, approved, onChange }: CommandRowProps) {
  return (
    <SettingsRow
      id={commandTargets[command.kind]}
      title={commandTitles[command.kind]}
      description={commandLabels[command.kind]}
      status={approved ? null : whenTurnedOff[command.kind]}
      control={
        <Switch
          checked={approved}
          onCheckedChange={onChange}
          aria-label={`Turn on the ${command.kind} command`}
        />
      }
    >
      <pre className={`mb-2 ${commandTextClass}`}>{command.command}</pre>
    </SettingsRow>
  );
}

type RowForm = "approval" | "switch" | "error";

const rowForms: ReadonlyArray<{ readonly value: RowForm; readonly label: string }> = [
  { value: "approval", label: "Badge and button (t3code)" },
  { value: "switch", label: "Switch (ticket)" },
  { value: "error", label: "Load error" },
];

const commandRows: Readonly<Record<Exclude<RowForm, "error">, ComponentType<CommandRowProps>>> = {
  approval: ApprovalRow,
  switch: SwitchRow,
};

const sectionTexts: Readonly<Record<Exclude<RowForm, "error">, string>> = {
  approval:
    "sets up worktree threads with its own commands. They run on this machine with your permissions, and only as approved here: a command whose text changes needs approval again.",
  switch:
    "sets up worktree threads with its own commands. They run on this machine with your permissions, and only when turned on here: a command whose text changes is off until you turn it on again.",
};

function ApprovalPrompt({
  project,
  commands,
  onAnswer,
}: {
  project: PrototypeProject;
  commands: ReadonlyArray<LayoutCommand>;
  onAnswer: (approved: boolean) => void;
}) {
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onAnswer(false);
      }}
    >
      <AlertDialogContent className="data-[size=default]:max-w-2xl data-[size=default]:sm:max-w-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Let this project run its worktree commands?</AlertDialogTitle>
          <AlertDialogDescription>
            {project.name} sets up worktree threads with its own commands from <code>{projectFileName}</code>.
            They run on this machine with your permissions, outside any agent sandbox. You are asked again
            whenever their text changes.
          </AlertDialogDescription>
          <div className="flex w-full min-w-0 flex-col gap-3 pt-2 text-left">
            {commands.map((command) => (
              <div key={command.kind} className="flex min-w-0 flex-col gap-1">
                <span className="text-xs text-muted-foreground">{commandLabels[command.kind]}</span>
                <pre className={commandTextClass}>{command.command}</pre>
              </div>
            ))}
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => onAnswer(true)}>Approve and continue</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ProjectWorktreeLayoutSection({ project }: { project: PrototypeProject }) {
  const prototype = useProjectsPrototype();
  const [rowForm, setRowForm] = useState<RowForm>("approval");
  const [showsPrompt, setShowsPrompt] = useState(false);
  const commands = layoutCommandsByProject[project.id] ?? [];
  if (commands.length === 0) return null;

  const approvedText = prototype.state.approvedCommandText;
  const isApproved = (command: LayoutCommand) =>
    approvedText[approvalKey(project.id, command.kind)] === command.command;
  const approve = (approvals: ReadonlyArray<LayoutCommand>, approved: boolean) =>
    prototype.patch({
      approvedCommandText: {
        ...approvedText,
        ...Object.fromEntries(
          approvals.map((command) => [approvalKey(project.id, command.kind), approved ? command.command : ""]),
        ),
      },
    });
  const unapproved = commands.filter((command) => !isApproved(command));
  const promptCommands = unapproved.length > 0 ? unapproved : commands;
  const CommandRow = commandRows[rowForm === "error" ? "approval" : rowForm];

  return (
    <SettingsLayoutSection id="project-worktree-layout">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:px-4">
        <Badge variant="secondary">Prototype option</Badge>
        <ToggleGroup
          aria-label="Form of the command rows"
          variant="outline"
          size="sm"
          value={[rowForm]}
          onValueChange={(next) => {
            const value = rowForms.find((form) => form.value === next[0])?.value;
            if (value) setRowForm(value);
          }}
        >
          {rowForms.map((form) => (
            <ToggleGroupItem key={form.value} value={form.value}>
              {form.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Button size="xs" variant="outline" className="ms-auto" onClick={() => setShowsPrompt(true)}>
          Prototype: show the prompt
        </Button>
      </div>
      {rowForm === "error" ? (
        <SettingsRow
          title="Could not load the worktree layout commands"
          description={`${projectFileName}: the file could not be read.`}
          control={
            <Button size="xs" variant="outline" onClick={() => setRowForm("approval")}>
              Retry
            </Button>
          }
        />
      ) : (
        <>
          <p className="px-3 py-2.5 text-xs text-muted-foreground sm:px-4">
            This project's <code>{projectFileName}</code> {sectionTexts[rowForm]}
          </p>
          {commands.map((command) => (
            <CommandRow
              key={command.kind}
              command={command}
              approved={isApproved(command)}
              onChange={(approved) => approve([command], approved)}
            />
          ))}
        </>
      )}
      {showsPrompt ? (
        <ApprovalPrompt
          project={project}
          commands={promptCommands}
          onAnswer={(approved) => {
            if (approved) approve(promptCommands, true);
            setShowsPrompt(false);
          }}
        />
      ) : null}
    </SettingsLayoutSection>
  );
}
