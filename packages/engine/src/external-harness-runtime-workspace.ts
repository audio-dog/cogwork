import { AgUiEvent } from "@cogwork/contracts";
import type { AnyTextAdapter, ChatMiddleware } from "@tanstack/ai";
import {
  bearer,
  createSecrets,
  DEFAULT_WORKSPACE_ROOT,
  mcpSkill,
  ProjectionCapability,
  provideWorkspaceProjection,
  resolveAllSecrets,
  type Secrets,
  type WorkspaceDefinition,
} from "@tanstack/ai-sandbox";
import { scrubSecrets } from "@tanstack/ai/byok";
import * as Digest from "effect/crypto/Digest";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import { flow } from "effect/Function";
import * as Predicate from "effect/Predicate";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import type {
  ExternalHarnessDescriptor,
  ExternalHarnessMcpServer,
  ExternalHarnessResolvedRequest,
} from "./external-harness-runtime";
import { HarnessError } from "./harness";
import { encodeStoredRunEvent } from "./run-event-codec";

const preparedWorkspace = { source: { type: "none" } } satisfies WorkspaceDefinition;

// Hex-hashed so the name is a valid environment identifier for any projected server name,
// and so a rotated credential never changes the name the harness is configured with. Shared
// with native MCP projection (the Codex descriptor), whose config references this name.
export const mcpBearerEnvironmentName = Effect.fn("ExternalHarnessWorkspace.mcpBearerEnvironmentName")(
  function* (server: string) {
    const digest = yield* Digest.Digest;
    const hex = yield* digest.digestHex(Digest.sha256, new TextEncoder().encode(server));
    return `COGWORK_MCP_${hex.toUpperCase()}_BEARER`;
  },
);

export const workspaceInstructions = (request: ExternalHarnessResolvedRequest) =>
  [
    ...request.instructions.map(({ content }) => content),
    `Mandatory Operating Instructions: ${request.operatingInstructions.path}`,
  ].join("\n\n");

const mcpSkillConfig = (secrets: Secrets, server: ExternalHarnessMcpServer) => {
  const secret = server.bearer === null ? undefined : secrets[server.bearerEnvironmentName];
  if (!secret) return { url: server.endpoint };
  return { url: server.endpoint, headers: { Authorization: bearer(secret) } };
};

const mcpSecretEntry = ({ bearerEnvironmentName, bearer: secret }: ExternalHarnessMcpServer) => {
  if (secret === null) return [];
  return [[bearerEnvironmentName, Redacted.value(secret)] satisfies readonly [string, string]];
};

const mcpWorkspaceProjection = (request: ExternalHarnessResolvedRequest) => {
  const secretValues = Object.fromEntries(request.mcp.flatMap(mcpSecretEntry));
  const secrets = createSecrets(secretValues);
  const skills = request.mcp.map((server) => mcpSkill(server.name, mcpSkillConfig(secrets, server)));
  return { secretValues, skills };
};

const accessSecretValues = (request: ExternalHarnessResolvedRequest) =>
  Object.fromEntries([...request.access.secrets].map(([name, value]) => [name, Redacted.value(value)]));

const resolvedSecretValues = (secrets: Secrets) =>
  Object.keys(secrets).length === 0 ? {} : resolveAllSecrets(secrets);

export const harnessWorkspace = <Adapter extends AnyTextAdapter>(
  descriptor: ExternalHarnessDescriptor<Adapter>,
  request: ExternalHarnessResolvedRequest,
) => {
  const mcp = mcpWorkspaceProjection(request);
  const authenticationSecrets = resolvedSecretValues(request.authentication.secrets);
  const accessSecrets = accessSecretValues(request);
  const secretValues = { ...authenticationSecrets, ...mcp.secretValues, ...accessSecrets };
  const projectsSkills = descriptor.transport.mcpProjection !== "native" && mcp.skills.length > 0;
  return {
    ...preparedWorkspace,
    instructions:
      descriptor.transport.instructionProjection === "system-prompt"
        ? undefined
        : workspaceInstructions(request),
    skills: projectsSkills ? mcp.skills : undefined,
    secrets: Object.keys(secretValues).length > 0 ? createSecrets(secretValues) : undefined,
  } satisfies WorkspaceDefinition;
};

export const writesWorkspaceFiles = (definition: WorkspaceDefinition) =>
  definition.instructions !== undefined || definition.skills !== undefined;

export const workspaceSecretValues = (definition: WorkspaceDefinition) =>
  definition.secrets ? Object.values(resolveAllSecrets(definition.secrets)) : [];

const eventMetadataFields = new Set([
  "type",
  "threadId",
  "runId",
  "messageId",
  "toolCallId",
  "name",
  "toolCallName",
  "stepName",
  "finishReason",
  "role",
  "subagentRunId",
  "parentToolCallId",
]);

const isJsonArray = (value: Schema.Json): value is Schema.JsonArray => Array.isArray(value);

const scrubValue = (value: Schema.Json, secrets: ReadonlyArray<string>): Schema.Json => {
  if (Predicate.isString(value)) return scrubSecrets(value, secrets);
  if (isJsonArray(value)) return value.map((entry) => scrubValue(entry, secrets));
  if (value === null || Predicate.isNumber(value) || Predicate.isBoolean(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, scrubValue(entry, secrets)]));
};

const eventJson = flow(
  encodeStoredRunEvent,
  Effect.flatMap(Schema.decodeEffect(Schema.fromJsonString(Schema.JsonObject))),
);

const scrubEventJson = (event: Schema.JsonObject, secrets: ReadonlyArray<string>) =>
  Object.fromEntries(
    Object.entries(event).map(([key, value]) => [
      key,
      eventMetadataFields.has(key) ? value : scrubValue(value, secrets),
    ]),
  );

export const scrubEvent = (event: AgUiEvent, secrets: ReadonlyArray<string>) => {
  if (secrets.length === 0) return Exit.succeed(event);
  return eventJson(event).pipe(
    Effect.flatMap((json) => Schema.decodeUnknownEffect(AgUiEvent)(scrubEventJson(json, secrets))),
    Effect.orDie,
  );
};

export const scrubHarnessError = (error: HarnessError, secrets: ReadonlyArray<string>) =>
  secrets.length === 0
    ? error
    : new HarnessError({
        reason: error.reason,
        retryable: error.retryable,
        message: scrubSecrets(error.message, secrets),
      });

// `withSandbox` always hands the adapter a Workspace projection, and every adapter's
// projection pass then writes a one-time marker file into the checkout — a file the agent
// can commit from a prepared Worktree. When the Workspace has no members to project,
// re-provide the projection (capability provides are last-wins by contract) with the
// marker gate already satisfied: `.git` exists in every prepared checkout, so the
// adapter's pass returns before touching the Worktree.
export const satisfiedProjection = (): ChatMiddleware => ({
  name: "cogwork-workspace-already-projected",
  provides: [ProjectionCapability],
  setup: (context) => {
    // The duplicate-provide warning exists to catch accidental overwrites; this overwrite
    // is the point, and the warning would otherwise land in the daemon log on every such
    // launch. This middleware is the last provider in the chain, so muting loses nothing.
    context.capabilities.setOnDuplicate(() => {});
    provideWorkspaceProjection(context, {
      skills: [],
      plugins: [],
      resolveSecret: () => {
        throw new Error("this run projects no Workspace members, so no secret can be resolved");
      },
      markerPath: `${DEFAULT_WORKSPACE_ROOT}/.git`,
      root: DEFAULT_WORKSPACE_ROOT,
    });
  },
});
