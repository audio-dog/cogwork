// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@cogwork/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { RadioGroup, RadioGroupItem } from "@cogwork/ui/components/radio-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import {
  RiAddLine,
  RiArrowDownSLine,
  RiCpuLine,
  RiDraggable,
  RiFolderLine,
  RiGitBranchLine,
  RiGitPullRequestLine,
  RiRecordCircleLine,
  RiRobot2Line,
  RiSquareLine,
  RiTerminalBoxLine,
  RiText,
  RiTimeLine,
} from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentType, type KeyboardEvent, useId } from "react";

import { SettingResetButton, SettingsRow } from "./settings-prototype-layout";
import { sidebarRowLayoutTargetId } from "./settings-prototype-page-appearance-data";
import {
  addSidebarRowSpacer,
  canPlaceSidebarRowItem,
  defaultSidebarRowLayout,
  findSidebarRowToken,
  isDefaultSidebarRowLayout,
  moveSidebarRowToken,
  setSidebarRowTokenForm,
  sidebarRowFormLabels,
  type SidebarRowItemForm,
  sidebarRowItemForms,
  type SidebarRowItemId,
  sidebarRowItemLabels,
  type SidebarRowLayout,
  SidebarRowLayoutContext,
  type SidebarRowLine,
  sidebarRowLineLabels,
  sidebarRowLines,
  type SidebarRowToken,
  useSidebarRowLayout,
} from "./settings-prototype-page-appearance-sidebar-rows-data";
import { SidebarRowsPreview } from "./settings-prototype-page-appearance-sidebar-rows-preview";
import { settingsWords } from "./settings-prototype-words";

const itemIcons: Readonly<
  Record<Exclude<SidebarRowItemId, "spacer">, ComponentType<{ className?: string }>>
> = {
  title: RiText,
  projectIcon: RiSquareLine,
  projectName: RiFolderLine,
  branch: RiGitBranchLine,
  terminals: RiTerminalBoxLine,
  subagents: RiRobot2Line,
  pullRequest: RiGitPullRequestLine,
  issues: RiRecordCircleLine,
  harness: RiCpuLine,
  time: RiTimeLine,
};

interface KeyMoveFacts {
  readonly layout: SidebarRowLayout;
  readonly line: SidebarRowLine;
  readonly index: number;
  readonly token: SidebarRowToken;
}

const neighborLineTarget = (facts: KeyMoveFacts, offset: number) => {
  const line = sidebarRowLines[sidebarRowLines.indexOf(facts.line) + offset];
  const canMoveToLine = line !== undefined && canPlaceSidebarRowItem(facts.token.id, line);
  return canMoveToLine ? { line, index: Math.min(facts.index, facts.layout.lines[line].length) } : null;
};

const keyMoveTargets = new Map([
  [
    "ArrowLeft",
    (facts: KeyMoveFacts) => (facts.index > 0 ? { line: facts.line, index: facts.index - 1 } : null),
  ],
  [
    "ArrowRight",
    (facts: KeyMoveFacts) =>
      facts.index < facts.layout.lines[facts.line].length - 1
        ? { line: facts.line, index: facts.index + 1 }
        : null,
  ],
  ["ArrowUp", (facts: KeyMoveFacts) => neighborLineTarget(facts, -1)],
  ["ArrowDown", (facts: KeyMoveFacts) => neighborLineTarget(facts, 1)],
]);

