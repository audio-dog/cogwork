// PROTOTYPE — throwaway (#1739).
export interface McpVariable {
  readonly name: string;
  readonly value: string;
  readonly sensitive: boolean;
  readonly saved?: true;
}

export interface McpOAuthClient {
  readonly clientId: string;
  readonly issuer: string;
  readonly tokenEndpoint: string;
  readonly secretSaved: boolean;
}

export type McpTransport =
  | {
      readonly type: "stdio";
      readonly command: string;
      readonly args: ReadonlyArray<string>;
      readonly env: ReadonlyArray<McpVariable>;
    }
  | {
      readonly type: "http";
      readonly url: string;
      readonly headers: ReadonlyArray<McpVariable>;
      readonly oauth?: McpOAuthClient;
    };

export type McpSignIn = "signed-out" | "no-sign-in" | "unreachable";

export interface McpServer {
  readonly name: string;
  readonly transport: McpTransport;
  readonly signIn: McpSignIn;
}

export const transportSummary = (transport: McpTransport) =>
  transport.type === "stdio" ? [transport.command, ...transport.args].join(" ") : transport.url;

export const variablesOf = (transport: McpTransport) =>
  transport.type === "stdio" ? transport.env : transport.headers;

export const initialMcpServers: ReadonlyArray<McpServer> = [
  {
    name: "linear",
    signIn: "signed-out",
    transport: { type: "http", url: "https://mcp.linear.app/mcp", headers: [] },
  },
  {
    name: "github",
    signIn: "no-sign-in",
    transport: {
      type: "http",
      url: "https://api.githubcopilot.com/mcp/",
      headers: [{ name: "Authorization", value: "", sensitive: true, saved: true }],
    },
  },
  {
    name: "context7",
    signIn: "no-sign-in",
    transport: { type: "http", url: "https://mcp.context7.com/mcp", headers: [] },
  },
  {
    name: "playwright",
    signIn: "no-sign-in",
    transport: { type: "stdio", command: "npx", args: ["@playwright/mcp@latest"], env: [] },
  },
  {
    name: "sentry",
    signIn: "unreachable",
    transport: { type: "http", url: "https://mcp.sentry.dev/mcp", headers: [] },
  },
  {
    name: "postgres",
    signIn: "no-sign-in",
    transport: {
      type: "stdio",
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-postgres"],
      env: [{ name: "DATABASE_URL", value: "${DATABASE_URL}", sensitive: false }],
    },
  },
];

export type McpServerGroup = "needs-sign-in" | "other";

export const mcpServerGroupLabels: Readonly<Record<McpServerGroup, string>> = {
  "needs-sign-in": "Needs sign-in",
  other: "Other servers",
};

const groupOrder: ReadonlyArray<McpServerGroup> = ["needs-sign-in", "other"];

export type McpServerNoteKind = "turned-off" | "local" | "unreachable" | "headers" | "no-sign-in";

export interface McpServerNote {
  readonly kind: McpServerNoteKind;
  readonly label: string;
  readonly detail: string;
  readonly dotClassName: string;
}

interface ServerFacts {
  readonly server: McpServer;
  readonly enabled: boolean;
}

const noteRules: ReadonlyArray<{
  readonly applies: (facts: ServerFacts) => boolean;
  readonly note: McpServerNote | null;
}> = [
  {
    applies: (facts) => !facts.enabled,
    note: {
      kind: "turned-off",
      label: "Turned off",
      detail: "Turned off in settings.",
      dotClassName: "bg-muted-foreground/30",
    },
  },
  {
    applies: (facts) => facts.server.transport.type === "stdio",
    note: {
      kind: "local",
      label: "Local",
      detail: "Runs on this machine; agents start it themselves.",
      dotClassName: "bg-muted-foreground/45",
    },
  },
  {
    applies: (facts) => facts.server.signIn === "unreachable",
    note: {
      kind: "unreachable",
      label: "Unreachable",
      detail: "Couldn't reach it to check for a sign-in.",
      dotClassName: "bg-destructive",
    },
  },
  { applies: (facts) => facts.server.signIn === "signed-out", note: null },
  {
    applies: (facts) => variablesOf(facts.server.transport).length > 0,
    note: {
      kind: "headers",
      label: "Uses headers",
      detail: "Uses the headers set here. Every agent gets it.",
      dotClassName: "bg-muted-foreground/45",
    },
  },
  {
    applies: () => true,
    note: {
      kind: "no-sign-in",
      label: "No sign-in",
      detail: "Needs no sign-in. Every agent gets it.",
      dotClassName: "bg-muted-foreground/45",
    },
  },
];

