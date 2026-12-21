// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { useAtom } from "@effect/atom-react";
import { RiAddLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { SettingsPageContainer, SettingsSection } from "./settings-prototype-layout";
import { AgentMcpServersSection } from "./settings-prototype-page-tools-agents";
import { mcpServersSectionId } from "./settings-prototype-page-tools-data";
import {
  McpServerDialog,
  type McpDialogMode,
  type McpDialogSession,
  newMcpDialogSession,
} from "./settings-prototype-page-tools-dialog";
import {
  initialMcpEnabledValues,
  McpEnabledContext,
  setMcpEnabled,
} from "./settings-prototype-page-tools-enabled";
import { agentMcpServers, initialMcpServers, type McpServer } from "./settings-prototype-page-tools-model";
import { EditControl } from "./settings-prototype-page-tools-parts";
import { McpServerRows, RemoveMcpServerDialog } from "./settings-prototype-page-tools-servers";

const projectLevelReason =
  "MCP servers apply to all projects. Select All projects to add, edit or remove them.";

const serversAtom = Atom.family((_instance: string) => Atom.make(initialMcpServers));
const enabledValuesAtom = Atom.family((_instance: string) => Atom.make(initialMcpEnabledValues));
const dialogSessionAtom = Atom.family((_instance: string) => Atom.make<McpDialogSession | null>(null));
const removingAtom = Atom.family((_instance: string) => Atom.make<McpServer | null>(null));

export function ToolsSettingsPage() {
  const { state } = useSettingsPrototype();
  const instance = useId();
  const [servers, setServers] = useAtom(serversAtom(instance));
  const [enabledValues, setEnabledValues] = useAtom(enabledValuesAtom(instance));
  const [session, setSession] = useAtom(dialogSessionAtom(instance));
  const [removing, setRemoving] = useAtom(removingAtom(instance));
  const editDisabledReason = state.levelProjectId === null ? undefined : projectLevelReason;
  const open = (mode: McpDialogMode) => setSession(newMcpDialogSession(mode));
  const save = (saved: McpServer) => {
    setServers((current) => [...current.filter((server) => server.name !== saved.name), saved]);
    setSession(null);
  };
  const remove = (removed: McpServer) => {
    setServers((current) => current.filter((server) => server.name !== removed.name));
    setRemoving(null);
  };
  const recheck = (checked: McpServer) =>
    setServers((current) =>
      current.map((server) => (server.name === checked.name ? { ...server, signIn: "signed-out" } : server)),
    );
  return (
    <McpEnabledContext
      value={{
        values: enabledValues,
        change: (projectId, name, value) =>
          setEnabledValues((current) => setMcpEnabled(current, projectId, name, value)),
      }}
    >
      <SettingsPageContainer>
        <SettingsSection
          id={mcpServersSectionId}
          title="MCP servers"
          headerAction={
            <EditControl disabledReason={editDisabledReason}>
              <Button
                size="sm"
                variant="outline"
                disabled={editDisabledReason !== undefined}
                onClick={() => open({ kind: "add" })}
              >
                <RiAddLine aria-hidden />
                Add server
              </Button>
            </EditControl>
          }
        >
          <McpServerRows
            servers={servers}
            enabledValues={enabledValues}
            editDisabledReason={editDisabledReason}
            actions={{
              onEdit: (server) => open({ kind: "edit", server }),
              onRemove: setRemoving,
              onRecheck: recheck,
            }}
          />
        </SettingsSection>
        <AgentMcpServersSection
          found={agentMcpServers}
          servers={servers}
          editDisabledReason={editDisabledReason}
          onImport={(server, name) => open({ kind: "import", name, server })}
        />
      </SettingsPageContainer>
      <McpServerDialog
        session={session}
        names={new Set(servers.map((server) => server.name))}
        onClose={() => setSession(null)}
        onSave={save}
      />
      <RemoveMcpServerDialog server={removing} onCancel={() => setRemoving(null)} onConfirm={remove} />
    </McpEnabledContext>
  );
}
