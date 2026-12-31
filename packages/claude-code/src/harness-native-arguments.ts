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

const gateHosts = (servers: ReadonlyArray<ExternalHarnessRuntime.ExternalHarnessMcpServer>) => [
  ...new Set(servers.map(({ endpoint }) => new URL(endpoint).hostname)),
];

// Claude Code's Seatbelt profile refuses `mach-register`, and no setting permits it, so Electron cannot
// start in this sandbox.
const readOnlySandbox = (request: ExternalHarnessRuntime.ExternalHarnessResolvedRequest) => ({
  enabled: true,
  failIfUnavailable: true,
  allowUnsandboxedCommands: false,
  autoAllowBashIfSandboxed: false,
  network: {
    allowedDomains: [...request.access.allowedDomains, ...gateHosts(request.mcp)],
    allowLocalBinding: false,
  },
  credentials: {
    envVars: [
      { name: "ANTHROPIC_API_KEY", mode: "deny" },
      { name: "ANTHROPIC_AUTH_TOKEN", mode: "deny" },
    ],
  },
});

const nativeSettings = (request: ExternalHarnessRuntime.ExternalHarnessResolvedRequest) => {
  const settings = {
    // `attribution: false` needs Claude Code 2.1.281; an earlier version rejects it and drops every
    // setting in this argument, the deny rules included.
    attribution: { commit: "", pr: "", sessionUrl: false },
    permissions: {
      allow: request.mcp.map(({ name }) => `mcp__${name}`),
      deny: (request.access.policy.commands?.deny ?? []).map((rule) => `Bash(${rule})`),
    },
  };
  return inlineJson(
    request.policy === "read-only" ? { ...settings, sandbox: readOnlySandbox(request) } : settings,
  );
};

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
