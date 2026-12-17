// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const mcpServersSectionId = "mcp-servers";
export const agentMcpServersSectionId = "agent-mcp-servers";

export const toolsSections: ReadonlyArray<SettingsSectionLayout> = [
  {
    id: mcpServersSectionId,
    title: "MCP servers",
    customTargets: [
      {
        id: mcpServersSectionId,
        title: "MCP servers",
        searchTerms: "tools mcp server add edit remove turn on off oauth connector token project",
      },
    ],
  },
  {
    id: agentMcpServersSectionId,
    title: "Found in your agents",
    customTargets: [
      {
        id: agentMcpServersSectionId,
        title: "Found in your agents",
        searchTerms: "import mcp servers claude codex cursor config",
      },
    ],
  },
];

export const toolsDefinitions: ReadonlyArray<SettingDefinition> = [];
