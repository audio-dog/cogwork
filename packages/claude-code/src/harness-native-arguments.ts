import type { ExternalHarnessRuntime } from "@cogwork/engine";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const mcpServerEntry = (server: ExternalHarnessRuntime.ExternalHarnessMcpServer) => {
  const entry = { type: "http", url: server.endpoint };
  return [
    server.name,
    server.bearer === null
      ? entry
      : { ...entry, headers: { Authorization: `Bearer \${${server.bearerEnvironmentName}}` } },
  ] as const;
};

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

// The adapter splits `claudeExecutable` on spaces, so an inline JSON argument must hold none.
const inlineJson = (value: Schema.Json) => Option.getOrThrow(encodeJson(value)).replaceAll(" ", "\\u0020");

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
  const network = {
    allowedDomains: [...request.access.allowedDomains, ...gateHosts(request.mcp)],
    allowLocalBinding: request.policy === "full",
  };
  return request.access.allowedDomains.length === 0
    ? network
    : { ...network, allowMachLookup: goTlsMachServices };
};

const nativeSettings = (request: ExternalHarnessRuntime.ExternalHarnessResolvedRequest) =>
  inlineJson({
    // `attribution: false` needs Claude Code 2.1.281; an earlier version rejects it and drops every
    // setting in this argument, the sandbox included.
    attribution: { commit: "", pr: "", sessionUrl: false },
    permissions: {
      allow: request.mcp.map(({ name }) => `mcp__${name}`),
      deny: (request.access.policy.commands?.deny ?? []).map((rule) => `Bash(${rule})`),
    },
    sandbox: {
      enabled: true,
      failIfUnavailable: true,
      allowUnsandboxedCommands: false,
      autoAllowBashIfSandboxed: request.policy === "full",
      network: sandboxNetwork(request),
      credentials: {
        envVars: [
          { name: "ANTHROPIC_API_KEY", mode: "deny" },
          { name: "ANTHROPIC_AUTH_TOKEN", mode: "deny" },
        ],
      },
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
    "--strict-mcp-config",
    ...(mcpConfig ? ["--mcp-config", mcpConfig] : []),
  ].join(" ");
};