export const mcpServerNote = (facts: ServerFacts) =>
  noteRules.find((rule) => rule.applies(facts))?.note ?? null;

export const mcpServerGroupOf = (facts: ServerFacts): McpServerGroup =>
  facts.enabled && facts.server.transport.type === "http" && facts.server.signIn === "signed-out"
    ? "needs-sign-in"
    : "other";

const sortRanks: Readonly<Partial<Record<McpServerNoteKind, number>>> = { unreachable: 0, "turned-off": 3 };

const sortRank = (facts: ServerFacts) => sortRanks[mcpServerNote(facts)?.kind ?? "local"] ?? 1;

export function groupMcpServers(servers: ReadonlyArray<ServerFacts>) {
  const groups = groupOrder
    .values()
    .map((group) => ({
      group,
      servers: servers
        .filter((facts) => mcpServerGroupOf(facts) === group)
        .toSorted(
          (left, right) =>
            sortRank(left) - sortRank(right) || left.server.name.localeCompare(right.server.name),
        ),
    }))
    .filter((entry) => entry.servers.length > 0)
    .toArray();
  const showGroupHeaders = groups.length > 1 || groups[0]?.group === "needs-sign-in";
  return { groups, showGroupHeaders };
}

export type AgentDriver = "claude" | "codex" | "cursor";

export interface AgentMcpServerSource {
  readonly driver: AgentDriver;
  readonly agent: string;
  readonly file: string;
  readonly project?: string;
}

export interface AgentMcpServer {
  readonly name: string;
  readonly transport?: McpTransport;
  readonly sources: ReadonlyArray<AgentMcpServerSource>;
  readonly dropped: ReadonlyArray<string>;
}

const claude: AgentMcpServerSource = { driver: "claude", agent: "Claude", file: "~/.claude.json" };
const codex: AgentMcpServerSource = { driver: "codex", agent: "Codex", file: "~/.codex/config.toml" };
const cursor: AgentMcpServerSource = { driver: "cursor", agent: "Cursor", file: "~/.cursor/mcp.json" };

export const agentMcpServers: ReadonlyArray<AgentMcpServer> = [
  {
    name: "linear",
    sources: [claude, codex],
    dropped: [],
    transport: { type: "http", url: "https://mcp.linear.app/mcp", headers: [] },
  },
  {
    name: "Figma Dev Mode",
    sources: [{ ...claude, project: "~/sites/cogwork" }],
    dropped: [],
    transport: { type: "http", url: "http://127.0.0.1:3845/mcp", headers: [] },
  },
  {
    name: "filesystem",
    sources: [codex],
    dropped: ["startup_timeout_sec", "cwd"],
    transport: {
      type: "stdio",
      command: "npx",
      args: ["-y", "@modelcontextprotocol/server-filesystem", "~/sites"],
      env: [],
    },
  },
  {
    name: "stripe",
    sources: [cursor, claude],
    dropped: [],
    transport: {
      type: "http",
      url: "https://mcp.stripe.com",
      headers: [{ name: "Authorization", value: "", sensitive: true }],
    },
  },
  {
    name: "playwright",
    sources: [cursor],
    dropped: [],
    transport: { type: "stdio", command: "npx", args: ["@playwright/mcp@latest"], env: [] },
  },
  { name: "legacy-search", sources: [cursor], dropped: [] },
];

