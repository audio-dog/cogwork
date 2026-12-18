// PROTOTYPE — throwaway. "Uses" in the composer of variant A of the Workflow editor (wayfinder
// ticket #1536): one chip for each Cogwork Tool, Skill and MCP server that the instructions name,
// and for each required MCP server (WM-25, AM-09). The look is that of the context chips of the
// chat composer. Delete this file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@cogwork/ui/components/hover-card";
import { cn } from "@cogwork/ui/lib/utils";
import { RiCloseLine, RiErrorWarningLine, RiInformationFill } from "@remixicon/react";
import type { ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import {
  type McpServer,
  mcpServerStateLabels,
  type Mention,
  mentionsIn,
} from "./workflow-editor-prototype-data";
import { markedClassName } from "./workflow-editor-prototype-variant-a-diagnostic";
import { MentionKindIcon, warningTextClassName } from "./workflow-editor-prototype-variant-a-mention-menu";
import { useMarkTarget, useSettingWrites } from "./workflow-editor-prototype-variant-a-ui";

const chipClassName =
  "inline-flex max-w-full cursor-default items-center gap-1 rounded-sm text-sm leading-[normal] font-medium [&_svg]:size-[1em] [&_svg]:shrink-0";

const chipActionClassName =
  "inline-flex size-[1.1em] shrink-0 cursor-pointer items-center justify-center rounded-sm text-current opacity-60 outline-none transition-colors hover:bg-foreground/15 hover:opacity-100 focus-visible:ring-1 focus-visible:ring-ring [&_svg]:size-[0.85em]";

const kindLabels = { tool: "Cogwork Tool", skill: "Skill", server: "MCP server" } as const;

function CardHeading({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="text-sm font-medium">{name}</span>
      <span className="ms-auto text-xs text-muted-foreground">{children}</span>
    </div>
  );
}

/** A Cogwork Tool or a Skill that the instructions name. The text is its only place. */
function MentionChip({ mention }: { mention: Mention }) {
  return (
    <HoverCard>
      <HoverCardTrigger delay={200} render={<span className={cn(chipClassName, "text-foreground")} />}>
        <MentionKindIcon kind={mention.kind} />
        <span className="max-w-[16em] min-w-0 truncate">{mention.name}</span>
      </HoverCardTrigger>
      <HoverCardContent side="top" align="start" className="flex w-72 flex-col gap-1.5">
        <CardHeading name={mention.name}>{kindLabels[mention.kind]}</CardHeading>
        <span className="text-sm leading-snug text-muted-foreground">{mention.description}</span>
      </HoverCardContent>
    </HoverCard>
  );
}

interface ServerUse {
  readonly name: string;
  /** `undefined`: no MCP server has this name. */
  readonly server: McpServer | undefined;
  /** The place of the server in `requires`. -1: the Workflow does not require it. */
  readonly requiredAt: number;
}

const stateLabelOf = (server: McpServer | undefined) =>
  server === undefined ? "Not found" : mcpServerStateLabels[server.state];

function ServerCard({ use, children }: { use: ServerUse; children?: ReactNode }) {
  const ready = use.server?.state === "ready";
  return (
    <HoverCardContent side="top" align="start" className="flex w-80 flex-col gap-2">
      <CardHeading name={use.server?.label ?? use.name}>MCP server</CardHeading>
      <span className={cn("flex items-center gap-1.5 text-xs", !ready && warningTextClassName)}>
        <span aria-hidden className={cn("size-1.5 rounded-full", ready ? "bg-success" : "bg-warning")} />
        {stateLabelOf(use.server)}
      </span>
      {use.server !== undefined && (
        <span className="font-mono text-xs leading-5 text-muted-foreground">
          {use.server.tools.join(", ")}
        </span>
      )}
      {children}
    </HoverCardContent>
  );
}

function RemoveRequirement({ use }: { use: ServerUse }) {
  const writes = useSettingWrites();
  return (
    <button
      type="button"
      aria-label={`Do not require ${use.name}`}
      className={chipActionClassName}
      onClick={() => writes.remove(["requires", use.requiredAt])}
    >
      <RiCloseLine />
    </button>
  );
}

/** A required MCP server that is ready. */
function ReadyServerChip({ use }: { use: ServerUse }) {
  return (
    <span className={cn(chipClassName, "text-foreground")}>
      <HoverCard>
        <HoverCardTrigger delay={200} render={<span className="inline-flex items-center gap-1" />}>
          <MentionKindIcon kind="server" />
          <span className="max-w-[16em] min-w-0 truncate">{use.name}</span>
        </HoverCardTrigger>
        <ServerCard use={use} />
      </HoverCard>
      <RemoveRequirement use={use} />
    </span>
  );
}

/** AM-09: a Run does not start while a required MCP server is not ready. */
function WaitingServerChip({ use }: { use: ServerUse }) {
  return (
    <span
      className={cn(chipClassName, "gap-1.5 rounded-md bg-warning/15 px-1.5 py-0.5", warningTextClassName)}
    >
      <HoverCard>
        <HoverCardTrigger delay={200} render={<span className="inline-flex items-center gap-1" />}>
          <RiErrorWarningLine aria-hidden />
          <span className="max-w-[16em] min-w-0 truncate">{use.name}</span>
          <span className="font-normal">{stateLabelOf(use.server).toLowerCase()}</span>
        </HoverCardTrigger>
        <ServerCard use={use}>
          <span className="text-sm leading-snug">A Run does not start until this MCP server is ready.</span>
        </ServerCard>
      </HoverCard>
      <Button size="xs" variant="link" className="h-auto p-0 text-current underline">
        Connect
      </Button>
      <RemoveRequirement use={use} />
    </span>
  );
}

/** Advice: the instructions name an MCP server that the Workflow does not require. */
function UnrequiredServerChip({ use }: { use: ServerUse }) {
  const { actions } = useWorkflowEditor();
  return (
    <HoverCard>
      <HoverCardTrigger delay={200} render={<span className={cn(chipClassName, "text-foreground")} />}>
        <MentionKindIcon kind="server" />
        <span className="max-w-[16em] min-w-0 truncate">{use.name}</span>
        <RiInformationFill aria-label="Advice" className="text-warning" />
      </HoverCardTrigger>
      <ServerCard use={use}>
        <span className="text-sm leading-snug">
          The instructions name this MCP server, and the Workflow does not require it.
        </span>
        <Button
          size="xs"
          variant="outline"
          className="self-start"
          onClick={() => actions.requireServer(use.name)}
        >
          Require it
        </Button>
      </ServerCard>
    </HoverCard>
  );
}

function ServerChip({ use }: { use: ServerUse }) {
  if (use.requiredAt === -1) return <UnrequiredServerChip use={use} />;
  if (use.server?.state === "ready") return <ReadyServerChip use={use} />;
  return <WaitingServerChip use={use} />;
}

/**
 * Open point 5. The row has the Cogwork Tools and the Skills that the instructions name, then each
 * MCP server: one that the instructions name, and one that is only in `requires`.
 */
export function UsesRow() {
  const { state, meta } = useWorkflowEditor();
  const mark = useMarkTarget(["requires"]);
  const requires = meta.view?.requires ?? [];
  const mentioned = mentionsIn(state.body);
  const serverNames = [
    ...mentioned.flatMap((mention) => (mention.kind === "server" ? [mention.name] : [])),
    ...requires,
  ];
  const uses = [...new Set(serverNames)].map((name) => ({
    name,
    server: meta.catalogs.servers.find((server) => server.name === name),
    requiredAt: requires.indexOf(name),
  }));
  const named = mentioned.filter((mention) => mention.kind !== "server");
  if (named.length === 0 && uses.length === 0) return null;
  return (
    <div
      {...mark}
      className={cn(
        "mx-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg px-2 py-1.5",
        markedClassName,
      )}
    >
      <span className="text-xs text-muted-foreground">Uses</span>
      {named.map((mention) => (
        <MentionChip key={mention.name} mention={mention} />
      ))}
      {uses.map((use) => (
        <ServerChip key={use.name} use={use} />
      ))}
    </div>
  );
}
