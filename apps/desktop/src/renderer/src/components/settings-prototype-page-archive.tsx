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
import { Checkbox } from "@cogwork/ui/components/checkbox";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@cogwork/ui/components/context-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
// PROTOTYPE — throwaway (#1739).
import { useAtom } from "@effect/atom-react";
import { RiArchiveLine, RiDeleteBinLine, RiFolderLine, RiInboxUnarchiveLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentType, type ReactNode, useId } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import {
  SettingsGroup,
  SettingsPageContainer,
  SettingsRow,
  useSettingsSearchTarget,
} from "./settings-prototype-layout";
import {
  type ArchivedThread,
  archivedThreads,
  archivedThreadsTargetId,
} from "./settings-prototype-page-archive-data";

const archivedThreadsAtom = Atom.keepAlive(Atom.make<ReadonlyArray<ArchivedThread>>(archivedThreads));

type ArchiveAction = "unarchive" | "delete";

const archiveActions: ReadonlyArray<{
  readonly action: ArchiveAction;
  readonly label: string;
  readonly threadLabel: (title: string) => string;
  readonly Icon: ComponentType<{ className?: string }>;
}> = [
  {
    action: "unarchive",
    label: "Unarchive",
    threadLabel: (title) => `Unarchive ${title}`,
    Icon: RiInboxUnarchiveLine,
  },
  { action: "delete", label: "Delete", threadLabel: (title) => `Delete ${title}`, Icon: RiDeleteBinLine },
];

function ArchiveSection({
  id,
  title,
  icon,
  children,
}: {
  id?: string;
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  const targetRef = useSettingsSearchTarget<HTMLElement>(id);
  return (
    <section id={id} ref={targetRef} tabIndex={id ? -1 : undefined} className="space-y-2.5">
      <div data-settings-scroll-target className="flex min-h-7 items-center px-3 sm:px-4">
        <h2 className="flex min-h-7 items-center gap-2 text-base font-semibold text-foreground">
          {icon}
          {title}
        </h2>
      </div>
      <SettingsGroup>{children}</SettingsGroup>
    </section>
  );
}

function ArchivedThreadRow({
  thread,
  onAction,
}: {
  thread: ArchivedThread;
  onAction: (action: ArchiveAction) => void;
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger>
        <SettingsRow
          className="rounded-none"
          title={thread.title}
          description={`Archived ${thread.archived} · Created ${thread.created}`}
          control={
            <div className="flex shrink-0 items-center gap-2">
              {archiveActions.map(({ action, label, threadLabel, Icon }) => (
                <Tooltip key={action}>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        className={cn(
                          action === "delete" &&
                            "border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive",
                        )}
                        aria-label={threadLabel(thread.title)}
                        onClick={() => onAction(action)}
                      />
                    }
                  >
                    <Icon className="size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent side="top">{label}</TooltipContent>
                </Tooltip>
              ))}
            </div>
          }
        />
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuGroup>
          {archiveActions.map(({ action, label }) => (
            <ContextMenuItem
              key={action}
              variant={action === "delete" ? "destructive" : "default"}
              onClick={() => onAction(action)}
            >
              {label}
            </ContextMenuItem>
          ))}
        </ContextMenuGroup>
      </ContextMenuContent>
    </ContextMenu>
  );
}

const deletesWorktreeAtom = Atom.family((_instance: string) => Atom.make(false));

function DeleteThreadDialog({
  thread,
  onDelete,
  onClose,
}: {
  thread: ArchivedThread;
  onDelete: () => void;
  onClose: () => void;
}) {
  const instance = useId();
  const [deletesWorktree, setDeletesWorktree] = useAtom(deletesWorktreeAtom(instance));
  const worktreeCheckboxId = `${instance}-deletes-worktree`;
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete thread "{thread.title}"?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently clears conversation history for this thread.
          </AlertDialogDescription>
          {thread.lastThreadOfWorktree ? (
            <label
              htmlFor={worktreeCheckboxId}
              className="flex w-full items-start gap-2 pt-2 text-start text-sm"
            >
              <Checkbox
                id={worktreeCheckboxId}
                className="mt-0.5"
                checked={deletesWorktree}
                onCheckedChange={(checked) => setDeletesWorktree(checked === true)}
              />
              <span className="min-w-0">
                Delete the worktree too?
                <code className="block truncate font-mono text-xs text-muted-foreground">
                  {thread.lastThreadOfWorktree}
                </code>
              </span>
            </label>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDelete}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const deletingThreadAtom = Atom.family((_instance: string) => Atom.make<ArchivedThread | null>(null));

export function ArchiveSettingsPage() {
  const { meta, state } = useSettingsPrototype();
  const [threads, setThreads] = useAtom(archivedThreadsAtom);
  const [deleting, setDeleting] = useAtom(deletingThreadAtom(useId()));
  const remove = (thread: ArchivedThread) =>
    setThreads(threads.filter((candidate) => candidate.id !== thread.id));
  const runAction: Readonly<Record<ArchiveAction, (thread: ArchivedThread) => void>> = {
    unarchive: remove,
    delete: setDeleting,
  };
  const groups = meta.projects
    .filter((project) => state.selectedProjectId === null || project.id === state.selectedProjectId)
    .map((project) => ({ project, threads: threads.filter((thread) => thread.projectId === project.id) }))
    .filter((group) => group.threads.length > 0);

  const targetIdOf = (projectId: string) =>
    projectId === groups[0]?.project.id ? archivedThreadsTargetId : undefined;

  return (
    <SettingsPageContainer>
      {groups.length === 0 ? (
        <ArchiveSection id={archivedThreadsTargetId} title="Archived threads">
          <SettingsRow
            title={
              <span className="inline-flex items-center gap-2">
                <RiArchiveLine className="size-3.5 text-muted-foreground" />
                No archived threads
              </span>
            }
            description="Archived threads will appear here."
          />
        </ArchiveSection>
      ) : (
        groups.map((group) => (
          <ArchiveSection
            key={group.project.id}
            id={targetIdOf(group.project.id)}
            title={group.project.name}
            icon={<RiFolderLine aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
          >
            {group.threads.map((thread) => (
              <ArchivedThreadRow
                key={thread.id}
                thread={thread}
                onAction={(action) => runAction[action](thread)}
              />
            ))}
          </ArchiveSection>
        ))
      )}
      {deleting ? (
        <DeleteThreadDialog
          thread={deleting}
          onDelete={() => {
            remove(deleting);
            setDeleting(null);
          }}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </SettingsPageContainer>
  );
}
