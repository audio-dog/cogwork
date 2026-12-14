// PROTOTYPE — throwaway. The stages and the lines of the worktree setup card in the timeline of the
// chat home layout prototype (wayfinder ticket #1535), after `WorktreeSetupCard.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Spinner } from "@cogwork/ui/components/spinner";
import { cn } from "@cogwork/ui/lib/utils";
import { RiCheckboxBlankCircleLine, RiCheckLine, RiCloseLine } from "@remixicon/react";

import type {
  WorktreeSetupInput,
  WorktreeSetupOutput,
  WorktreeStageStatus,
} from "./layout-prototype-chat-tools";

type SetupOutcome = WorktreeSetupOutput["outcome"];
type SetupStage = WorktreeSetupInput["stages"][number];

function setupHeaderLabel(outcome: SetupOutcome | undefined) {
  if (outcome === undefined) return "Setting up worktree…";
  if (outcome === "ready") return "Worktree ready";
  if (outcome === "script-failed") return "Worktree ready, setup script failed";
  if (outcome === "failed") return "Worktree setup failed";
  return "Worktree setup cancelled";
}

function StageIcon({ status }: { status: WorktreeStageStatus }) {
  if (status === "running") return <Spinner className="shrink-0" />;
  if (status === "done") return <RiCheckLine aria-hidden className="size-4 shrink-0" />;
  if (status === "failed") return <RiCloseLine aria-hidden className="size-4 shrink-0" />;
  return <RiCheckboxBlankCircleLine aria-hidden className="size-4 shrink-0" />;
}

function SetupLine({ status, children }: { status: WorktreeStageStatus; children: string }) {
  return (
    <div className="relative w-full min-w-0 rounded-md px-0.5 py-0.5">
      <div className="flex min-h-6 min-w-0 items-center gap-1.5 text-sm leading-relaxed select-none">
        <span
          className={cn(
            "flex size-6 shrink-0 items-center justify-center text-muted-foreground",
            status === "pending" && "opacity-40",
          )}
        >
          <StageIcon status={status} />
        </span>
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            status === "failed" && "text-destructive",
            status === "pending" && "text-muted-foreground opacity-40",
            status === "running" && "shimmer text-muted-foreground",
            status === "done" && "text-muted-foreground",
          )}
        >
          {children}
        </span>
      </div>
    </div>
  );
}

export function SetupHeaderRow({ outcome }: { outcome: SetupOutcome | undefined }) {
  return (
    <div className="border-b border-border/60 pt-1 pb-2">
      <div
        className={cn(
          "flex h-6 min-w-0 items-baseline gap-2 px-1 text-sm leading-relaxed tabular-nums",
          outcome === "failed" && "text-destructive",
          outcome !== "failed" && "text-muted-foreground",
        )}
      >
        <span className={cn("min-w-0 truncate", outcome === undefined && "shimmer")}>
          {setupHeaderLabel(outcome)}
        </span>
      </div>
    </div>
  );
}

const outputTailSlots = [0, 1, 2, 3];

function tailLine(lines: ReadonlyArray<string>, slot: number) {
  const line = lines[lines.length - outputTailSlots.length + slot] ?? "";
  return line.length === 0 ? "\u00a0" : line;
}

function OutputTail({ lines, failed }: { lines: ReadonlyArray<string>; failed: boolean }) {
  return (
    <pre
      className={cn(
        "mb-1 ml-8 overflow-hidden rounded-md border px-2.5 py-1.5 font-mono text-[0.6875rem] leading-relaxed select-text",
        failed && "border-destructive/20 bg-destructive/10 text-destructive",
        !failed && "border-border bg-muted text-muted-foreground",
      )}
    >
      {outputTailSlots.map((slot) => (
        <div key={slot} className="truncate whitespace-pre">
          {tailLine(lines, slot)}
        </div>
      ))}
    </pre>
  );
}

export function SetupStages({
  stages,
  setupStageIndex,
  tail,
}: {
  stages: ReadonlyArray<SetupStage>;
  setupStageIndex: number;
  tail: ReadonlyArray<string>;
}) {
  const setupStage = stages[setupStageIndex];
  const showTail = setupStage?.status === "failed" || (setupStage?.status === "running" && tail.length > 0);
  return (
    <div className="pt-1.5">
      {stages.map((stage, index) => (
        <div key={stage.label}>
          <SetupLine status={stage.status}>{stage.label}</SetupLine>
          {index === setupStageIndex && showTail && (
            <OutputTail lines={tail} failed={stage.status === "failed"} />
          )}
        </div>
      ))}
    </div>
  );
}

/** The setup of a worktree whose agent went on to work folds into one line. */
export function CollapsedSummaryRow({
  outcome,
  stage,
}: {
  outcome: SetupOutcome;
  stage: SetupStage | undefined;
}) {
  const status = outcome === "script-failed" || stage?.status === "failed" ? "failed" : "done";
  return <SetupLine status={status}>{setupHeaderLabel(outcome)}</SetupLine>;
}
