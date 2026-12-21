// PROTOTYPE — throwaway (#1739).
import { Alert, AlertDescription } from "@cogwork/ui/components/alert";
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
import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import { Switch } from "@cogwork/ui/components/switch";
import { useAtom } from "@effect/atom-react";
import { RiDeleteBinLine, RiInformationLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentType, useId } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import type { PrototypeProject } from "./settings-prototype-data";
import {
  SettingResetButton,
  SettingsGroup,
  SettingsPageContainer,
  SettingsRow,
} from "./settings-prototype-layout";
import { SettingsModelControl } from "./settings-prototype-page-model-picker";
import { ProjectActionsSection } from "./settings-prototype-page-projects-actions";
import { projectFileName, projectsTargets } from "./settings-prototype-page-projects-data";
import {
  describeProjectIcon,
  ProjectIconFileDialog,
  ProjectIconPickerDialog,
  ProjectIconPreview,
} from "./settings-prototype-page-projects-icon";
import { ProjectRepositoriesSection } from "./settings-prototype-page-projects-repositories";
import {
  type ProjectIcon,
  projectFileIconPathByProject,
  threadCountByProject,
  useProjectsPrototype,
} from "./settings-prototype-page-projects-state";
import { ProjectWorktreeLayoutSection } from "./settings-prototype-page-projects-worktree-layout";
import { SettingRow, SettingsFileRow, SettingsLayoutSection } from "./settings-prototype-row";

interface ProjectProps {
  readonly project: PrototypeProject;
}

type IconDialog = "icon" | "file";

const iconDialogs: Readonly<
  Record<
    IconDialog,
    ComponentType<{
      project: PrototypeProject;
      current: ProjectIcon;
      onSelect: (icon: ProjectIcon) => void;
      onClose: () => void;
    }>
  >
> = {
  icon: ProjectIconPickerDialog,
  file: ({ onSelect, onClose }) => (
    <ProjectIconFileDialog onSelect={(path) => onSelect({ kind: "file", path })} onClose={onClose} />
  ),
};

const iconDialogAtom = Atom.family((_instance: string) => Atom.make<IconDialog | null>(null));

function ProjectIconRow({ project }: ProjectProps) {
  const prototype = useProjectsPrototype();
  const [dialog, setDialog] = useAtom(iconDialogAtom(useId()));
  const record = prototype.recordOf(project.id);
  const projectFileIconPath = projectFileIconPathByProject.get(project.id);
  const usesProjectFileIcon = record.icon.kind === "automatic" && projectFileIconPath !== undefined;
  const shownIcon: ProjectIcon = usesProjectFileIcon
    ? { kind: "file", path: projectFileIconPath }
    : record.icon;
  const Dialog = dialog === null ? null : iconDialogs[dialog];
  return (
    <SettingsRow
      id={projectsTargets.icon}
      title="Project icon"
      description={
        usesProjectFileIcon ? `${projectFileIconPath} · ${projectFileName}` : describeProjectIcon(record.icon)
      }
      reset={
        record.icon.kind === "automatic" ? null : (
          <SettingResetButton
            ariaLabel="Reset project icon to default"
            tooltip="Reset to default"
            onClick={() => prototype.patchRecord(project.id, { icon: { kind: "automatic" } })}
          />
        )
      }
      control={
        <div className="flex items-center gap-2">
          <ProjectIconPreview icon={shownIcon} projectName={project.name} />
          <Button
            size="sm"
            variant="outline"
            type="button"
            aria-label="Choose a project icon"
            onClick={() => setDialog("icon")}
          >
            Choose icon
          </Button>
          <Button
            size="sm"
            variant="outline"
            type="button"
            aria-label="Choose a project icon file"
            onClick={() => setDialog("file")}
          >
            Choose file
          </Button>
          {Dialog ? (
            <Dialog
              project={project}
              current={record.icon}
              onSelect={(icon) => prototype.patchRecord(project.id, { icon })}
              onClose={() => setDialog(null)}
            />
          ) : null}
        </div>
      }
    />
  );
}

