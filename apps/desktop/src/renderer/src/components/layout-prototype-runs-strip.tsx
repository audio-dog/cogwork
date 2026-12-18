// PROTOTYPE — throwaway. The status of a Run, and the main view of a queued Run, which has no thread
// yet (wayfinder ticket #1755). The banner of a Run above its thread is `RunBanner` (E7).
// Delete this file with the other layout-prototype files.

import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cogwork/ui/components/empty";
import { cn } from "@cogwork/ui/lib/utils";

import type { RunRecord, Thread } from "./layout-prototype-data";
import { runStatusOf } from "./layout-prototype-runs-data";

export function RunStatusLabel({ thread, className }: { thread: Thread; className?: string }) {
  const status = runStatusOf(thread);
  const Icon = status.icon;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 text-xs font-medium",
        status.className,
        className,
      )}
    >
      <Icon className="size-3.5" />
      {status.label}
    </span>
  );
}

/** NW-06: a Run starts its thread when it starts. A queued Run has no thread yet. */
export function QueuedRunBody({ run }: { run: RunRecord }) {
  return (
    <Empty className="min-h-0 flex-1">
      <EmptyHeader>
        <EmptyTitle>Queued: {run.outcome}</EmptyTitle>
        <EmptyDescription>
          This Run has no thread yet. Its thread starts when a slot is free. {run.trigger}.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
