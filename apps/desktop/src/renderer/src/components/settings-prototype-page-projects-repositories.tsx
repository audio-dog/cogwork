// PROTOTYPE — throwaway (#1739).
import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@cogwork/ui/components/dialog";
import { Input } from "@cogwork/ui/components/input";
import { Label } from "@cogwork/ui/components/label";
import { Switch } from "@cogwork/ui/components/switch";
import { useAtom } from "@effect/atom-react";
import { RiAddLine, RiFolderLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ReactNode, useId } from "react";

import { useSetting, useSettingsPrototype } from "./settings-prototype-context";
import type { PrototypeProject } from "./settings-prototype-data";
import { findDefinition } from "./settings-prototype-definitions";
import { SettingResetButton, SettingsInertControl, SettingsRow } from "./settings-prototype-layout";
import {
  browseFolders,
  type PrototypeRepository,
  projectFileName,
  repositoriesByProject,
  repositoriesMaximum,
  repositoryIgnoredKey,
  type RepositoryState,
  suggestedRepositoriesByProject,
} from "./settings-prototype-page-projects-data";
import { useProjectsPrototype } from "./settings-prototype-page-projects-state";
import {
  emptySettingsFile,
  isSetInWritableFile,
  readSettingsFile,
  replaceSettingsFile,
  type SettingsFileRef,
  type SettingsFiles,
} from "./settings-prototype-resolve";
import { SettingsLayoutSection, useSettingReadOnlyReason } from "./settings-prototype-row";
import { settingsWords } from "./settings-prototype-words";

const stateLabels: Readonly<Record<RepositoryState, string>> = {
  git: "Git repository",
  plain: "Folder",
  missing: "Missing",
};

interface IgnoreControl {
  readonly checked: boolean;
  readonly onChange: (ignored: boolean) => void;
  readonly reset?: ReactNode;
  readonly readOnlyReason: string | null;
}

function RepositoryRow({
  folder,
  ignore,
  onRemove,
}: {
  folder: PrototypeRepository;
  ignore: IgnoreControl;
  onRemove: () => void;
}) {
  const ignoreSwitchId = useId();
  const ignoreSwitch = (
    <label htmlFor={ignoreSwitchId} className="flex items-center gap-2 text-xs text-muted-foreground">
      Ignore
      <Switch
        id={ignoreSwitchId}
        checked={ignore.checked}
        onCheckedChange={ignore.onChange}
        aria-label={`Ignore ${folder.name}`}
      />
    </label>
  );
  return (
    <SettingsRow
      className="py-2"
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate">{folder.name}</span>
          <Badge
            variant="outline"
            className={folder.state === "missing" ? "border-warning/40 text-warning" : undefined}
          >
            {stateLabels[folder.state]}
          </Badge>
        </span>
      }
      description={<code className="block max-w-full truncate font-mono">{folder.path}</code>}
      reset={ignore.reset}
      control={
        <>
          {ignore.readOnlyReason === null ? (
            ignoreSwitch
          ) : (
            <SettingsInertControl message={ignore.readOnlyReason}>{ignoreSwitch}</SettingsInertControl>
          )}
          {folder.discovered ? null : (
            <Button
              size="xs"
              variant="ghost"
              aria-label={`Remove ${folder.name} from the project`}
              onClick={onRemove}
            >
              Remove
            </Button>
          )}
        </>
      }
    />
  );
}

function RepositoryRowWithSetting({
  folder,
  onRemove,
}: {
  folder: PrototypeRepository;
  onRemove: () => void;
}) {
  const { meta, state } = useSettingsPrototype();
  const settingKey = repositoryIgnoredKey(folder.path);
  const setting = useSetting(settingKey);
  const readOnlyReason = useSettingReadOnlyReason(settingKey);
  const canReset =
    readOnlyReason === null && isSetInWritableFile(meta.files, state.levelProjectId, settingKey);
  return (
    <RepositoryRow
      folder={folder}
      onRemove={onRemove}
      ignore={{
        checked: setting.value === true,
        onChange: setting.set,
        readOnlyReason,
        reset: canReset ? (
          <SettingResetButton
            ariaLabel={settingsWords.reset.ariaLabel(setting.definition.title)}
            tooltip={settingsWords.reset.project}
            onClick={setting.reset}
          />
        ) : null,
      }}
    />
  );
}