function ItemFormMenu({ token }: { token: SidebarRowToken }) {
  const { state, actions } = useSidebarRowLayout();
  const menuTitle = `Show ${sidebarRowItemLabels[token.id]} as`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button type="button" size="icon-xs" variant="ghost" className="text-muted-foreground" />}
        aria-label={menuTitle}
      >
        <RiArrowDownSLine aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-auto">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{menuTitle}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={token.form}
            onValueChange={(form: SidebarRowItemForm) =>
              actions.change(setSidebarRowTokenForm(state.layout, token.key, form))
            }
          >
            {(sidebarRowItemForms[token.id] ?? []).map((form) => (
              <DropdownMenuRadioItem key={form} value={form}>
                {sidebarRowFormLabels[form]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SpacerFace() {
  return (
    <span className="flex h-7 w-full items-center justify-center rounded-md border border-dashed border-muted-foreground/35 text-xs text-muted-foreground/60">
      space
    </span>
  );
}

function ItemFace({ token }: { token: SidebarRowToken }) {
  if (token.id === "spacer") return <SpacerFace />;
  const Icon = itemIcons[token.id];
  return (
    <span
      className={cn(
        "inline-flex h-7 max-w-56 items-center gap-1.5 rounded-md border border-border bg-background ps-1 pe-2 text-xs",
        token.form !== null && "h-6 border-0 bg-transparent pe-0.5",
      )}
    >
      <RiDraggable aria-hidden className="size-3 shrink-0 text-muted-foreground/50" />
      <span className="flex min-w-0 items-center gap-1.5">
        <Icon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 truncate">{sidebarRowItemLabels[token.id]}</span>
        {token.form ? (
          <span className="shrink-0 text-muted-foreground/70">{sidebarRowFormLabels[token.form]}</span>
        ) : null}
      </span>
    </span>
  );
}

function DraggableChip({
  token,
  line,
  index,
}: {
  token: SidebarRowToken;
  line: SidebarRowLine;
  index: number;
}) {
  const { state, actions } = useSidebarRowLayout();
  const name = sidebarRowItemLabels[token.id];
  const dragging = state.draggingKey === token.key;
  const moveWithKey = (event: KeyboardEvent) => {
    const targetOf = keyMoveTargets.get(event.key);
    if (!targetOf) return;
    event.preventDefault();
    const target = targetOf({ layout: state.layout, line, index, token });
    if (target) actions.change(moveSidebarRowToken(state.layout, token.key, target.line, target.index));
  };
  const dropBefore = () => {
    const draggedKey = state.draggingKey;
    if (draggedKey === null || draggedKey === token.key) return;
    const others = state.layout.lines[line].filter((entry) => entry.key !== draggedKey);
    const targetIndex = others.findIndex((entry) => entry.key === token.key);
    actions.change(moveSidebarRowToken(state.layout, draggedKey, line, targetIndex));
    actions.setDraggingKey(null);
  };
  const chip = (
    <button
      type="button"
      draggable
      aria-label={`Move ${name}`}
      onDragStart={() => actions.setDraggingKey(token.key)}
      onDragEnd={() => actions.setDraggingKey(null)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        dropBefore();
      }}
      onKeyDown={moveWithKey}
      className={cn(
        "cursor-grab touch-none rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing",
        token.id === "spacer" && "min-w-16 flex-1",
        dragging && token.form === null && "opacity-40",
      )}
    >
      <ItemFace token={token} />
    </button>
  );
  if (token.id === "spacer") return chip;
  const withTooltip = (
    <Tooltip>
      <TooltipTrigger render={chip} />
      <TooltipContent side="top">{name}</TooltipContent>
    </Tooltip>
  );
  if (token.form === null) return withTooltip;
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center rounded-md border border-border bg-background pe-0.5",
        dragging && "opacity-40",
      )}
    >
      {withTooltip}
      <ItemFormMenu token={token} />
    </span>
  );
}

function Lane({ line }: { line: SidebarRowLine }) {
  const { state, actions } = useSidebarRowLayout();
  const tokens = state.layout.lines[line];
  const hidden = line === "hidden";
  const draggedId =
    state.draggingKey === null
      ? null
      : (findSidebarRowToken(state.layout, state.draggingKey)?.token.id ?? null);
  const refusesDrag = draggedId !== null && !canPlaceSidebarRowItem(draggedId, line);
  const dropAtEnd = () => {
    if (state.draggingKey === null || refusesDrag) return;
    actions.change(moveSidebarRowToken(state.layout, state.draggingKey, line, tokens.length));
    actions.setDraggingKey(null);
  };
  return (
    <fieldset aria-label={sidebarRowLineLabels[line]} className="min-w-0">
      <div
        role="presentation"
        onDragOver={(event) => {
          if (!refusesDrag) event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          dropAtEnd();
        }}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-lg px-3 py-1.5",
          hidden ? "border border-dashed border-border" : "bg-muted/50",
          refusesDrag && "opacity-50",
        )}
      >
        <span className="w-14 shrink-0 text-xs text-muted-foreground">{sidebarRowLineLabels[line]}</span>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {tokens.map((token, index) => (
            <DraggableChip key={token.key} token={token} line={line} index={index} />
          ))}
          {hidden && tokens.length === 0 ? (
            <span className="text-xs text-muted-foreground/70">Drop an item here to hide it.</span>
          ) : null}
        </div>
      </div>
    </fieldset>
  );
}

const sketchRows = [
  { key: "full", lines: [true, true, true] },
  { key: "title-only", lines: [false, true, false] },
  { key: "no-last-line", lines: [true, true, false] },
] as const;
const sketchLines = [
  { name: "project", width: "w-3/5", fill: "bg-muted-foreground/50" },
  { name: "title", width: "w-full", fill: "bg-foreground/70" },
  { name: "details", width: "w-4/5", fill: "bg-muted-foreground/50" },
] as const;

