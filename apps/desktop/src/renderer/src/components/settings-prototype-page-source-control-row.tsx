// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent } from "@cogwork/ui/components/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowDownSLine, RiExternalLinkLine } from "@remixicon/react";
import { type ComponentType, type ReactNode, useState } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { useSettingsSearchTarget } from "./settings-prototype-layout";

export const inlineCodeClassName = "rounded bg-muted px-1 py-px text-[0.625rem]";

export function InlineCode({ children }: { children: ReactNode }) {
  return <code className={inlineCodeClassName}>{children}</code>;
}

export function ExternalInlineLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex items-center gap-1 text-foreground underline underline-offset-2 hover:text-primary"
    >
      {children}
      <RiExternalLinkLine aria-hidden className="size-3" />
    </a>
  );
}

export function RedactedAccount({
  account,
  revealed,
  onToggle,
  hiddenLabel = "Hidden account",
}: {
  account: string;
  revealed: boolean;
  onToggle?: () => void;
  hiddenLabel?: string;
}) {
  const content = revealed ? (
    <span className="min-w-0 truncate font-mono text-[0.625rem]">{account}</span>
  ) : (
    <span className="min-w-0 truncate font-mono text-[0.625rem]">
      <span className="blur-xs select-none" aria-hidden>
        {"•".repeat(account.length)}
      </span>
      <span className="sr-only">{hiddenLabel}</span>
    </span>
  );
  if (!onToggle) return content;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            className="min-w-0 cursor-pointer rounded-sm text-left outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            aria-label="Toggle source control account visibility"
            aria-pressed={revealed}
            onClick={onToggle}
          />
        }
      >
        {content}
      </TooltipTrigger>
      <TooltipContent side="top">{revealed ? "Click to hide account" : "Click to reveal account"}</TooltipContent>
    </Tooltip>
  );
}

export function DiscoveryRow({
  id,
  icon: Icon,
  dotClassName,
  label,
  note,
  badge,
  summary,
  control,
  children,
}: {
  id?: string;
  icon: ComponentType<{ className?: string }>;
  dotClassName: string;
  label: string;
  note?: ReactNode;
  badge?: ReactNode;
  summary: ReactNode;
  control?: ReactNode;
  children?: ReactNode;
}) {
  const { state } = useSettingsPrototype();
  const targetRef = useSettingsSearchTarget<HTMLDivElement>(id);
  const [isExpanded, setIsExpanded] = useState(false);
  const [seenJumpTargetId, setSeenJumpTargetId] = useState<string | null>(null);
  if (seenJumpTargetId !== state.jumpTargetId) {
    setSeenJumpTargetId(state.jumpTargetId);
    if (id !== undefined && state.jumpTargetId === id) setIsExpanded(true);
  }
  const hasDetails = children !== undefined;
  return (
    <div
      id={id}
      ref={targetRef}
      tabIndex={-1}
      className="transition-colors outline-none first:rounded-t-xl last:rounded-b-xl hover:bg-muted/20"
    >
      <div className="px-3 py-3 sm:px-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="relative inline-flex size-5 shrink-0 items-center justify-center">
                <Icon className="size-4.5 text-foreground/80" />
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute -top-0.5 -left-0.5 size-2 rounded-full ring-2 ring-background",
                    dotClassName,
                  )}
                />
              </span>
              <span className="truncate text-sm font-medium text-foreground">{label}</span>
              {note}
              {badge}
            </div>
            <p className="flex min-w-0 flex-wrap items-center gap-x-1 text-xs leading-normal text-muted-foreground/80">
              {summary}
            </p>
          </div>
          <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto sm:justify-end">
            {hasDetails ? (
              <Button
                size="icon-xs"
                variant="ghost"
                className="text-muted-foreground"
                onClick={() => setIsExpanded(!isExpanded)}
                aria-expanded={isExpanded}
                aria-label={`Toggle ${label} details`}
              >
                <RiArrowDownSLine className={cn("size-3.5 transition-transform", isExpanded && "rotate-180")} />
              </Button>
            ) : null}
            {control}
          </div>
        </div>
      </div>
      {hasDetails ? (
        <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
          <CollapsibleContent>
            <div className="px-3 pt-1 pb-4 sm:px-4">{children}</div>
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </div>
  );
}
