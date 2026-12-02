import {
  type ConnectionItem,
  type ConnectionLoginResult,
  type ConnectionOverview,
  type ConnectionPerson,
  ConnectionReadiness,
  type ConnectionSystem,
} from "@cogwork/contracts";

const workspaceConnectionChoice = (item: ConnectionItem, bindings: readonly string[]) => {
  if (!item.connection) return [];
  if (ConnectionReadiness.guards.Ready(item.readiness)) return [item.connection];
  if (bindings.includes(item.connection.id)) return [item.connection];
  return [];
};

export const workspaceConnectionChoices = (
  overview: ConnectionOverview | null | undefined,
  bindings: readonly string[],
) => overview?.connections.flatMap((item) => workspaceConnectionChoice(item, bindings)) ?? [];

const connectionSystemLabels: Record<ConnectionSystem, string> = {
  github: "GitHub",
  linear: "Linear",
  granola: "Granola",
  slack: "Slack",
  notion: "Notion",
  "magic-patterns": "Magic Patterns",
};

export const connectionSystemLabel = (system: ConnectionSystem) => connectionSystemLabels[system];

// Tone travels with the label because the badge that renders it has to agree with the copy: every
// caller that shows one shows the other.
export const connectionStatus = (item: ConnectionItem) => {
  if (!item.connection) return { label: "Not connected", tone: "neutral" } as const;
  if (ConnectionReadiness.guards.Ready(item.readiness))
    return { label: "Connected", tone: "positive" } as const;
  return { label: "Needs re-connect", tone: "warning" } as const;
};

export const connectionAction = (item: ConnectionItem) => {
  if (!item.connection) return "establish";
  if (ConnectionReadiness.guards.Ready(item.readiness)) return "none";
  return "re-connect";
};

const loggedInConnectionId = (item: ConnectionItem, login: ConnectionLoginResult) =>
  login.overview.connections.find(({ system }) => system === item.system)?.connection?.id;

export const loginPersonOf = (item: ConnectionItem, login: ConnectionLoginResult | null) => {
  if (!login || !item.connection) return null;
  return loggedInConnectionId(item, login) === item.connection.id ? login.person : null;
};

export const connectionPersonLabel = ({ name, email }: ConnectionPerson) =>
  email ? `${name} <${email}>` : name;

export { pluginRequiringConnection as pluginRequiring } from "@cogwork/contracts";
