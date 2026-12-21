// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import { RiCheckLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentType, useId } from "react";

import { SettingsRow, SettingsSection } from "./settings-prototype-layout";
import { agentMcpServersSectionId } from "./settings-prototype-page-tools-data";
import {
  type AgentDriver,
  type AgentMcpServer,
  agentMcpServerState,
  type AgentMcpServerState,
  agentsOf,
  formatAgentSourcesCompact,
  formatAgentSourcesDetail,
  type McpServer,
  sortAgentMcpServers,
  suggestMcpServerName,
  transportSummary,
} from "./settings-prototype-page-tools-model";
import {
  agentGrid,
  AgentIcon,
  AgentOption,
  EditControl,
  HintedText,
  McpServerTitle,
  ServerAddressText,
  statusTextClassName,
  subgridRow,
  tableHeadingRow,
} from "./settings-prototype-page-tools-parts";

interface RowStateProps {
  readonly server: AgentMcpServer;
  readonly editDisabledReason: string | undefined;
  readonly onImport: (server: AgentMcpServer) => void;
}

function AddedState() {
  return (
    <HintedText
      label="Already in Cogwork."
      className="inline-flex cursor-default items-center gap-1 text-xs leading-5 text-muted-foreground"
    >
      <RiCheckLine aria-hidden className="size-3.5 shrink-0" />
      Added
    </HintedText>
  );
}

function UnsupportedState() {
  return (
    <HintedText focusable label="Uses SSE, which Cogwork doesn't support." className={statusTextClassName}>
      <span aria-hidden className="size-2 shrink-0 rounded-full bg-warning" />
      Unsupported
    </HintedText>
  );
}

function AddState({ server, editDisabledReason, onImport }: RowStateProps) {
  return (
    <EditControl disabledReason={editDisabledReason}>
      <Button
        size="sm"
        variant="outline"
        aria-label={`Add ${server.name} to Cogwork`}
        disabled={editDisabledReason !== undefined}
        onClick={() => onImport(server)}
      >
        Add
      </Button>
    </EditControl>
  );
}

const rowStates: Readonly<Record<AgentMcpServerState, ComponentType<RowStateProps>>> = {
  "can-add": AddState,
  added: AddedState,
  unsupported: UnsupportedState,
};

function AgentMcpServerRow({
  server,
  state,
  first,
  editDisabledReason,
  onImport,
}: RowStateProps & { state: AgentMcpServerState; first: boolean }) {
  const quiet = state !== "can-add";
  const agents = agentsOf(server.sources);
  const RowState = rowStates[state];
  return (
    <div
      className={cn(
        "grid min-h-10.5 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-4 py-2 transition-colors last:rounded-b-xl hover:bg-muted/25 @min-[42rem]/tools-table:py-1.5",
        subgridRow,
        first ? "@max-[42rem]/tools-table:rounded-t-xl" : "border-t border-border/50",
      )}
    >
      <div className="min-w-0">
        <McpServerTitle name={server.name} command={server.transport?.type === "stdio"} dimmed={quiet} />
      </div>
      <div className="col-start-1 row-start-2 min-w-0 @min-[42rem]/tools-table:col-start-2 @min-[42rem]/tools-table:row-start-1">
        {server.transport ? (
          <ServerAddressText summary={transportSummary(server.transport)} />
        ) : (
          <span className="block truncate text-xs leading-5 text-muted-foreground">SSE transport</span>
        )}
      </div>
      <div className="col-start-1 row-start-3 min-w-0 @min-[42rem]/tools-table:col-start-3 @min-[42rem]/tools-table:row-start-1">
        <HintedText
          focusable
          label={formatAgentSourcesDetail(server.sources)}
          className={statusTextClassName}
        >
          <span aria-hidden className={cn("inline-flex shrink-0 items-center gap-1", quiet && "opacity-60")}>
            {agents.map((source) => (
              <AgentIcon key={source.driver} driver={source.driver} />
            ))}
          </span>
          <span className="truncate">{formatAgentSourcesCompact(server.sources)}</span>
        </HintedText>
      </div>
      <div className="col-start-2 row-span-3 row-start-1 flex items-center justify-end @min-[42rem]/tools-table:col-start-4 @min-[42rem]/tools-table:row-span-1">
        <RowState server={server} editDisabledReason={editDisabledReason} onImport={onImport} />
      </div>
    </div>
  );
}

type AgentFilter = "all" | AgentDriver;

const agentFilterAtom = Atom.family((_instance: string) => Atom.make<AgentFilter>("all"));

export function AgentMcpServersSection({
  found,
  servers,
  editDisabledReason,
  onImport,
}: {
  found: ReadonlyArray<AgentMcpServer>;
  servers: ReadonlyArray<McpServer>;
  editDisabledReason: string | undefined;
  onImport: (server: AgentMcpServer, name: string) => void;
}) {
  const [agentFilter, setAgentFilter] = useAtom(agentFilterAtom(useId()));
  const agents = agentsOf(found.flatMap((server) => server.sources));
  const shown = agents.some((source) => source.driver === agentFilter) ? agentFilter : "all";
  const rows = sortAgentMcpServers(
    found.filter((server) => shown === "all" || server.sources.some((source) => source.driver === shown)),
    servers,
  );
  const names = new Set(servers.map((server) => server.name));
  const filter =
    agents.length < 2 ? undefined : (
      <Select
        value={shown}
        onValueChange={(value) => {
          if (value !== null) setAgentFilter(value);
        }}
      >
        <SelectTrigger aria-label="Show servers from" className="min-w-40" size="sm">
          <SelectValue>
            {shown === "all" ? (
              "All agents"
            ) : (
              <AgentOption source={agents.find((source) => source.driver === shown)} />
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent align="end" alignItemWithTrigger={false} className="w-auto min-w-(--anchor-width)">
          <SelectGroup>
            <SelectItem value="all">All agents</SelectItem>
            {agents.map((source) => (
              <SelectItem key={source.driver} value={source.driver}>
                <AgentOption source={source} />
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    );
  return (
    <SettingsSection
      id={agentMcpServersSectionId}
      title="Found in your agents"
      description="Servers from your agents' own configs. Adding one copies it to Cogwork without changing their files."
      headerAction={filter}
    >
      {rows.length === 0 ? (
        <SettingsRow
          title="No MCP servers found"
          description="None of Claude, Codex or Cursor names one in its config."
        />
      ) : (
        <div className="@container/tools-table">
          <div className={agentGrid}>
            <div aria-hidden className={cn(tableHeadingRow, "first:rounded-t-xl", subgridRow)}>
              <span>Server</span>
              <span>Address or command</span>
              <span>From</span>
              <span />
            </div>
            {rows.map((server, index) => (
              <AgentMcpServerRow
                key={`${server.name}:${formatAgentSourcesDetail(server.sources)}`}
                server={server}
                state={agentMcpServerState(server, servers)}
                first={index === 0}
                editDisabledReason={editDisabledReason}
                onImport={(imported) => onImport(imported, suggestMcpServerName(imported.name, names))}
              />
            ))}
          </div>
        </div>
      )}
    </SettingsSection>
  );
}