function RepositoryRowWithNoSetting({
  folder,
  onRemove,
}: {
  folder: PrototypeRepository;
  onRemove: () => void;
}) {
  const prototype = useProjectsPrototype();
  const ignored = prototype.state.ignoredWithNoSetting;
  return (
    <RepositoryRow
      folder={folder}
      onRemove={onRemove}
      ignore={{
        checked: ignored[folder.path] === true,
        onChange: (next) => prototype.patch({ ignoredWithNoSetting: { ...ignored, [folder.path]: next } }),
        readOnlyReason: null,
      }}
    />
  );
}

function RepositoryRowOfFolder(props: { folder: PrototypeRepository; onRemove: () => void }) {
  const Row =
    findDefinition(repositoryIgnoredKey(props.folder.path)) === undefined
      ? RepositoryRowWithNoSetting
      : RepositoryRowWithSetting;
  return <Row {...props} />;
}

const projectFileIgnores = (files: SettingsFiles, ref: SettingsFileRef, settingKey: string) =>
  readSettingsFile(files, ref)?.entries[settingKey] === true;

function toggleProjectFileIgnore(files: SettingsFiles, ref: SettingsFileRef, settingKey: string) {
  const file = readSettingsFile(files, ref) ?? emptySettingsFile;
  const entries = projectFileIgnores(files, ref, settingKey)
    ? Object.fromEntries(Object.entries(file.entries).filter(([key]) => key !== settingKey))
    : { ...file.entries, [settingKey]: true };
  return replaceSettingsFile(files, ref, { ...file, entries });
}

function ProjectFileIgnorePrototypeRow({
  projectId,
  folder,
}: {
  projectId: string;
  folder: PrototypeRepository;
}) {
  const { actions, meta } = useSettingsPrototype();
  const ref: SettingsFileRef = { kind: "projectFile", projectId };
  const settingKey = repositoryIgnoredKey(folder.path);
  const isOn = (files: SettingsFiles) => projectFileIgnores(files, ref, settingKey);
  return (
    <SettingsRow
      className="py-2"
      title={<Badge variant="secondary">Prototype option</Badge>}
      description={
        <>
          {projectFileName} sets <code className="font-mono">{settingKey}</code> to true.
        </>
      }
      control={
        <Switch
          checked={isOn(meta.files)}
          aria-label={`The Project file ignores ${folder.name}`}
          onCheckedChange={() =>
            actions.toggleFixtureProblem({
              id: `project-file-ignores:${projectId}`,
              label: `The Project file ignores ${folder.name}`,
              isOn,
              toggle: (files) => toggleProjectFileIgnore(files, ref, settingKey),
            })
          }
        />
      }
    />
  );
}

const parentPathOf = (path: string) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : null);
const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const withoutTrailingSlash = (path: string) =>
  path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;

const folderQueryAtom = Atom.family((_instance: string) => Atom.make<string | undefined>(undefined));

