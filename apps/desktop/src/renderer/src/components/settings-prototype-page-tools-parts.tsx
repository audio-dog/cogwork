// PROTOTYPE — throwaway (#1739).
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiClaudeFill,
  RiCursorAiFill,
  RiGlobalLine,
  RiOpenaiFill,
  RiTerminalBoxLine,
} from "@remixicon/react";
import type { ComponentType, ReactNode } from "react";

import type { AgentDriver, AgentMcpServerSource } from "./settings-prototype-page-tools-model";

export const toolsGridActions =
  "@min-[42rem]/tools-table:grid @min-[42rem]/tools-table:grid-cols-[13rem_minmax(0,1fr)_max-content_max-content]";
export const agentGrid =
  "@min-[42rem]/tools-table:grid @min-[42rem]/tools-table:grid-cols-[13rem_minmax(0,1fr)_minmax(9rem,11.5rem)_max-content]";
export const subgridRow =
  "@min-[42rem]/tools-table:col-span-full @min-[42rem]/tools-table:grid-cols-subgrid @min-[42rem]/tools-table:gap-x-4";
export const tableHeadingRow =
  "hidden border-b border-border/50 px-4 py-2 text-xs font-normal text-muted-foreground/75 @min-[42rem]/tools-table:grid @min-[42rem]/tools-table:items-center";
export const statusTextClassName =
  "inline-flex max-w-full cursor-default items-center gap-1.5 rounded-xs text-xs leading-5 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

export function HintedText({
  label,
  className,
  focusable = false,
  children,
}: {
  label: ReactNode;
  className: string;
  focusable?: boolean;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span tabIndex={focusable ? 0 : undefined} className={className} />}>
        {children}
      </TooltipTrigger>
      <TooltipContent side="top" className="whitespace-pre-line">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

export function McpServerTitle({
  name,
  command,
  dimmed = false,
}: {
  name: string;
  command: boolean;
  dimmed?: boolean;
}) {
  const Glyph = command ? RiTerminalBoxLine : RiGlobalLine;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Glyph aria-hidden className={cn("size-4 shrink-0 text-muted-foreground", dimmed && "opacity-55")} />
      <HintedText
        label={name}
        className={cn(
          "min-w-0 truncate text-sm leading-5 font-medium",
          dimmed ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {name}
      </HintedText>
    </span>
  );
}

export function ServerAddressText({ summary }: { summary: string }) {
  return (
    <HintedText label={summary} className="block truncate font-mono text-xs leading-5 text-muted-foreground">
      {summary}
    </HintedText>
  );
}

export function EditControl({
  disabledReason,
  children,
}: {
  disabledReason: string | undefined;
  children: ReactNode;
}) {
  if (disabledReason === undefined) return children;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            role="group"
            aria-disabled="true"
            aria-label={disabledReason}
            className="inline-flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          />
        }
      >
        <span inert className="inline-flex">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">{disabledReason}</TooltipContent>
    </Tooltip>
  );
}

const agentIcons: Readonly<Record<AgentDriver, ComponentType<{ className?: string }>>> = {
  claude: RiClaudeFill,
  codex: RiOpenaiFill,
  cursor: RiCursorAiFill,
};

export function AgentIcon({ driver }: { driver: AgentDriver }) {
  const Icon = agentIcons[driver];
  return <Icon aria-hidden className="size-3.5 shrink-0" />;
}

export function AgentOption({ source }: { source: AgentMcpServerSource | undefined }) {
  if (source === undefined) return null;
  return (
    <span className="inline-flex items-center gap-2">
      <AgentIcon driver={source.driver} />
      {source.agent}
    </span>
  );
}
