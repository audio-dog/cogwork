import type { ExternalHarnessRuntime } from "@cogwork/engine";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const mcpServerEntry = (server: ExternalHarnessRuntime.ExternalHarnessMcpServer) => {
  return [
    server.name,
    {
      type: "http",
      url: server.endpoint,
      ...(server.bearer === null
        ? {}
        : { headers: { Authorization: `Bearer \${${server.bearerEnvironmentName}}` } }),
    },
  ] as const;
};

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

// The adapter splits `claudeExecutable` on spaces, so an inline JSON argument must hold none.
const inlineJson = (value: unknown) => Option.getOrThrow(encodeJson(value)).replaceAll(" ", "\\u0020");

const inlineMcpConfig = (servers: ReadonlyArray<ExternalHarnessRuntime.ExternalHarnessMcpServer>) => {
  if (servers.length === 0) return "";
  return inlineJson({ mcpServers: Object.fromEntries(servers.map(mcpServerEntry)) });
};

// Go CLIs such as `gh` verify TLS through macOS trustd. Claude Code's Seatbelt profile blocks that
// lookup by default, and `gh` then fails with `x509: OSStatus -26276`.
const goTlsMachServices = ["com.apple.trustd.agent"];

const gateHosts = (servers: ReadonlyArray<ExternalHarnessRuntime.ExternalHarnessMcpServer>) => [
  ...new Set(servers.map(({ endpoint }) => new URL(endpoint).hostname)),
];

const sandboxNetwork = (request: ExternalHarnessRuntime.ExternalHarnessResolvedRequest) => {
  const allowedDomains = [...request.access.allowedDomains, ...gateHosts(request.mcp)];
  return request.access.allowedDomains.length === 0
    ? { allowedDomains }
    : { allowedDomains, allowMachLookup: goTlsMachServices };
};

// The person's claude.ai connectors. Claude Code loads them only under host authentication, so a BYOK
// Run has none of these tools. Each rule names one read tool: a server-wide rule such as
// `mcp__claude_ai_Notion` would also allow the connector's write tools in a `read-only` Run.
const claudeAiConnectorReadTools = [
  "mcp__claude_ai_Notion__notion-fetch",
  "mcp__claude_ai_Notion__notion-search",
  "mcp__claude_ai_Magic_Patterns__legacy_get_editor_id_from_url",
  "mcp__claude_ai_Magic_Patterns__legacy_get_artifact",
  "mcp__claude_ai_Magic_Patterns__legacy_read_artifact_files",
  "mcp__claude_ai_Magic_Patterns__read_magic_patterns_design",
  "mcp__claude_ai_Magic_Patterns__read_magic_patterns_design_files",
];

const nativeSettings = (request: ExternalHarnessRuntime.ExternalHarnessResolvedRequest) =>
  inlineJson({
    // `attribution: false` needs Claude Code 2.1.281; an earlier version rejects it and drops every
    // setting in this argument, the sandbox included.
    attribution: { commit: "", pr: "", sessionUrl: false },
    permissions: {
      allow: [...claudeAiConnectorReadTools, ...request.mcp.map(({ name }) => `mcp__${name}`)],
      deny: (request.access.policy.commands?.deny ?? []).map((rule) => `Bash(${rule})`),
    },
    sandbox: {
      enabled: true,
      failIfUnavailable: true,
      allowUnsandboxedCommands: false,
      autoAllowBashIfSandboxed: request.policy === "full",
      network: sandboxNetwork(request),
    },
  });

export const claudeExecutableFor = (
  executable: string,
  request: ExternalHarnessRuntime.ExternalHarnessResolvedRequest,
  effort: string | undefined,
) => {
  const mcpConfig = inlineMcpConfig(request.mcp);
  return [
    executable,
    ...(effort ? ["--effort", effort] : []),
    "--settings",
    nativeSettings(request),
    ...(mcpConfig ? ["--mcp-config", mcpConfig] : []),
  ].join(" ");
};