function HeightSketch({ same }: { same: boolean }) {
  return (
    <span
      aria-hidden
      className="flex w-24 shrink-0 flex-col gap-1 rounded-md bg-muted p-1.5 ring-1 ring-border ring-inset"
    >
      {sketchRows.map((row) => (
        <span
          key={row.key}
          className="flex flex-col gap-1 rounded-sm bg-background px-2 py-1.5 ring-1 ring-border/70"
        >
          {sketchLines.flatMap((line, index) =>
            row.lines[index] || same
              ? [
                  <span
                    key={line.name}
                    className={cn("h-1 rounded-full", line.width, row.lines[index] && line.fill)}
                  />,
                ]
              : [],
          )}
        </span>
      ))}
    </span>
  );
}

const heightChoices = [
  { value: "fit", label: "Fit each thread", same: false },
  { value: "same", label: "Same height", same: true },
] as const;

function RowHeightChoice() {
  const { state, actions } = useSidebarRowLayout();
  return (
    <section className="flex flex-col gap-2">
      <span id="sidebar-row-height-label" className="text-xs text-muted-foreground">
        Row height
      </span>
      <RadioGroup
        aria-labelledby="sidebar-row-height-label"
        value={state.layout.sameHeight ? "same" : "fit"}
        onValueChange={(value) => actions.change({ ...state.layout, sameHeight: value === "same" })}
        className="grid grid-cols-1 sm:grid-cols-2"
      >
        {heightChoices.map((choice) => (
          <label
            key={choice.value}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-lg border p-2.5 text-sm",
              choice.same === state.layout.sameHeight ? "border-ring/60 bg-accent/40" : "border-border",
            )}
          >
            <HeightSketch same={choice.same} />
            <RadioGroupItem value={choice.value} />
            {choice.label}
          </label>
        ))}
      </RadioGroup>
    </section>
  );
}

function LayoutLanes() {
  const { state, actions } = useSidebarRowLayout();
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">Layout · drag items to move them</span>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => actions.change(addSidebarRowSpacer(state.layout))}
        >
          <RiAddLine aria-hidden />
          Spacer
        </Button>
      </div>
      <div className="flex flex-col gap-1.5">
        {sidebarRowLines.map((line) => (
          <Lane key={line} line={line} />
        ))}
      </div>
    </section>
  );
}

const sidebarRowLayoutAtom = Atom.family((_instance: string) => Atom.make(defaultSidebarRowLayout));
const draggingKeyAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));

export function SidebarThreadRowsRow() {
  const instance = useId();
  const [layout, setLayout] = useAtom(sidebarRowLayoutAtom(instance));
  const [draggingKey, setDraggingKey] = useAtom(draggingKeyAtom(instance));
  const isDefault = isDefaultSidebarRowLayout(layout);
  const reset = () => setLayout(defaultSidebarRowLayout);
  return (
    <SettingsRow
      id={sidebarRowLayoutTargetId}
      title="Sidebar thread rows"
      description="Choose what sidebar thread cards show, and where."
      reset={
        isDefault ? null : (
          <SettingResetButton
            ariaLabel="Reset sidebar thread rows to default"
            tooltip={settingsWords.reset.machine}
            onClick={reset}
          />
        )
      }
      control={
        <Dialog>
          <DialogTrigger
            render={<Button type="button" variant="outline" size="sm" className="w-full sm:w-40" />}
          >
            Customize
          </DialogTrigger>
          <DialogContent className="max-h-[calc(100dvh-4rem)] overflow-y-auto sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>Sidebar thread rows</DialogTitle>
              <DialogDescription>Choose what each thread row shows, and where.</DialogDescription>
            </DialogHeader>
            <SidebarRowLayoutContext
              value={{ state: { layout, draggingKey }, actions: { change: setLayout, setDraggingKey } }}
            >
              <div className="flex flex-col gap-5">
                <SidebarRowsPreview />
                <LayoutLanes />
                <p className="-mt-3 text-xs text-muted-foreground">
                  A thread's status, such as Working or Done, shows in place of its time. With the time
                  hidden, the status stays at the end of the top line.
                </p>
                <RowHeightChoice />
              </div>
            </SidebarRowLayoutContext>
            <DialogFooter>
              <Button type="button" variant="ghost" disabled={isDefault} onClick={reset}>
                Reset
              </Button>
              <DialogClose render={<Button type="button" />}>Done</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      }
    />
  );
}
