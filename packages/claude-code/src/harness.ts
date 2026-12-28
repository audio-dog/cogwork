import { HarnessCatalogChoice, type HarnessManagedCatalog, type HarnessName } from "@cogwork/contracts";
import {
  CredentialStore,
  ExternalHarnessRuntime,
  ExternalHarnessSandbox,
  Harness,
  HarnessBridge,
  Provider,
  type SubagentRunner,
} from "@cogwork/engine";
import {
  type ClaudeCatalogModel,
  ClaudeNativeSelectionResult,
  claudeModelCatalog,
  claudeNativeSelection,
  rampRouterModelCatalog,
} from "@cogwork/harness-claude";
import {
  type ClaudeCodeModel,
  type ClaudeCodeTextAdapter,
  type ClaudeCodeTextConfig,
  type ClaudeCodeTextProviderOptions,
  claudeCodeText,
} from "@tanstack/ai-claude-code";
import { claudeCodeByok } from "@tanstack/ai-claude-code/byok";
import { createSecrets, type SandboxHandle } from "@tanstack/ai-sandbox";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import { claudeExecutableFor } from "./harness-native-arguments";

const claudeModelLevels = {
  light: "haiku",
  deep: "opus",
} satisfies SubagentRunner.ModelLevels<ClaudeCatalogModel>;

export interface ClaudeCodeRunnerOptions {
  readonly name: HarnessName;
  readonly authentication:
    | { readonly mode: "host" }
    | { readonly mode: "byok" }
    | { readonly mode: "ramp-router" };
  readonly claudeExecutable?: string;
}

interface ClaudeCommandResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

const supportedClaudeMajor = 2;
const minimumClaudeVersion: ReadonlyArray<number> = [2, 1, 83];
const versionRequirement = `>=${minimumClaudeVersion.join(".")} <${supportedClaudeMajor + 1}.0.0`;
const commandDeadline = "5 seconds";
const inheritedEnvironment = [
  ...ExternalHarnessRuntime.defaultInheritedEnvironment,
  ...ExternalHarnessRuntime.windowsInheritedEnvironment,
  ...ExternalHarnessRuntime.nodeNetworkInheritedEnvironment,
  "CLAUDE_CONFIG_DIR",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
];
type ClaudeAuthenticationMode = ClaudeCodeRunnerOptions["authentication"]["mode"];
const claudeAuthenticationModes = [
  "host",
  "byok",
] as const satisfies ReadonlyArray<Harness.HarnessAuthenticationMode>;
const requiredEnvironmentName = (names: ReadonlyArray<string> | undefined) => {
  const name = names?.[0];
  if (name) return name;
  throw new Error("Claude Code BYOK declares no API-key environment name");
};
const anthropicApiKeyEnvironment = requiredEnvironmentName(claudeCodeByok.env);
const anthropicProviderAccount = {
  provider: "anthropic",
  envVars: [anthropicApiKeyEnvironment],
} as const;
const rampRouterProviderAccount = {
  provider: "ramp-router",
  envVars: ["RAMP_ROUTER_API_KEY"],
} as const;
const rampRouterEnvironment = {
  // Claude Code appends `/v1` itself.
  ANTHROPIC_BASE_URL: "https://api.router.com",
  ANTHROPIC_CUSTOM_HEADERS: "X-Gateway-Client: claude-code",
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
};
const nativeAuthenticationMode = "host" as const;
const missingExecutableExitCodes = new Set([126, 127]);
const missingLoginPattern = /not (?:logged|signed) in|claude (?:auth )?login/i;
const rejectedApiKeyPattern =
  /\bauthentication_error\b|\binvalid x-api-key\b|(?:claude|anthropic).{0,80}(?:api[- ]?key|x-api-key|invalid (?:credential|key))|(?:api[- ]?key|x-api-key|invalid (?:credential|key)).{0,80}(?:claude|anthropic)/i;
