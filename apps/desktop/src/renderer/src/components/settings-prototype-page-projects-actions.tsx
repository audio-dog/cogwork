// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { useAtom } from "@effect/atom-react";
import { RiAddLine, RiArrowDownSLine, RiSettings3Line } from "@remixicon/react";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { SettingResetButton, SettingsRow } from "./settings-prototype-layout";
import {
  ActionEditorDialog,
  type ActionEditorRequest,
  ActionIconGlyph,
} from "./settings-prototype-page-projects-action-editor";
import { projectFileName, projectsTargets } from "./settings-prototype-page-projects-data";
import {
  type ActionInput,
  emptyActionInput,
  machineLevel,
  type ProjectAction,
  type ProjectFileAction,
  projectFileActionsByProject,
  useProjectsPrototype,
} from "./settings-prototype-page-projects-state";
import { fileProblems } from "./settings-prototype-resolve";
import { SettingsLayoutSection } from "./settings-prototype-row";
import { settingsWords } from "./settings-prototype-words";

const badgeClass =
  "shrink-0 rounded-sm border border-border/60 px-1.5 py-px text-[0.625rem] font-normal text-muted-foreground";

const actionBadges: ReadonlyArray<{
  readonly label: string;
  readonly applies: (action: ProjectAction) => boolean;
}> = [
  { label: "setup", applies: (action) => action.runOnWorktreeCreate },
  { label: "on settle", applies: (action) => action.runOnSettle },
  { label: "preview", applies: (action) => action.previewUrl !== null },
];

function ActionsList({
  actions,
  onEdit,
}: {
  actions: ReadonlyArray<ProjectAction>;
  onEdit: (action: ProjectAction) => void;
}) {
  if (actions.length === 0)
    return (
      <p className="px-3 py-2 text-base text-muted-foreground sm:px-4 sm:text-sm">No actions configured.</p>
    );
  return actions.map((action) => (
    <SettingsRow
      key={action.id}
      className="group py-2"
      title={
        <span className="flex min-w-0 items-center gap-2">
          <ActionIconGlyph icon={action.icon} className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate">{action.name}</span>
          {actionBadges.flatMap((badge) =>
            badge.applies(action)
              ? [
                  <span key={badge.label} className={badgeClass}>
                    {badge.label}
                  </span>,
                ]
              : [],
          )}
        </span>
      }
      description={<code className="block max-w-full truncate font-mono">{action.command}</code>}
      control={
        <>
          {action.keybinding ? (
            <span className="text-xs text-muted-foreground">{action.keybinding}</span>
          ) : null}
          <span className="flex shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
            <Button
              size="icon-xs"
              variant="ghost"
              className="text-muted-foreground"
              aria-label={`Edit ${action.name}`}
              onClick={() => onEdit(action)}
            >
              <RiSettings3Line className="size-3.5" />
            </Button>
          </span>
        </>
      }
    />
  ));
}

