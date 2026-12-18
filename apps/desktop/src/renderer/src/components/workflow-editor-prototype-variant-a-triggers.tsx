// PROTOTYPE — throwaway. "When" in variant A of the Workflow editor (wayfinder ticket #1536): the
// Triggers as a list of sentences, and the menu of the Trigger catalog (WM-32). Delete this file
// with the other workflow-editor-prototype files.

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
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiAddLine,
  RiCloseLine,
  RiGitPullRequestLine,
  RiMicLine,
  RiNodeTree,
  RiQuestionLine,
  RiRecordCircleLine,
  RiTimeLine,
} from "@remixicon/react";
import { Fragment, type ReactNode } from "react";

import type { TriggerEntry, TriggerGroup } from "./workflow-editor-prototype-catalog";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { FrontMatterPath } from "./workflow-editor-prototype-document";
import type { TriggerView } from "./workflow-editor-prototype-document-read";
import { markedClassName } from "./workflow-editor-prototype-variant-a-diagnostic";
import {
  TriggerRowContext,
  type TriggerRowContextValue,
  useTriggerRow,
} from "./workflow-editor-prototype-variant-a-trigger-context";
import { FiltersPart, StartedByControl } from "./workflow-editor-prototype-variant-a-trigger-extras";
import { TriggerMatch } from "./workflow-editor-prototype-variant-a-trigger-match";
import { TriggerPart } from "./workflow-editor-prototype-variant-a-trigger-parts";
import {
  newTriggerOf,
  type SentencePiece,
  triggerPieces,
} from "./workflow-editor-prototype-variant-a-trigger-sentence";
import { useMarkTarget, useSettingWrites } from "./workflow-editor-prototype-variant-a-ui";

function TriggerRowProvider({
  index,
  trigger,
  children,
}: {
  index: number;
  trigger: TriggerView;
  children: ReactNode;
}) {
  const writes = useSettingWrites();
  const path: FrontMatterPath = ["triggers", index];
  const value: TriggerRowContextValue = {
    state: { index, trigger },
    actions: {
      set: (name, next) => writes.set([...path, name], next),
      remove: (name) => writes.remove([...path, name]),
      setIn: (below, next) => writes.set([...path, ...below], next),
      removeIn: (below) => writes.remove([...path, ...below]),
      removeTrigger: () => writes.remove(path),
    },
    meta: { path },
  };
  return <TriggerRowContext value={value}>{children}</TriggerRowContext>;
}

function TriggerGroupIcon({ group }: { group: TriggerGroup | undefined }) {
  if (group === "Schedule") return <RiTimeLine aria-hidden />;
  if (group === "Issue") return <RiRecordCircleLine aria-hidden />;
  if (group === "Pull request") return <RiGitPullRequestLine aria-hidden />;
  if (group === "Granola") return <RiMicLine aria-hidden />;
  if (group === "Cogwork") return <RiNodeTree aria-hidden />;
  return <RiQuestionLine aria-hidden />;
}

function Piece({ piece }: { piece: SentencePiece }) {
  if (piece.kind === "text") return piece.text;
  return <TriggerPart piece={piece} />;
}

function TriggerRow() {
  const { state, actions, meta } = useTriggerRow();
  const mark = useMarkTarget(meta.path);
  const { entry } = state.trigger;
  return (
    <li
      {...mark}
      className={cn(
        "group/trigger -mx-2 flex items-start gap-2.5 rounded-lg px-2 py-1 hover:bg-muted/50 has-data-popup-open:bg-muted/50",
        markedClassName,
      )}
    >
      <span className="flex h-6 shrink-0 items-center text-muted-foreground [&_svg]:size-4">
        <TriggerGroupIcon group={entry?.group} />
      </span>
      <p className="min-w-0 flex-1 text-sm leading-6">
        {triggerPieces(state.trigger).map((piece, position) => (
          // The pieces of one sentence have a fixed order.
          <Piece key={position} piece={piece} />
        ))}
        {entry?.match && <TriggerMatch />}
        {entry !== null && entry.filters.length > 0 && <FiltersPart />}
      </p>
      <div className="flex shrink-0 items-center gap-0.5">
        {entry?.startedBy && <StartedByControl />}
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label="Remove this Trigger"
          className="text-muted-foreground opacity-0 group-focus-within/trigger:opacity-100 group-hover/trigger:opacity-100"
          onClick={actions.removeTrigger}
        >
          <RiCloseLine />
        </Button>
      </div>
    </li>
  );
}

function CatalogItem({ entry, onAdd }: { entry: TriggerEntry; onAdd: (entry: TriggerEntry) => void }) {
  return (
    <DropdownMenuItem onClick={() => onAdd(entry)}>
      {entry.label}
      {entry.system === "Linear" && <span className="text-muted-foreground">in Linear</span>}
      <span className="ms-auto ps-6 text-xs text-muted-foreground">
        {entry.kind === "condition" ? "Condition" : "Occurrence"}
      </span>
    </DropdownMenuItem>
  );
}

/** WM-04: a Workflow that sends a message has only schedule Triggers. */
const groupsOf = (form: "run" | "message", groups: ReadonlyArray<TriggerGroup>) =>
  form === "message" ? groups.filter((group) => group === "Schedule") : groups;

function AddTriggerMenu() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const { view } = meta;
  if (view === null) return null;
  const chained = meta.workflows.find((workflow) => workflow.form === "run" && workflow.name !== view.name);
  function add(entry: TriggerEntry) {
    const trigger = newTriggerOf(entry, chained?.name ?? "");
    // The first Trigger writes the whole list, so `triggers` goes to its place in the field order.
    if (view === null || view.triggers.length === 0) return writes.set(["triggers"], [trigger]);
    writes.set(["triggers", view.triggers.length], trigger);
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button size="xs" variant="ghost" className="-ml-1.5 text-muted-foreground" />}
      >
        <RiAddLine data-icon="inline-start" />
        Trigger
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-auto min-w-80">
        {groupsOf(view.form, meta.catalogs.triggerGroups).map((group, position) => (
          <Fragment key={group}>
            {position > 0 && <DropdownMenuSeparator />}
            <DropdownMenuGroup>
              <DropdownMenuLabel>{group}</DropdownMenuLabel>
              {meta.catalogs.triggers.flatMap((entry) =>
                entry.group === group ? [<CatalogItem key={entry.key} entry={entry} onAdd={add} />] : [],
              )}
            </DropdownMenuGroup>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The Triggers of the Workflow: any one starts it (WM-30). */
export function WhenSection() {
  const { meta } = useWorkflowEditor();
  if (meta.view === null) return null;
  return (
    <section aria-labelledby="workflow-when" className="flex flex-col gap-1">
      <h2 id="workflow-when" className="text-xs font-medium text-muted-foreground">
        When
      </h2>
      <ul className="flex flex-col">
        {meta.view.triggers.map((trigger, index) => (
          // A Trigger has no id: its place in the list is its name in a path.
          <TriggerRowProvider key={index} index={index} trigger={trigger}>
            <TriggerRow />
          </TriggerRowProvider>
        ))}
      </ul>
      <div>
        <AddTriggerMenu />
      </div>
    </section>
  );
}