const rejectedRampRouterKeyPattern = /\bFailed to authenticate\. API Error: 401\b/i;
interface ProviderKeyBinding {
  readonly account: CredentialStore.ProviderAccount;
  readonly environmentName: string;
}
interface ClaudeAuthenticationProfile {
  readonly binding: { readonly mode: Harness.HarnessAuthenticationMode; readonly reference: string };
  readonly providerKey: ProviderKeyBinding | null;
  readonly modelCatalog: HarnessManagedCatalog;
  readonly environment: Readonly<Record<string, string>>;
  readonly signIn: string;
  readonly availableDiagnostic: string;
  readonly installNextStep: string;
  readonly credentialGuidance: string;
  readonly failurePattern: RegExp;
}
const authenticationProfiles = {
  host: {
    binding: { mode: "host", reference: "Claude Code host login on this Runtime Host" },
    providerKey: null,
    modelCatalog: claudeModelCatalog,
    environment: {},
    signIn: "claude auth login",
    availableDiagnostic: "Claude Code host login is available",
    installNextStep: "Install Claude Code, then run `claude auth login`.",
    credentialGuidance: "Claude Code host login is unavailable. Run `claude auth login`, then retry.",
    failurePattern: missingLoginPattern,
  },
  byok: {
    binding: { mode: "byok", reference: "Anthropic provider key in the Credential store" },
    providerKey: { account: anthropicProviderAccount, environmentName: anthropicApiKeyEnvironment },
    modelCatalog: claudeModelCatalog,
    environment: {},
    signIn: "cogwork login key --provider anthropic",
    availableDiagnostic: "Anthropic provider key is available",
    installNextStep: "Install Claude Code.",
    credentialGuidance:
      "Claude Code API-key authentication is unavailable. Store an Anthropic key with `cogwork login key --provider anthropic`, then retry.",
    failurePattern: rejectedApiKeyPattern,
  },
  "ramp-router": {
    binding: { mode: "byok", reference: "Ramp Router key in the Credential store" },
    providerKey: { account: rampRouterProviderAccount, environmentName: "ANTHROPIC_AUTH_TOKEN" },
    modelCatalog: rampRouterModelCatalog,
    environment: rampRouterEnvironment,
    signIn: "cogwork login key --provider ramp-router",
    availableDiagnostic: "Ramp Router key is available",
    installNextStep: "Install Claude Code.",
    credentialGuidance:
      "Claude Code through Ramp Router is unavailable. Store a Ramp Router key with `cogwork login key --provider ramp-router`, then retry.",
    failurePattern: rejectedRampRouterKeyPattern,
  },
} as const satisfies Record<ClaudeAuthenticationMode, ClaudeAuthenticationProfile>;

const harnessError = (reason: Harness.HarnessError["reason"], retryable: boolean, message: string) =>
  new Harness.HarnessError({ reason, retryable, message });
const isHarnessError = Schema.is(Harness.HarnessError);

const missingHarnessError = (message = "Claude Code is not installed or executable") =>
  harnessError("missing-harness", false, message);

const commandCauseError = (cause: unknown) => {
  if (HarnessBridge.hasMissingExecutableCause(cause)) return missingHarnessError();
  return harnessError("launch", true, HarnessBridge.messageFromUnknown(cause));
};

const commandTimeoutError = (subject: string) =>
  harnessError("launch", true, `Claude Code did not answer ${subject} within ${commandDeadline}`);

const withProbeSandbox = <Value, Requirements>(
  use: (sandbox: SandboxHandle) => Effect.Effect<Value, Harness.HarnessError, Requirements>,
) => ExternalHarnessSandbox.withLocalProcessSandbox(".", inheritedEnvironment, commandCauseError, use);

const claudeCommand = Effect.fn("ClaudeCode.command")(
  (sandbox: SandboxHandle, executable: string, argument: string) =>
    Effect.tryPromise({
      try: (signal) => sandbox.process.exec(`${executable} ${argument}`, { signal }),
      catch: commandCauseError,
    }).pipe(
      Effect.timeoutOrElse({
        duration: commandDeadline,
        orElse: () => Effect.fail(commandTimeoutError(argument)),
      }),
    ),
);

const commandOutput = (result: ClaudeCommandResult) => result.stdout.trim() || result.stderr.trim();

const successfulCommand = (
  sandbox: SandboxHandle,
  executable: string,
  argument: string,
  failure: (result: ClaudeCommandResult) => Harness.HarnessError,
) =>
  claudeCommand(sandbox, executable, argument).pipe(
    Effect.filterOrFail((result) => result.exitCode === 0, failure),
  );

