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
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { Switch } from "@cogwork/ui/components/switch";
import { Textarea } from "@cogwork/ui/components/textarea";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import {
  RiBugLine,
  RiFlaskLine,
  RiHammerLine,
  RiListCheck3,
  RiPlayLine,
  RiToolsLine,
} from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentType, type FormEvent, type KeyboardEvent, type RefObject, useId, useRef } from "react";

import type { ActionIcon, ActionInput } from "./settings-prototype-page-projects-state";

const actionIcons: ReadonlyArray<{
  readonly id: ActionIcon;
  readonly label: string;
  readonly Icon: ComponentType<{ className?: string }>;
}> = [
  { id: "play", label: "Play", Icon: RiPlayLine },
  { id: "test", label: "Test", Icon: RiFlaskLine },
  { id: "lint", label: "Lint", Icon: RiListCheck3 },
  { id: "configure", label: "Configure", Icon: RiToolsLine },
  { id: "build", label: "Build", Icon: RiHammerLine },
  { id: "debug", label: "Debug", Icon: RiBugLine },
];

export function ActionIconGlyph({ icon, className = "size-3.5" }: { icon: ActionIcon; className?: string }) {
  const Icon = actionIcons.find((entry) => entry.id === icon)?.Icon ?? RiPlayLine;
  return <Icon className={className} />;
}

export interface ActionEditorRequest {
  readonly actionId: string | null;
  readonly initial: ActionInput;
}

const keyModifiers: ReadonlyArray<{
  readonly held: (event: KeyboardEvent) => boolean;
  readonly label: string;
}> = [
  { held: (event) => event.metaKey || event.ctrlKey, label: "mod" },
  { held: (event) => event.altKey, label: "alt" },
  { held: (event) => event.shiftKey, label: "shift" },
];

const modifierKeyNames = ["Meta", "Control", "Alt", "Shift"];

const validations: ReadonlyArray<{
  readonly fails: (input: ActionInput) => boolean;
  readonly message: string;
}> = [
  { fails: (input) => input.name.length === 0, message: "Name is required." },
  { fails: (input) => input.command.length === 0, message: "Command is required." },
];

const switchRowClass =
  "flex items-center justify-between gap-3 rounded-md border border-border/70 px-3 py-2 text-sm dark:border-transparent dark:bg-white/[0.035]";

const draftAtom = Atom.family((_instance: string) => Atom.make<ActionInput | undefined>(undefined));
const iconPickerOpenAtom = Atom.family((_instance: string) => Atom.make(false));
const validationErrorAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));
const confirmsDeleteAtom = Atom.family((_instance: string) => Atom.make(false));