function AddFolderDialog({
  project,
  onAdd,
  onClose,
}: {
  project: PrototypeProject;
  onAdd: (folder: PrototypeRepository) => void;
  onClose: () => void;
}) {
  const inputId = useId();
  const [typedQuery, setQuery] = useAtom(folderQueryAtom(inputId));
  const query = typedQuery ?? `${parentPathOf(project.folder) ?? project.folder}/`;
  const path = withoutTrailingSlash(query.trim());
  const parentPath = parentPathOf(path);
  const visibleEntries = browseFolders.filter((entry) => entry.startsWith(query.trim()) && entry !== path);
  const isInsideProjectFolder = path === project.folder || path.startsWith(`${project.folder}/`);
  const isAbsolute = path.startsWith("/") || path.startsWith("~/");
  const canAdd = isAbsolute && !isInsideProjectFolder && nameOf(path).length > 0;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <form
          className="flex min-h-0 flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!canAdd) return;
            onAdd({
              path,
              name: nameOf(path),
              state: browseFolders.includes(path) ? "git" : "plain",
              discovered: false,
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>Add folder</DialogTitle>
            <DialogDescription>Track a repository or folder anywhere on this machine.</DialogDescription>
            <div className="flex flex-col gap-2 pt-1">
              <Label htmlFor={inputId}>Folder path</Label>
              <Input
                id={inputId}
                className="font-mono"
                autoComplete="off"
                spellCheck={false}
                placeholder="/path/to/repository"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
              />
            </div>
          </DialogHeader>
          <div className="-mx-2 flex min-h-40 flex-col">
            {parentPath !== null && parentPath.length > 0 ? (
              <Button
                variant="ghost"
                className="w-full justify-start"
                onClick={() => setQuery(`${parentPath}/`)}
              >
                <RiFolderLine data-icon="inline-start" />
                ..
              </Button>
            ) : null}
            {visibleEntries.map((entry) => (
              <Button
                key={entry}
                variant="ghost"
                className="w-full justify-start"
                onClick={() => setQuery(entry)}
              >
                <RiFolderLine data-icon="inline-start" />
                <span className="min-w-0 truncate">{nameOf(entry)}</span>
              </Button>
            ))}
            {isInsideProjectFolder ? (
              <p role="alert" className="px-2 py-1.5 text-sm text-muted-foreground">
                An External folder cannot be inside the Project folder.
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canAdd}>
              Add folder
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const isAddingFolderAtom = Atom.family((_instance: string) => Atom.make(false));

export function ProjectRepositoriesSection({ project }: { project: PrototypeProject }) {
  const { meta } = useSettingsPrototype();
  const prototype = useProjectsPrototype();
  const [isAddingFolder, setIsAddingFolder] = useAtom(isAddingFolderAtom(useId()));
  const folders = prototype.state.repositories[project.id] ?? repositoriesByProject.get(project.id) ?? [];
  const suggested = (suggestedRepositoriesByProject.get(project.id) ?? []).filter(
    (candidate) => !folders.some((folder) => folder.path === candidate.path),
  );
  const saveFolders = (next: ReadonlyArray<PrototypeRepository>) =>
    prototype.patch({ repositories: { ...prototype.state.repositories, [project.id]: next } });
  const addFolder = (folder: PrototypeRepository) =>
    saveFolders([...folders.filter((existing) => existing.path !== folder.path), folder]);
  const folderWithProjectFileOption =
    meta.files.projectFiles[project.id] == null
      ? undefined
      : folders.find((folder) => findDefinition(repositoryIgnoredKey(folder.path)) !== undefined);

  return (
    <SettingsLayoutSection id="project-repositories">
      <SettingsRow
        title="Project folder"
        description={project.folder}
        control={
          <Button
            size="xs"
            variant="outline"
            disabled={folders.length >= repositoriesMaximum}
            onClick={() => setIsAddingFolder(true)}
          >
            <RiAddLine className="size-3.5" />
            Add folder
          </Button>
        }
      />
      {folders.length === 0 ? (
        <p className="px-3 py-2 text-base text-muted-foreground sm:px-4 sm:text-sm">
          Repositories inside this folder are part of the project as soon as they are there. Add a folder to
          bring in one from somewhere else.
        </p>
      ) : (
        folders.map((folder) => (
          <RepositoryRowOfFolder
            key={folder.path}
            folder={folder}
            onRemove={() => saveFolders(folders.filter((existing) => existing.path !== folder.path))}
          />
        ))
      )}
      {suggested.map((folder) => (
        <SettingsRow
          key={folder.path}
          className="py-2"
          title={
            <span className="flex min-w-0 items-center gap-2">
              <span className="min-w-0 truncate text-muted-foreground">{folder.name}</span>
              <Badge variant="outline">In workspace file</Badge>
            </span>
          }
          description={<code className="block max-w-full truncate font-mono">{folder.path}</code>}
          control={
            <Button
              size="xs"
              variant="ghost"
              aria-label={`Add ${folder.name} to the project`}
              onClick={() => addFolder(folder)}
            >
              Add
            </Button>
          }
        />
      ))}
      {folderWithProjectFileOption ? (
        <ProjectFileIgnorePrototypeRow projectId={project.id} folder={folderWithProjectFileOption} />
      ) : null}
      {isAddingFolder ? (
        <AddFolderDialog
          project={project}
          onAdd={(folder) => {
            addFolder(folder);
            setIsAddingFolder(false);
          }}
          onClose={() => setIsAddingFolder(false)}
        />
      ) : null}
    </SettingsLayoutSection>
  );
}