const successfulCommandOutput = (
  sandbox: SandboxHandle,
  executable: string,
  argument: string,
  failure: (result: ClaudeCommandResult) => Harness.HarnessError,
) => successfulCommand(sandbox, executable, argument, failure).pipe(Effect.map(commandOutput));

const installationExitError = (result: ClaudeCommandResult) => {
  if (missingExecutableExitCodes.has(result.exitCode)) return missingHarnessError();
  return harnessError("launch", false, commandOutput(result));
};

const authenticationExitError = (result: ClaudeCommandResult) =>
  harnessError("credential", false, commandOutput(result) || "Claude Code host login is unavailable");

const versionParts = (version: string) => {
  const match = version.match(/\b(\d+)\.(\d+)\.(\d+)\b/);
  if (!match) return Option.none();
  return Option.some([Number(match[1]), Number(match[2]), Number(match[3])] as const);
};

const versionCompatible = (version: string) =>
  Option.exists(
    versionParts(version),
    (parts) => parts[0] === supportedClaudeMajor && HarnessBridge.versionAtLeast(parts, minimumClaudeVersion),
  );

const setupGuidance = (mode: ClaudeAuthenticationMode, error: Harness.HarnessError) => {
  const profile = authenticationProfiles[mode];
  if (error.reason === "missing-harness") {
    return harnessError(
      error.reason,
      error.retryable,
      `Claude Code could not start. ${profile.installNextStep} (${error.message})`,
    );
  }
  if (error.reason !== "credential") return error;
  return harnessError("credential", false, `${profile.credentialGuidance} (${error.message})`);
};

const readinessFromFailure = (mode: ClaudeAuthenticationMode, error: Harness.HarnessError) => {
  const installationStatus = error.reason === "missing-harness" ? "missing" : "unknown";
  const authenticationStatus = error.reason === "credential" ? "unavailable" : "unknown";
  return {
    operational: { status: "unavailable", retryable: error.retryable, diagnostic: error.message },
    installation: { status: installationStatus, version: null },
    compatibility: { status: "unknown", requirement: versionRequirement },
    authentication: {
      mode: authenticationProfiles[mode].binding.mode,
      status: authenticationStatus,
      diagnostic: error.message,
    },
    diagnostics: [error.message],
  } satisfies Harness.HarnessReadiness;
};

const readinessFromVersion = (
  mode: ClaudeAuthenticationMode,
  version: string,
  authenticationError: Harness.HarnessError | null,
) => {
  const compatible = versionCompatible(version);
  const authenticated = authenticationError === null;
  const catalogMatchesInstalled = version === claudeModelCatalog.generatedAgainst;
  const incompatibilityDiagnostic = `Claude Code ${version || "unknown"} is unsupported. Update Claude Code to ${versionRequirement}.`;
  const catalogDriftDiagnostic = `Claude catalog was generated against ${claudeModelCatalog.generatedAgainst}, but this Runtime Host has ${version || "an unknown version"}.`;
  const diagnostics = [
    ...(compatible ? [] : [incompatibilityDiagnostic]),
    ...(catalogMatchesInstalled ? [] : [catalogDriftDiagnostic]),
    ...(authenticated ? [] : [authenticationError.message]),
  ];
  return {
    operational: {
      status: compatible && authenticated ? "ready" : "unavailable",
      retryable: authenticationError?.retryable ?? false,
      diagnostic: compatible
        ? (authenticationError?.message ?? "Claude Code is ready")
        : incompatibilityDiagnostic,
    },
    installation: { status: "installed", version: version || null },
    compatibility: {
      status: compatible ? "compatible" : "incompatible",
      requirement: versionRequirement,
    },
    authentication: {
      mode: authenticationProfiles[mode].binding.mode,
      status: authenticated ? "available" : "unavailable",
      diagnostic: authenticationError?.message ?? authenticationProfiles[mode].availableDiagnostic,
    },
    diagnostics,
  } satisfies Harness.HarnessReadiness;
};

const readVersion = (sandbox: SandboxHandle, executable: string) =>
  successfulCommandOutput(sandbox, executable, "--version", installationExitError);