function ImportMenu({
  importable,
  onImport,
}: {
  importable: ReadonlyArray<ProjectFileAction>;
  onImport: (fileAction: ProjectFileAction) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button id="import-scripts" size="xs" variant="ghost" type="button" />}>
        Import scripts
        <RiArrowDownSLine className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Import from {projectFileName}</DropdownMenuLabel>
          <p className="px-2 pb-2 text-sm text-pretty text-muted-foreground">
            Add actions declared by this project without editing them first.
          </p>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {importable.map((fileAction) => (
            <DropdownMenuItem
              key={`${fileAction.name} ${fileAction.command}`}
              onClick={() => onImport(fileAction)}
            >
              <ActionIconGlyph icon={fileAction.icon ?? "play"} className="size-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{fileAction.name}</div>
                <div className="truncate font-mono text-muted-foreground">{fileAction.command}</div>
              </div>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProjectFileProblemRows({ projectId }: { projectId: string }) {
  const { meta } = useSettingsPrototype();
  const problems = fileProblems(meta.files, { kind: "projectFile", projectId });
  const doesNotParse = problems.some((problem) => problem.kind === "parse");
  const keysTheFileCannotHold = problems.filter((problem) => problem.kind === "cannotHold");
  return (
    <>
      {doesNotParse ? (
        <SettingsRow
          title={<span className="text-warning">{projectFileName} is invalid</span>}
          description={`A ${projectFileName} exists in this project but fails to parse, so every action and icon it declares is ignored. Check the JSON syntax and icon values.`}
          className="text-warning"
        />
      ) : null}
      {keysTheFileCannotHold.map((problem) => (
        <SettingsRow
          key={problem.id}
          title={
            <span className="text-warning">
              {projectFileName} cannot hold <code className="font-mono">{problem.key}</code>
            </span>
          }
          description="Cogwork ignores this key. The other keys of the file apply."
          className="text-warning"
        />
      ))}
    </>
  );
}

const hasAction = (actions: ReadonlyArray<ProjectAction>, fileAction: ProjectFileAction) =>
  actions.some(
    (action) =>
      action.command === fileAction.command || action.name.toLowerCase() === fileAction.name.toLowerCase(),
  );

const inputOfFileAction = (fileAction: ProjectFileAction): ActionInput => ({
  name: fileAction.name,
  command: fileAction.command,
  icon: fileAction.icon ?? "play",
  runOnWorktreeCreate: fileAction.runOnWorktreeCreate ?? false,
  waitForSetup: fileAction.runOnWorktreeCreate === true && fileAction.async === false,
  runOnSettle: fileAction.runOnSettle ?? false,
  stopOnSettle: fileAction.stopOnSettle ?? false,
  keybinding: null,
  previewUrl: fileAction.previewUrl ?? null,
});

const replaceAction = (actions: ReadonlyArray<ProjectAction>, actionId: string, input: ActionInput) =>
  actions.map((action) => (action.id === actionId ? { ...input, id: actionId } : action));

const editorRequestAtom = Atom.family((_instance: string) => Atom.make<ActionEditorRequest | null>(null));

export function ProjectActionsSection() {
  const { meta, state } = useSettingsPrototype();
  const prototype = useProjectsPrototype();
  const [request, setRequest] = useAtom(editorRequestAtom(useId()));
  const projectId = state.levelProjectId;
  const levelKey = projectId ?? machineLevel;
  const ownActions = prototype.state.actionsByLevel[levelKey];
  const actions = ownActions ?? prototype.state.actionsByLevel[machineLevel] ?? [];
  const projectFile = projectId === null ? null : (meta.files.projectFiles[projectId] ?? null);
  const fileActions =
    projectId === null || projectFile === null || projectFile.parseError !== null
      ? []
      : (projectFileActionsByProject.get(projectId) ?? []);
  const importable = fileActions.filter((fileAction) => !hasAction(actions, fileAction));
  const overridesMachineList = projectId !== null && ownActions !== undefined;

  const saveList = (next: ReadonlyArray<ProjectAction> | undefined) =>
    prototype.patch({ actionsByLevel: { ...prototype.state.actionsByLevel, [levelKey]: next } });
  const submit = (actionId: string | null, input: ActionInput) => {
    saveList(
      actionId === null
        ? [...actions, { ...input, id: SecureRandom.uuidV4Unsafe() }]
        : replaceAction(actions, actionId, input),
    );
    setRequest(null);
  };

  return (
    <SettingsLayoutSection id="project-actions">
      <SettingsRow
        id={projectsTargets.actions}
        title="Actions"
        description="Commands that run in this project's checkout or its worktree, with optional shortcuts."
        reset={
          overridesMachineList ? (
            <SettingResetButton
              ariaLabel={settingsWords.reset.ariaLabel("Actions")}
              tooltip={settingsWords.reset.project}
              onClick={() => saveList(undefined)}
            />
          ) : null
        }
        control={
          <div className="flex flex-wrap items-center gap-1.5">
            {importable.length === 0 ? null : (
              <ImportMenu
                importable={importable}
                onImport={(fileAction) => submit(null, inputOfFileAction(fileAction))}
              />
            )}
            <Button
              size="xs"
              variant="outline"
              onClick={() => setRequest({ actionId: null, initial: emptyActionInput })}
            >
              <RiAddLine className="size-3.5" />
              Add action
            </Button>
          </div>
        }
      />
      <ActionsList
        actions={actions}
        onEdit={(action) => setRequest({ actionId: action.id, initial: action })}
      />
      {projectId === null ? null : <ProjectFileProblemRows projectId={projectId} />}
      <ActionEditorDialog
        request={request}
        onSubmit={submit}
        onDelete={(actionId) => saveList(actions.filter((action) => action.id !== actionId))}
        onClose={() => setRequest(null)}
      />
    </SettingsLayoutSection>
  );
}
