// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import {
  RiCpuLine,
  RiGitBranchLine,
  RiGitPullRequestLine,
  RiRecordCircleLine,
  RiRobot2Line,
  RiShuffleLine,
  RiTerminalBoxLine,
} from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentType, type ReactNode, useId, useRef } from "react";

import {
  type SampleThread,
  sampleThreads,
  type SidebarRowItemId,
  type SidebarRowToken,
  useSidebarRowLayout,
} from "./settings-prototype-page-appearance-sidebar-rows-data";

function IconFact({
  icon: Icon,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  children?: ReactNode;
}) {
  return (
    <span className="flex min-w-0 shrink-0 items-center gap-1 text-muted-foreground">
      <Icon className="size-3 shrink-0" />
      {children ? <span className="truncate">{children}</span> : null}
    </span>
  );
}

const tokenFaces: Readonly<
  Record<SidebarRowItemId, (thread: SampleThread, token: SidebarRowToken) => ReactNode>
> = {
  title: (thread, token) => (
    <span
      className={cn(
        "min-w-0 text-foreground",
        (token.form ?? "truncate") === "truncate" && "truncate",
        token.form === "wrap" && "line-clamp-2",
      )}
    >
      {thread.title}
    </span>
  ),
  projectIcon: () => <span className="size-3 shrink-0 rounded-sm bg-muted-foreground/40" />,
  projectName: (thread) => <span className="truncate text-muted-foreground">{thread.project}</span>,
  branch: (thread, token) =>
    thread.branch ? (
      <IconFact icon={RiGitBranchLine}>{token.form === "wide" ? thread.branch : null}</IconFact>
    ) : null,
  terminals: (thread) =>
    thread.terminals ? <IconFact icon={RiTerminalBoxLine}>{thread.terminals}</IconFact> : null,
  pullRequest: (thread) =>
    thread.pullRequest ? <IconFact icon={RiGitPullRequestLine}>{thread.pullRequest}</IconFact> : null,
  issues: (thread) => (thread.issue ? <IconFact icon={RiRecordCircleLine}>{thread.issue}</IconFact> : null),
  harness: (thread) => (thread.harness ? <IconFact icon={RiCpuLine} /> : null),
  subagents: (thread) =>
    thread.subagents ? <IconFact icon={RiRobot2Line}>{thread.subagents}</IconFact> : null,
  time: (thread) => <span className="shrink-0 text-muted-foreground">{thread.time}</span>,
  spacer: () => <span className="min-w-2 flex-1" />,
};

function PreviewLine({ thread, tokens }: { thread: SampleThread; tokens: ReadonlyArray<SidebarRowToken> }) {
  const { state } = useSidebarRowLayout();
  const faces = tokens.map((token) => ({ token, face: tokenFaces[token.id](thread, token) }));
  const hasContent = faces.some((entry) => entry.token.id !== "spacer" && entry.face !== null);
  const showsLine = hasContent || state.layout.sameHeight;
  return showsLine ? (
    <span className="flex min-h-4 items-center gap-1.5">
      {faces.map((entry) => (
        <span key={entry.token.key} className="contents">
          {entry.face}
        </span>
      ))}
    </span>
  ) : null;
}

const previewMinWidth = 13 * 16;
const previewDefaultWidth = 16 * 16;
const widthStepByKey = new Map([
  ["ArrowLeft", -16],
  ["ArrowRight", 16],
]);

function PreviewWidthHandle({
  width,
  onWidthChange,
}: {
  width: number;
  onWidthChange: (width: number) => void;
}) {
  const dragRef = useRef<{ x: number; width: number } | null>(null);
  const fit = (handle: HTMLElement, next: number) => {
    const box = handle.parentElement?.parentElement;
    const room = box ? box.clientWidth - 32 : Number.POSITIVE_INFINITY;
    onWidthChange(Math.max(previewMinWidth, Math.round(Math.min(next, room))));
  };
  const endDrag = () => {
    dragRef.current = null;
  };
  return (
    <button
      type="button"
      aria-label="Preview width"
      className="absolute inset-y-0 -end-2 h-full w-3 cursor-col-resize touch-none rounded-sm outline-none after:absolute after:inset-y-2 after:start-1/2 after:w-0.5 after:-translate-x-1/2 after:rounded-full after:bg-border hover:after:bg-primary/60 focus-visible:after:bg-primary"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { x: event.clientX, width };
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current;
        if (drag) fit(event.currentTarget, drag.width + (event.clientX - drag.x) * 2);
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={() => onWidthChange(previewDefaultWidth)}
      onKeyDown={(event) => {
        const step = widthStepByKey.get(event.key);
        if (step === undefined) return;
        event.preventDefault();
        fit(event.currentTarget, width + step);
      }}
    />
  );
}

const firstSampleAtom = Atom.family((_instance: string) => Atom.make(0));
const selectedThreadIdAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));
const previewWidthAtom = Atom.family((_instance: string) => Atom.make(previewDefaultWidth));

export function SidebarRowsPreview() {
  const { state } = useSidebarRowLayout();
  const instance = useId();
  const [firstSample, setFirstSample] = useAtom(firstSampleAtom(instance));
  const [selectedId, setSelectedId] = useAtom(selectedThreadIdAtom(instance));
  const [width, setWidth] = useAtom(previewWidthAtom(instance));
  const threads = [...sampleThreads.slice(firstSample), ...sampleThreads.slice(0, firstSample)];
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Preview</span>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => setFirstSample((firstSample + 1) % sampleThreads.length)}
        >
          <RiShuffleLine aria-hidden />
          Randomize
        </Button>
      </div>
      <div className="flex max-h-96 justify-center overflow-y-auto overscroll-contain rounded-lg border border-border/60 bg-muted/60 px-4 py-3">
        <div
          className="relative h-fit max-w-full shrink-0 rounded-md bg-sidebar text-sidebar-foreground"
          style={{ width }}
        >
          <ul role="presentation" className="flex flex-col p-1">
            {threads.map((thread) => (
              <li key={thread.id}>
                <button
                  type="button"
                  aria-pressed={thread.id === selectedId}
                  className={cn(
                    "flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 text-left text-xs outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    thread.id === selectedId && "bg-sidebar-accent",
                  )}
                  onClick={() => setSelectedId(thread.id === selectedId ? null : thread.id)}
                >
                  <PreviewLine thread={thread} tokens={state.layout.lines.top} />
                  <PreviewLine thread={thread} tokens={state.layout.lines.middle} />
                  <PreviewLine thread={thread} tokens={state.layout.lines.bottom} />
                </button>
              </li>
            ))}
          </ul>
          <PreviewWidthHandle width={width} onWidthChange={setWidth} />
        </div>
      </div>
    </section>
  );
}
