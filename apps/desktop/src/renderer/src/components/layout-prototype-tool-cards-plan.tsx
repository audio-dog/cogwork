// PROTOTYPE — throwaway. The Markdown of the plan card and its save dialog in the timeline of the
// chat home layout prototype (wayfinder ticket #1535), after `ProposedPlanCard.tsx` and
// `proposedPlan.ts` of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@cogwork/ui/components/dialog";
import { Field, FieldGroup, FieldLabel } from "@cogwork/ui/components/field";
import { Input } from "@cogwork/ui/components/input";
import { useAtom } from "@effect/atom-react";
import { useTimeoutEffect } from "@react-hookz/web";
import { useId, type FormEvent } from "react";

import { planSaveOpenAtom, planSavingAtom } from "../store/layout-prototype-tool-cards";

const headingPattern = /^ {0,3}#{1,6}[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/;

const isBlank = (line: string) => line.trim().length === 0;

function firstNonBlankFrom(lines: ReadonlyArray<string>, from: number) {
  const offset = lines.slice(from).findIndex((line) => !isBlank(line));
  return offset < 0 ? lines.length : from + offset;
}

const headingText = (line: string | undefined) =>
  line === undefined ? undefined : headingPattern.exec(line)?.[1];

export function planTitle(markdown: string) {
  const line = markdown.split(/\r\n?|\n/).find((candidate) => headingPattern.test(candidate));
  return headingText(line);
}

/** The plan without its title heading and a "Summary" heading under it, as t3code shows it. */
export function displayedPlanMarkdown(markdown: string) {
  const lines = markdown.trimEnd().split(/\r\n?|\n/);
  const titleIndex = lines.findIndex((line) => headingPattern.test(line));
  if (titleIndex < 0) return lines.join("\n");
  const afterTitle = firstNonBlankFrom(lines, titleIndex + 1);
  const bodyStart =
    headingText(lines[afterTitle])?.toLowerCase() === "summary"
      ? firstNonBlankFrom(lines, afterTitle + 1)
      : afterTitle;
  const before = lines.slice(0, titleIndex).filter((line) => !isBlank(line));
  const body = lines.slice(bodyStart);
  return [...before, ...(before.length > 0 ? [""] : []), ...body].join("\n");
}

const fencePattern = /^ {0,3}(`{3,}|~{3,})/;

/** The first ten lines that show, with an open code fence closed and "..." after them. */
export function collapsedPlanPreview(markdown: string) {
  const lines = markdown.split(/\r?\n/);
  const visible = lines.flatMap((line, index) => (isBlank(line) ? [] : [index]));
  const lastKept = visible[9];
  if (visible.length <= 10 || lastKept === undefined) return markdown;
  const kept = lines.slice(0, lastKept + 1);
  const fences = kept.flatMap((line) => fencePattern.exec(line)?.[1] ?? []);
  const openFence = fences.length % 2 === 1 ? fences.slice(-1) : [];
  return [...kept, ...openFence, "", "..."].join("\n");
}

export function planFileName(markdown: string) {
  const segment = (planTitle(markdown) ?? "plan")
    .toLowerCase()
    .replace(/[`'".,!?()[\]{}]+/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${segment.length > 0 ? segment : "plan"}.md`;
}

export function downloadPlan(fileName: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: "text/markdown;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  requestAnimationFrame(() => URL.revokeObjectURL(url));
}

/** C12: the mock save shows "Saving..." for a moment, then closes. */
export function SavePlanDialog({ callId, fileName }: { callId: string; fileName: string }) {
  const [open, setOpen] = useAtom(planSaveOpenAtom(callId));
  const [saving, setSaving] = useAtom(planSavingAtom(callId));
  const pathId = useId();
  useTimeoutEffect(
    () => {
      setSaving(false);
      setOpen(false);
    },
    saving ? 600 : undefined,
  );

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!saving) setSaving(true);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) setOpen(next);
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <form className="grid gap-4" onSubmit={save}>
          <DialogHeader>
            <DialogTitle>Save plan to workspace</DialogTitle>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={pathId}>Workspace path</FieldLabel>
              <Input
                id={pathId}
                name="path"
                defaultValue={fileName}
                placeholder={fileName}
                spellCheck={false}
                disabled={saving}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" size="sm" disabled={saving} />}>
              Cancel
            </DialogClose>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