const nameMaxChars = 48;
export const reservedMcpServerNames: ReadonlySet<string> = new Set(["cogwork", "cogwork-direct"]);

const nameBase = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^[^a-z]+/, "")
    .replace(/-+$/, "")
    .slice(0, nameMaxChars) || "server";

const numberedName = (base: string, suffix: number) =>
  `${base.slice(0, nameMaxChars - String(suffix).length - 1)}-${suffix}`;

export function suggestMcpServerName(name: string, taken: ReadonlySet<string>) {
  const base = nameBase(name);
  const candidates = [
    base,
    ...Array.from({ length: taken.size + 1 }, (_, index) => numberedName(base, index + 2)),
  ];
  return (
    candidates.find((candidate) => !taken.has(candidate) && !reservedMcpServerNames.has(candidate)) ?? base
  );
}

const isSuggestedName = (agentName: string, candidate: string) => {
  const base = nameBase(agentName);
  const isNumbered = candidate.startsWith(base) && /^-\d+$/.test(candidate.slice(base.length));
  return candidate === base || isNumbered;
};

function sameAddress(found: McpTransport, saved: McpTransport) {
  if (found.type === "http" || saved.type === "http")
    return found.type === "http" && saved.type === "http" && found.url === saved.url;
  return (
    found.command === saved.command &&
    found.args.length === saved.args.length &&
    found.args.every((arg, index) => arg === saved.args[index])
  );
}

function sameVariables(found: McpTransport, saved: McpTransport) {
  const ours = variablesOf(saved);
  const theirs = variablesOf(found);
  return (
    ours.length === theirs.length &&
    theirs.every((variable) =>
      ours.some((own) => own.name === variable.name && (variable.sensitive || own.value === variable.value)),
    )
  );
}

export function isAgentMcpServerAdded(server: AgentMcpServer, servers: ReadonlyArray<McpServer>) {
  const transport = server.transport;
  if (transport === undefined) return false;
  return servers.some(
    (own) =>
      isSuggestedName(server.name, own.name) &&
      sameAddress(transport, own.transport) &&
      sameVariables(transport, own.transport),
  );
}

export type AgentMcpServerState = "can-add" | "added" | "unsupported";

export function agentMcpServerState(
  server: AgentMcpServer,
  servers: ReadonlyArray<McpServer>,
): AgentMcpServerState {
  if (server.transport === undefined) return "unsupported";
  return isAgentMcpServerAdded(server, servers) ? "added" : "can-add";
}

const stateRanks: Readonly<Record<AgentMcpServerState, number>> = { "can-add": 0, added: 1, unsupported: 2 };

export const sortAgentMcpServers = (
  found: ReadonlyArray<AgentMcpServer>,
  servers: ReadonlyArray<McpServer>,
) =>
  found.toSorted(
    (left, right) =>
      stateRanks[agentMcpServerState(left, servers)] - stateRanks[agentMcpServerState(right, servers)] ||
      left.name.localeCompare(right.name),
  );

const folderName = (path: string) => path.split("/").at(-1) ?? path;

const compactSource = (source: AgentMcpServerSource) =>
  source.project === undefined ? source.agent : `${source.agent} · ${folderName(source.project)}`;

const detailSource = (source: AgentMcpServerSource) =>
  source.project === undefined
    ? `${source.agent} (${source.file})`
    : `${source.agent} · ${source.project} (${source.file})`;

export const formatAgentSourcesCompact = (sources: ReadonlyArray<AgentMcpServerSource>) =>
  [...new Set(sources.map(compactSource))].join(", ");

export const formatAgentSourcesDetail = (sources: ReadonlyArray<AgentMcpServerSource>) =>
  [...new Set(sources.map(detailSource))].join("\n");

export const agentsOf = (sources: ReadonlyArray<AgentMcpServerSource>) => [
  ...new Map(sources.map((source) => [source.driver, source])).values(),
];
