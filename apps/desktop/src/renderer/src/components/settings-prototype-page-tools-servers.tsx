// PROTOTYPE — throwaway (#1739).
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@cogwork/ui/components/alert-dialog";
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { cn } from "@cogwork/ui/lib/utils";
import { RiMoreLine } from "@remixicon/react";
import type { ComponentType } from "react";

import { SettingsRow } from "./settings-prototype-layout";
import {
  McpEnabledReset,
  McpEnabledSwitch,
  resolveMcpEnabled,
  type McpEnabledValues,
  useMcpEnabledLevel,
} from "./settings-prototype-page-tools-enabled";
import {
  groupMcpServers,
  mcpServerGroupLabels,
  mcpServerGroupOf,
  mcpServerNote,
  type McpServer,
  type McpServerGroup,
  type McpServerNote,
  type McpServerNoteKind,
  transportSummary,
} from "./settings-prototype-page-tools-model";
import {
  EditControl,
  HintedText,
  McpServerTitle,
  ServerAddressText,
  statusTextClassName,
  subgridRow,
  tableHeadingRow,
  toolsGridActions,
} from "./settings-prototype-page-tools-parts";

export interface McpServerRowActions {
  readonly onEdit: (server: McpServer) => void;
  readonly onRemove: (server: McpServer) => void;
  readonly onRecheck: (server: McpServer) => void;
}

function McpServerNoteBadge({ note }: { note: McpServerNote }) {
  return (
    <HintedText focusable label={note.detail} className={statusTextClassName}>
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", note.dotClassName)} />
      <span className="truncate">{note.label}</span>
    </HintedText>
  );
}

interface StateControlProps {
  readonly server: McpServer;
  readonly onRecheck: (server: McpServer) => void;
}

function SignInFromThread() {
  return (
    <span className="text-xs text-muted-foreground">
      Sign in from a thread when an agent uses this server.
    </span>
  );
}

function CheckAgain({ server, onRecheck }: StateControlProps) {
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={`Check ${server.name} again`}
      onClick={() => onRecheck(server)}
    >
      Check again
    </Button>
  );
}

const stateControlsByGroup: Readonly<Partial<Record<McpServerGroup, ComponentType<StateControlProps>>>> = {
  "needs-sign-in": SignInFromThread,
};

const stateControlsByNote: Readonly<Partial<Record<McpServerNoteKind, ComponentType<StateControlProps>>>> = {
  unreachable: CheckAgain,
};

function McpServerRow({
  server,
  enabled,
  divided,
  editDisabledReason,
  actions,
}: {
  server: McpServer;
  enabled: boolean;
  divided: boolean;
  editDisabledReason: string | undefined;
  actions: McpServerRowActions;
}) {
  const facts = { server, enabled };
  const note = mcpServerNote(facts);
  const StateControl =
    stateControlsByGroup[mcpServerGroupOf(facts)] ?? (note ? stateControlsByNote[note.kind] : null);
  return (
    <div
      className={cn(
        "group/settings-row grid min-h-10.5 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-4 py-2 transition-colors last:rounded-b-xl hover:bg-muted/25 @min-[42rem]/tools-table:py-1.5",
        subgridRow,
        divided && "border-t border-border/50",
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <McpServerTitle name={server.name} command={server.transport.type === "stdio"} dimmed={!enabled} />
        <McpEnabledReset name={server.name} />
        {note ? (
          <span className="inline-flex shrink-0 @min-[42rem]/tools-table:hidden">
            <McpServerNoteBadge note={note} />
          </span>
        ) : null}
      </div>
      <div
        className={cn(
          "col-start-1 row-start-2 min-w-0 @min-[42rem]/tools-table:col-start-2 @min-[42rem]/tools-table:row-start-1",
          note === null && "@min-[42rem]/tools-table:col-span-2",
        )}
      >
        <ServerAddressText summary={transportSummary(server.transport)} />
      </div>
      {note ? (
        <div className="hidden min-w-0 @min-[42rem]/tools-table:block">
          <McpServerNoteBadge note={note} />
        </div>
      ) : null}
      <div className="col-start-2 row-span-2 row-start-1 flex items-center justify-end gap-1.5 @min-[42rem]/tools-table:col-start-4 @min-[42rem]/tools-table:row-span-1">
        {StateControl ? <StateControl server={server} onRecheck={actions.onRecheck} /> : null}
        <McpEnabledSwitch name={server.name} />
        <DropdownMenu>
          <EditControl disabledReason={editDisabledReason}>
            <DropdownMenuTrigger
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled={editDisabledReason !== undefined}
                  aria-label={`More for ${server.name}`}
                />
              }
            >
              <RiMoreLine aria-hidden />
            </DropdownMenuTrigger>
          </EditControl>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => actions.onEdit(server)}>Edit</DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={() => actions.onRemove(server)}>
                Remove
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

export function McpServerRows({
  servers,
  enabledValues,
  editDisabledReason,
  actions,
}: {
  servers: ReadonlyArray<McpServer>;
  enabledValues: McpEnabledValues;
  editDisabledReason: string | undefined;
  actions: McpServerRowActions;
}) {
  const level = useMcpEnabledLevel();
  const notice =
    editDisabledReason === undefined ? null : (
      <p className="px-4 py-2 text-xs text-muted-foreground first:rounded-t-xl">{editDisabledReason}</p>
    );
  if (servers.length === 0)
    return (
      <>
        {notice}
        <SettingsRow
          title="No MCP servers"
          description="Add one here, or from the servers your agents use below."
        />
      </>
    );
  const facts = servers.map((server) => ({
    server,
    enabled: resolveMcpEnabled(enabledValues, server.name, level).value,
  }));
  const { groups, showGroupHeaders } = groupMcpServers(facts);
  return (
    <>
      {notice}
      <div className="@container/tools-table">
        <div className={toolsGridActions}>
          <div aria-hidden className={cn(tableHeadingRow, notice === null && "rounded-t-xl", subgridRow)}>
            <span>Server</span>
            <span>Address or command</span>
            <span />
            <span />
          </div>
          {groups.flatMap((entry, groupIndex) => [
            ...(showGroupHeaders
              ? [
                  <h3
                    key={`group:${entry.group}`}
                    className={cn(
                      "px-4 pt-2.5 pb-1 text-xs font-medium text-muted-foreground @min-[42rem]/tools-table:col-span-full",
                      groupIndex > 0 && "border-t border-border/50",
                    )}
                  >
                    {mcpServerGroupLabels[entry.group]}
                  </h3>,
                ]
              : []),
            ...entry.servers.map((row, rowIndex) => (
              <McpServerRow
                key={`server:${row.server.name}`}
                server={row.server}
                enabled={row.enabled}
                divided={rowIndex > 0 || (!showGroupHeaders && groupIndex > 0)}
                editDisabledReason={editDisabledReason}
                actions={actions}
              />
            )),
          ])}
        </div>
      </div>
    </>
  );
}

export function RemoveMcpServerDialog({
  server,
  onCancel,
  onConfirm,
}: {
  server: McpServer | null;
  onCancel: () => void;
  onConfirm: (server: McpServer) => void;
}) {
  return (
    <AlertDialog
      open={server !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {server?.name}?</AlertDialogTitle>
          <AlertDialogDescription>Agents stop getting it from Cogwork.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => {
              if (server) onConfirm(server);
            }}
          >
            Remove
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