function ActionEditorForm({
  request,
  nameInputRef,
  onSubmit,
  onRequestDelete,
  onClose,
}: {
  request: ActionEditorRequest;
  nameInputRef: RefObject<HTMLInputElement | null>;
  onSubmit: (actionId: string | null, input: ActionInput) => void;
  onRequestDelete: () => void;
  onClose: () => void;
}) {
  const formId = useId();
  const isEditing = request.actionId !== null;
  const [editedDraft, setDraft] = useAtom(draftAtom(formId));
  const draft = editedDraft ?? request.initial;
  const [iconPickerOpen, setIconPickerOpen] = useAtom(iconPickerOpenAtom(formId));
  const [validationError, setValidationError] = useAtom(validationErrorAtom(formId));
  const change = (next: Partial<ActionInput>) => setDraft({ ...draft, ...next });

  const captureKeybinding = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Tab") return;
    const heldModifiers = keyModifiers.flatMap((modifier) => (modifier.held(event) ? [modifier.label] : []));
    if (event.key === "Escape" && heldModifiers.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    const clears = (event.key === "Backspace" || event.key === "Delete") && heldModifiers.length === 0;
    if (clears) return change({ keybinding: null });
    if (modifierKeyNames.includes(event.key)) return;
    change({ keybinding: [...heldModifiers, event.key.toLowerCase()].join("+") });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const previewUrl = draft.previewUrl?.trim() ?? "";
    const input: ActionInput = {
      ...draft,
      name: draft.name.trim(),
      command: draft.command.trim(),
      waitForSetup: draft.runOnWorktreeCreate && draft.waitForSetup,
      previewUrl: previewUrl.length > 0 ? previewUrl : null,
    };
    const failed = validations.find((validation) => validation.fails(input));
    if (failed) return setValidationError(failed.message);
    onSubmit(request.actionId, input);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{isEditing ? "Edit Action" : "Add Action"}</DialogTitle>
        <DialogDescription>
          Actions are project-scoped commands you can run from the top bar or keybindings.
        </DialogDescription>
      </DialogHeader>
      <form id={formId} onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="script-name">Name</Label>
          <div className="flex items-center gap-2">
            <Popover open={iconPickerOpen} onOpenChange={setIconPickerOpen}>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    className="size-9 shrink-0"
                    aria-label="Choose icon"
                  />
                }
              >
                <ActionIconGlyph icon={draft.icon} className="size-4.5" />
              </PopoverTrigger>
              <PopoverContent align="start">
                <div className="grid grid-cols-3 gap-2">
                  {actionIcons.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      className={cn(
                        "relative flex flex-col items-center gap-2 rounded-md border px-2 py-2 text-xs dark:border-transparent",
                        entry.id === draft.icon
                          ? "border-primary/70 bg-primary/10 ring-inset dark:ring-1 dark:ring-primary/30"
                          : "border-border/70 hover:bg-accent/60 dark:bg-white/[0.035]",
                      )}
                      onClick={() => {
                        change({ icon: entry.id });
                        setIconPickerOpen(false);
                      }}
                    >
                      <entry.Icon className="size-4" />
                      <span>{entry.label}</span>
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            <Input
              id="script-name"
              ref={nameInputRef}
              placeholder="Test"
              value={draft.name}
              onChange={(event) => change({ name: event.target.value })}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="script-keybinding">Keybinding</Label>
          <Input
            id="script-keybinding"
            placeholder="Press shortcut"
            value={draft.keybinding ?? ""}
            readOnly
            onKeyDown={captureKeybinding}
          />
          <p className="text-xs text-muted-foreground">
            Press a shortcut. Use <code>Backspace</code> to clear. Projects using the same action share its
            shortcut.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="script-command">Command</Label>
          <Textarea
            id="script-command"
            placeholder="bun test"
            value={draft.command}
            onChange={(event) => change({ command: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="script-preview-url">Preview URL (optional)</Label>
          <Input
            id="script-preview-url"
            placeholder="http://localhost:5173"
            value={draft.previewUrl ?? ""}
            onChange={(event) => change({ previewUrl: event.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            Open this URL in your browser when this action runs.
          </p>
        </div>
        <label htmlFor="script-run-on-worktree-create" className={switchRowClass}>
          <span>Run automatically on worktree creation</span>
          <Switch
            id="script-run-on-worktree-create"
            checked={draft.runOnWorktreeCreate}
            onCheckedChange={(checked) => change({ runOnWorktreeCreate: checked })}
          />
        </label>
        <label
          htmlFor="script-wait-for-setup"
          className={cn(switchRowClass, !draft.runOnWorktreeCreate && "opacity-60")}
        >
          <span>Wait for it to finish before the agent starts</span>
          <Switch
            id="script-wait-for-setup"
            checked={draft.waitForSetup}
            disabled={!draft.runOnWorktreeCreate}
            onCheckedChange={(checked) => change({ waitForSetup: checked })}
          />
        </label>
        <label htmlFor="script-run-on-settle" className={switchRowClass}>
          <span>Run in the thread's worktree when the thread settles</span>
          <Switch
            id="script-run-on-settle"
            checked={draft.runOnSettle}
            onCheckedChange={(checked) => change({ runOnSettle: checked })}
          />
        </label>
        <label htmlFor="script-stop-on-settle" className={switchRowClass}>
          <span>Stop this action when the thread settles</span>
          <Switch
            id="script-stop-on-settle"
            checked={draft.stopOnSettle}
            onCheckedChange={(checked) => change({ stopOnSettle: checked })}
          />
        </label>
        {validationError ? <p className="text-sm text-destructive">{validationError}</p> : null}
      </form>
      <DialogFooter>
        {isEditing ? (
          <Button type="button" variant="destructive" className="sm:me-auto" onClick={onRequestDelete}>
            Delete
          </Button>
        ) : null}
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button form={formId} type="submit">
          {isEditing ? "Save changes" : "Save action"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function ActionEditorDialog({
  request,
  onSubmit,
  onDelete,
  onClose,
}: {
  request: ActionEditorRequest | null;
  onSubmit: (actionId: string | null, input: ActionInput) => void;
  onDelete: (actionId: string) => void;
  onClose: () => void;
}) {
  const [confirmsDelete, setConfirmsDelete] = useAtom(confirmsDeleteAtom(useId()));
  const nameInputRef = useRef<HTMLInputElement>(null);
  const close = () => {
    setConfirmsDelete(false);
    onClose();
  };
  return (
    <>
      <Dialog
        open={request !== null && !confirmsDelete}
        onOpenChange={(open) => {
          if (!open && !confirmsDelete) close();
        }}
      >
        <DialogContent
          initialFocus={nameInputRef}
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto sm:max-w-lg"
        >
          {request ? (
            <ActionEditorForm
              request={request}
              nameInputRef={nameInputRef}
              onSubmit={onSubmit}
              onRequestDelete={() => setConfirmsDelete(true)}
              onClose={close}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={confirmsDelete}
        onOpenChange={(open) => {
          if (!open) setConfirmsDelete(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete action "{request?.initial.name}"?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (request?.actionId) onDelete(request.actionId);
                close();
              }}
            >
              Delete action
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