const probeHostAuthentication = (sandbox: SandboxHandle, executable: string) =>
  successfulCommand(sandbox, executable, "auth status --json", authenticationExitError).pipe(
    Effect.match({ onSuccess: () => null, onFailure: (error) => setupGuidance("host", error) }),
  );

const providerKeyCredential = Effect.fn("ClaudeCode.providerKeyCredential")(function* (
  mode: ClaudeAuthenticationMode,
  binding: ProviderKeyBinding,
) {
  const credentials = yield* CredentialStore.CredentialStore;
  return yield* credentials
    .providerKey(binding.account)
    .pipe(Effect.mapError((error) => setupGuidance(mode, harnessError("credential", false, error.message))));
});

const probeAuthentication = (mode: ClaudeAuthenticationMode, sandbox: SandboxHandle, executable: string) => {
  const binding = authenticationProfiles[mode].providerKey;
  if (binding === null) return probeHostAuthentication(sandbox, executable);
  return providerKeyCredential(mode, binding).pipe(
    Effect.match({ onSuccess: () => null, onFailure: (error) => error }),
  );
};

const probeReadiness = Effect.fn("ClaudeCode.readiness")(
  (executable: string, mode: ClaudeAuthenticationMode) =>
    withProbeSandbox((sandbox) =>
      Effect.gen(function* () {
        const version = yield* readVersion(sandbox, executable);
        const authenticationError = yield* probeAuthentication(mode, sandbox, executable);
        return { version, authenticationError };
      }),
    ).pipe(Effect.mapError((error) => setupGuidance(mode, error))),
);

const claudeReadiness = Effect.fn("ClaudeCode.readinessResult")(
  (executable: string, mode: ClaudeAuthenticationMode) =>
    probeReadiness(executable, mode).pipe(
      Effect.match({
        onFailure: (error) => readinessFromFailure(mode, error),
        onSuccess: ({ version, authenticationError }) =>
          readinessFromVersion(mode, version, authenticationError),
      }),
    ),
);

const managedCatalogOptions = ({ models, generatedAgainst, rawModelIds }: HarnessManagedCatalog) => ({
  models: models.map((model) => HarnessCatalogChoice.make(model)),
  generatedAgainst,
  rawModelIds,
});

const turnDiagnostics = (mode: ClaudeAuthenticationMode, cause: unknown) => {
  if (isHarnessError(cause)) return cause;
  const message = HarnessBridge.messageFromUnknown(cause);
  if (HarnessBridge.hasMissingExecutableCause(cause))
    return setupGuidance(mode, missingHarnessError(message));
  if (authenticationProfiles[mode].failurePattern.test(message)) {
    return setupGuidance(mode, harnessError("credential", false, message));
  }
  return harnessError("turn", true, message);
};

const disallowedToolsFor = (policy: Harness.OperationPolicyProfile) => [
  ...(policy === "read-only" ? ["Bash"] : []),
  "Write",
  "Edit",
  "MultiEdit",
  "NotebookEdit",
  "ScheduleWakeup",
  "CronCreate",
  "CronDelete",
  "CronList",
];

// Claude Code cuts an HTTP MCP tool call at `MCP_TOOL_TIMEOUT` (60 seconds when unset) and after
// `CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT` without output (5 minutes when unset). An engine tool such as
// `worktree-setup` can run a cold dependency install, so the bridge gets the Run's own budget.
const claudeChildEnvironment = (
  request: ExternalHarnessRuntime.ExternalHarnessResolvedRequest,
  authenticationEnvironment: Readonly<Record<string, string>>,
) => {
  const milliseconds = String(Duration.toMillis(Provider.defaultRunBudget(request.policy)));
  const timeouts = ["MCP_TOOL_TIMEOUT", "CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT"].map((name) => [
    name,
    milliseconds,
  ]);
  return Object.fromEntries([
    ["ENABLE_CLAUDEAI_MCP_SERVERS", "false"],
    ...(request.tools.length === 0 ? [] : timeouts),
    ...Object.entries(authenticationEnvironment),
  ]);
};