function ProjectOverviewSection({ project }: ProjectProps) {
  const prototype = useProjectsPrototype();
  const record = prototype.recordOf(project.id);
  const name = record.name ?? project.name;
  return (
    <section id="project-overview">
      <h2 className="sr-only">Project</h2>
      <SettingsGroup>
        <SettingsRow
          id={projectsTargets.name}
          title="Name"
          description="The shared name for this project group in the sidebar and thread lists."
          control={
            <Input
              key={name}
              className="h-7 w-full sm:w-64"
              aria-label="Project name"
              defaultValue={name}
              onBlur={(event) => {
                const next = event.currentTarget.value.trim();
                if (next.length > 0 && next !== name) prototype.patchRecord(project.id, { name: next });
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
            />
          }
        />
        <ProjectIconRow project={project} />
        <SettingsRow
          id={projectsTargets.pin}
          title="Pin"
          description="Pinned projects come first in project pickers."
          control={
            <Switch
              checked={record.pinned}
              onCheckedChange={(pinned) => prototype.patchRecord(project.id, { pinned })}
              aria-label="Pin project"
            />
          }
        />
        <SettingsRow
          id={projectsTargets.archive}
          title="Archive"
          description={
            record.archived
              ? "Hidden from project pickers. Threads and files are kept."
              : "Hides the project from project pickers. Threads and files are kept."
          }
          control={
            <Button
              size="sm"
              variant="outline"
              onClick={() => prototype.patchRecord(project.id, { archived: !record.archived })}
            >
              {record.archived ? "Unarchive" : "Archive"}
            </Button>
          }
        />
      </SettingsGroup>
    </section>
  );
}

const confirmsRemovalAtom = Atom.family((_instance: string) => Atom.make(false));

function ProjectDangerSection({ project }: ProjectProps) {
  const prototype = useProjectsPrototype();
  const [confirms, setConfirms] = useAtom(confirmsRemovalAtom(useId()));
  const name = prototype.recordOf(project.id).name ?? project.name;
  const threadCount = threadCountByProject.get(project.id) ?? 0;
  return (
    <SettingsLayoutSection id="project-danger">
      <SettingsRow
        id={projectsTargets.removeProject}
        title="Remove project"
        description="Deletes the project entry and its threads. Files on disk are not touched."
        control={
          <Button
            size="sm"
            variant="outline"
            className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setConfirms(true)}
          >
            <RiDeleteBinLine />
            Remove project
          </Button>
        }
      />
      <AlertDialog open={confirms} onOpenChange={setConfirms}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Remove project "{name}" and delete its {threadCount} {threadCount === 1 ? "thread" : "threads"}?
            </AlertDialogTitle>
            <AlertDialogDescription>Path: {project.folder}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => prototype.patchRecord(project.id, { removed: true })}
            >
              Remove project
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsLayoutSection>
  );
}

function RemovedProject({ project }: ProjectProps) {
  const prototype = useProjectsPrototype();
  return (
    <SettingsPageContainer className="gap-6">
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-sm text-muted-foreground">
        This project is no longer available.
        <Button
          size="xs"
          variant="outline"
          onClick={() => prototype.patchRecord(project.id, { removed: false })}
        >
          Prototype: put the project back
        </Button>
      </div>
    </SettingsPageContainer>
  );
}

function ProjectDetail({ project }: ProjectProps) {
  const prototype = useProjectsPrototype();
  if (prototype.recordOf(project.id).removed) return <RemovedProject project={project} />;
  return (
    <SettingsPageContainer className="gap-6">
      <ImportProjectsGroup />
      <Alert>
        <RiInformationLine aria-hidden />
        <AlertDescription>
          Can't find a setting? Keep this project picked above and hop to any other settings page.
        </AlertDescription>
      </Alert>
      <ProjectOverviewSection project={project} />
      <SettingsLayoutSection id="project-new-threads">
        <SettingRow
          settingKey="threads.defaultModel"
          control={
            <SettingsModelControl modelKey="threads.defaultModel" effortKey="threads.defaultModelEffort" />
          }
        />
        <SettingRow settingKey="threads.workspace" />
      </SettingsLayoutSection>
      <ProjectActionsSection />
      <ProjectRepositoriesSection project={project} />
      <ProjectWorktreeLayoutSection project={project} />
      <SettingsLayoutSection id="project-files">
        <SettingsFileRow file={{ kind: "projectFile", projectId: project.id }} />
        <SettingsFileRow file={{ kind: "project", projectId: project.id }} />
      </SettingsLayoutSection>
      <ProjectDangerSection project={project} />
    </SettingsPageContainer>
  );
}

function AllProjects() {
  return (
    <SettingsPageContainer className="gap-6">
      <ImportProjectsGroup />
      <ProjectActionsSection />
      <p className="px-3 text-sm text-muted-foreground sm:px-4">
        Choose a project to manage its name, icon, repositories and actions.
      </p>
    </SettingsPageContainer>
  );
}

function ImportProjectsGroup() {
  return (
    <SettingsGroup>
      <SettingsRow
        id={projectsTargets.importProjects}
        title="Import projects and their threads"
        control={
          <Button size="sm" variant="outline">
            Open
          </Button>
        }
      />
    </SettingsGroup>
  );
}

export function ProjectsSettingsPage() {
  const { meta } = useSettingsPrototype();
  return meta.selectedProject ? <ProjectDetail project={meta.selectedProject} /> : <AllProjects />;
}
