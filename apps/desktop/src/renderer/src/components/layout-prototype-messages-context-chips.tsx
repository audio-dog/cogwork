// PROTOTYPE — throwaway. The context chips of a message of the person of the chat home layout
// prototype (wayfinder ticket #1535), after `UserMessageContextChips.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiChat3Line, RiFileLine, RiGitPullRequestLine, RiSparklingLine } from "@remixicon/react";

import type { ContextChip } from "./layout-prototype-chat-scripts";
import { usePrototype } from "./layout-prototype-context";

function ChipIcon({ kind }: { kind: ContextChip["kind"] }) {
  if (kind === "file") return <RiFileLine aria-hidden className="size-[1em] shrink-0 text-info-foreground" />;
  if (kind === "thread")
    return <RiChat3Line aria-hidden className="size-[1em] shrink-0 text-muted-foreground" />;
  if (kind === "skill")
    return <RiSparklingLine aria-hidden className="size-[1em] shrink-0 text-warning-foreground" />;
  return <RiGitPullRequestLine aria-hidden className="size-[1em] shrink-0 text-success-foreground" />;
}

const chipTooltipOf = (chip: ContextChip) => {
  if (chip.detail === undefined) return undefined;
  return chip.kind === "file" ? `${chip.detail}/${chip.label}` : chip.detail;
};

/** B8: `ContextChip` of t3code. A chip opens what it names, where the prototype has it. */
export function ContextChipView({ chip }: { chip: ContextChip }) {
  const { actions, meta } = usePrototype();
  const thread =
    chip.kind === "thread" ? meta.threads.find((candidate) => candidate.title === chip.label) : undefined;
  const tooltip = chipTooltipOf(chip);
  const chipClassName =
    "inline-flex max-w-full items-center gap-1 rounded-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/50";
  const body = (
    <>
      <ChipIcon kind={chip.kind} />
      <span className="min-w-0 truncate">{chip.label}</span>
    </>
  );
  function openChip() {
    if (thread) actions.openThread(thread.id);
    else if (chip.kind === "file") actions.showPanelTab("files");
    else if (chip.kind === "pull-request") actions.showPanelTab("diff");
  }
  const element =
    chip.kind === "skill" ? (
      <span className={chipClassName} />
    ) : (
      <button
        type="button"
        aria-label={chip.label}
        className={cn(chipClassName, "cursor-pointer hover:underline")}
        onClick={openChip}
      />
    );
  return (
    <Tooltip>
      <TooltipTrigger render={element}>{body}</TooltipTrigger>
      {tooltip !== undefined && <TooltipContent side="top">{tooltip}</TooltipContent>}
    </Tooltip>
  );
}