const adapterConfig = (
  executable: string,
  authenticationEnvironment: Readonly<Record<string, string>>,
  request: ExternalHarnessRuntime.ExternalHarnessResolvedRequest,
  effort: string | undefined,
) => {
  return {
    authMode: nativeAuthenticationMode,
    settingSources: [],
    emitDiff: true,
    // "." instead of the adapter's virtual `/workspace` default: the Sandbox
    // remaps `/workspace` for fs and process cwd but not inside command
    // strings, so the post-run `git -C <cwd> diff` only sees the prepared
    // checkout when cwd already resolves there.
    cwd: ".",
    claudeExecutable: claudeExecutableFor(executable, request, effort),
    disallowedTools: disallowedToolsFor(request.policy),
    env: claudeChildEnvironment(request, authenticationEnvironment),
    addDirs: [...request.writablePaths],
  } satisfies ClaudeCodeTextConfig;
};

const providerOptions = (request: ExternalHarnessRuntime.ExternalHarnessResolvedRequest) =>
  ({
    authMode: nativeAuthenticationMode,
    sessionId: request.identity.resumeHandle || undefined,
  }) satisfies ClaudeCodeTextProviderOptions;

const nativeSelection = (
  catalog: HarnessManagedCatalog,
  request: ExternalHarnessRuntime.ExternalHarnessResolvedRequest,
) => {
  const result = claudeNativeSelection(catalog, request.selection.model, request.selection.options);
  if (ClaudeNativeSelectionResult.$is("Success")(result)) return result;
  throw harnessError("stale-selection", false, result.error);
};

const descriptor = (
  options: ClaudeCodeRunnerOptions,
): ExternalHarnessRuntime.ExternalHarnessDescriptor<ClaudeCodeTextAdapter<ClaudeCodeModel>> => {
  const executable = options.claudeExecutable ?? "claude";
  const profile = authenticationProfiles[options.authentication.mode];
  return {
    name: options.name,
    capabilities: {
      execution: Harness.fullHarnessExecution,
      profile: {
        authenticationModes: claudeAuthenticationModes,
        session: { affinity: "sandbox-lineage", fork: true, humanAttach: false },
        structuredOutput: "native",
        policyFidelity: { commands: "profile-only", network: "exact" },
        fileEventFidelity: "terminal-only",
        usageQuality: "metered",
        readinessDiagnostics: true,
        journal: true,
        takeover: true,
      },
    },
    authentication: profile.binding,
    signIn: profile.signIn,
    catalog: managedCatalogOptions(profile.modelCatalog),
    readiness: () => claudeReadiness(executable, options.authentication.mode),
    sharedGit: "required",
    declaredMembers: ["Subagents"],
    modelLevels: claudeModelLevels,
    inheritedEnvironment,
    makeAdapter: ({ model, request }) =>
      claudeCodeText(
        model,
        adapterConfig(
          executable,
          profile.environment,
          request,
          nativeSelection(profile.modelCatalog, request).effort,
        ),
      ),
    projectModel: (request) => nativeSelection(profile.modelCatalog, request).model,
    projectOptions: providerOptions,
    transport: { instructionProjection: "system-prompt", mcpProjection: "native" },
    diagnostics: (cause) => turnDiagnostics(options.authentication.mode, cause),
  };
};

const resolvedAuthentication = Effect.fn("ClaudeCode.resolveAuthentication")(function* (
  mode: ClaudeAuthenticationMode,
) {
  const profile = authenticationProfiles[mode];
  if (profile.providerKey === null) {
    return {
      mode: profile.binding.mode,
      secrets: createSecrets({}),
    } satisfies ExternalHarnessRuntime.ExternalHarnessAuthentication;
  }
  const credential = yield* providerKeyCredential(mode, profile.providerKey);
  return {
    mode: profile.binding.mode,
    secrets: createSecrets({ [profile.providerKey.environmentName]: Redacted.value(credential.key) }),
  } satisfies ExternalHarnessRuntime.ExternalHarnessAuthentication;
});

export const claudeCodeRunner = (options: ClaudeCodeRunnerOptions) => {
  return ExternalHarnessRuntime.externalHarnessRunner(descriptor(options), {
    authentication: () => resolvedAuthentication(options.authentication.mode),
  });
};
