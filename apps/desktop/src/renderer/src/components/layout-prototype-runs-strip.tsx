// PROTOTYPE — throwaway. The status of a Run, and the main view of a queued Run, which has no thread
// yet (wayfinder ticket #1755). The banner of a Run above its thread is `RunBanner` (E7).
// Delete this file with the other layout-prototype files.

import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@cogwork/ui/components/empty";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtomValue } from "@effect/atom-react";

import { layoutPrototypeNeedsYouAtoms } from "../store/layout-prototype-needs-you";
import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { waitReasonOf } from "./layout-prototype-needs-you-data";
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

/** WR-A3: a Work item that waits in the queue has no Run and no thread yet. It shows the reason of the wait. */
export function QueuedRunBody() {
  const { meta } = usePrototype();
  const fixedProblems = useAtomValue(layoutPrototypeNeedsYouAtoms.fixedProblems);
  return (
    <Empty className="min-h-0 flex-1">
      <EmptyHeader>
        <EmptyTitle>Queued: {waitReasonOf(meta.thread, fixedProblems)}</EmptyTitle>
        <EmptyDescription>
          This Work item has no thread yet. Its thread starts when its Run starts. {meta.thread.run?.trigger}.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
