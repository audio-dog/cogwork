import {
  type Claim,
  defaultPriority,
  type HandbackRecord,
  type HarnessName,
  keyOf,
  type NeedIdentity,
  type ResourceSystem,
  type RunId,
  RunPlan,
  RunPlanHarness,
  RunPlanInstruction,
  type RunPlanMember,
  RunPlanMessage,
  type RunPlanMiddlewareName,
  RunPlanObservation,
  RunPlanOperatingInstructions,
  RunPlanPersistence,
  RunPlanProjectionDisposition,
  RunPlanProvenance,
  RunPlanResource,
  RunPlanSandbox,
  RunPlanWorkContext,
  RunPlanWorkContextFacts,
  RunPlanWorkContextProse,
  RunPlanWorkContextReference,
  type SessionKind,
  type WorkflowActionArtifact,
  type WorkflowCatalog,
  type WorkflowOperation,
  type WorkflowRecord,
  WorkItemId,
  WorkspaceId,
  workflowOperationResultJsonSchema,
  writableOperation,
} from "@cogwork/contracts";
import * as Data from "effect/Data";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

import type { AssembledContext } from "./context-assembler";
import type { GitOperationInProgress } from "./git/git";
import type { EnsureOptions } from "./git/worktree";
import { worktreeSetupDeclared } from "./git/worktree-settings";
import type { HarnessCapabilityProfile } from "./harness";
import type { RegisteredWorkspace } from "./projector";
import { resourceReferencesOf } from "./resource-references";
import type { PluginMcpServers } from "./run-plan-mcp";
import { agentPushRules } from "./stacked-command-rules";
import { enginePushCommands } from "./tools/policy";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { TriggerEventPayload } from "./triggers/trigger-source";
import { type EngineToolName, engineToolNames, itemWorkspaceOf } from "./workflow-action-entry";
import { actionEntryFor } from "./workflow-action-registry";

export interface PreparedHarness {
  readonly name: HarnessName;
  readonly projectedMembers: ReadonlyArray<RunPlanMember>;
  readonly middleware: ReadonlyArray<RunPlanMiddlewareName>;
  readonly sessionKind: SessionKind;
}

export type HarnessPreflight = Data.TaggedEnum<{
  Unselected: Record<never, never>;
  NeedMissing: { readonly need: NeedIdentity };
  ResourceUnread: { readonly system: ResourceSystem; readonly readers: ReadonlyArray<NeedIdentity> };
  McpServerUnready: { readonly need: NeedIdentity; readonly reason: string };
  Failed: { readonly name: HarnessName; readonly message: string };
  Passed: PreparedHarness;
}>;
export const HarnessPreflight = Data.taggedEnum<HarnessPreflight>();

export type RunPlanRejection = Data.TaggedEnum<{
  NoHarness: Record<never, never>;
  MissingNeed: { readonly need: NeedIdentity };
  ResourceUnread: { readonly system: ResourceSystem; readonly readers: ReadonlyArray<NeedIdentity> };
  McpServerUnready: { readonly need: NeedIdentity; readonly reason: string };
  PreflightFailed: { readonly harness: HarnessName; readonly message: string };
  ToolsUnprojected: { readonly harness: HarnessName; readonly tool: EngineToolName };
  WorktreeSetupUndeclared: { readonly workspace: string };
}>;
export const RunPlanRejection = Data.taggedEnum<RunPlanRejection>();

const resourceSystemNames = { notion: "Notion", "magic-patterns": "Magic Patterns" } satisfies Record<
  ResourceSystem,
  string
>;

export const rejectionReason = RunPlanRejection.$match({
  NoHarness: () => "No Harness is selected",
  MissingNeed: ({ need }) => `The required need ${need} is not ready`,
  ResourceUnread: ({ system, readers }) => {
    const name = resourceSystemNames[system];
    return `The work links ${name}, and no MCP server that reads ${name} is ready. Readers: ${readers.join(", ")}`;
  },
  McpServerUnready: ({ need, reason }) => `The required MCP server ${need} is not ready: ${reason}`,
  PreflightFailed: ({ harness, message }) => `${harness} failed its preflight: ${message}`,
  ToolsUnprojected: ({ harness, tool }) =>
    `${harness} gives no Tools, and the Operation needs the ${tool} tool`,
  WorktreeSetupUndeclared: ({ workspace }) =>
    `The Workspace ${workspace} does not declare its Worktree setup. A person must declare setup commands, linked paths, or No setup needed in its Worktree settings`,
});

export type RunPlanResolution = Data.TaggedEnum<{
  Accepted: { readonly plan: RunPlan; readonly toolNeeds: ReadonlySet<EngineToolName> };
  Rejected: { readonly reason: RunPlanRejection };
}>;
export const RunPlanResolution = Data.taggedEnum<RunPlanResolution>();

export interface RunPlanFacts {
  readonly id: RunId;
  readonly operation: WorkflowOperation;
  readonly harness: HarnessPreflight;
  readonly admission: TriggerAdmission;
  readonly workflow: Pick<WorkflowRecord, "id" | "publishedRevision">;
  readonly catalog: WorkflowCatalog;
  readonly outputWorkspaces: ReadonlyArray<WorkspaceId>;
  readonly workspaceCheckout: string | null;
  readonly push: { readonly owner: PushOwner; readonly workspaceBaseBranch: string };
  readonly worktreeSetup: ReadonlyArray<string>;
  readonly instructions: AssembledContext;
  readonly previousResultIssues: string | null;
  readonly resendRequest: string | null;
  readonly continueRequest: string | null;
  readonly lineageArtifacts: ReadonlyArray<Pick<WorkflowActionArtifact, "workspace" | "issue" | "url">>;
  readonly claim: Claim;
  readonly handback: HandbackRecord | null;
  readonly gitOperationInProgress: GitOperationInProgress | null;
  readonly sharesWorktree: boolean;
  readonly skills: RunPlan["skills"];
  readonly mcp: Omit<PluginMcpServers, "gated">;
  readonly subagents: RunPlan["subagents"];
}

const actionToolsFor = (operation: WorkflowOperation, catalog: WorkflowCatalog) => {
  const actionKeys = new Set(catalog.entries.filter(({ kind }) => kind === "action").map(({ key }) => key));
  return operation.transitions
    .flatMap(({ actions }) => actions)
    .filter(({ entry }) => actionKeys.has(entry))
    .flatMap(({ entry }) => actionEntryFor(entry)?.tools ?? []);
};

export type PushOwner = NonNullable<EnsureOptions["pushOwner"]>;

export const pushOwnerOf = (
  operation: WorkflowOperation,
  catalog: WorkflowCatalog,
  capabilities: HarnessCapabilityProfile | null,
): PushOwner => {
  const publishes = actionToolsFor(operation, catalog).includes("publish-pull-request");
  const enforcesCommands = capabilities?.policyFidelity.commands === "exact";
  return publishes && enforcesCommands ? "agent" : "engine";
};

const worktreeToolsFor = ({
  operation,
  worktreeSetup,
  sharesWorktree,
}: RunPlanFacts): ReadonlyArray<EngineToolName> => {
  const canRunSetup = writableOperation(operation) && worktreeSetup.length > 0 && !sharesWorktree;
  return canRunSetup ? ["worktree-setup"] : [];
};

const engineToolsFor = (facts: RunPlanFacts) =>
  new Set([...actionToolsFor(facts.operation, facts.catalog), ...worktreeToolsFor(facts)]);

const encodeArtifactContext = Schema.encodeOption(
  Schema.fromJsonString(
    Schema.Array(
      Schema.Struct({
        workspace: WorkspaceId,
        issue: WorkItemId,
        url: Schema.String,
      }),
    ),
  ),
);

const projection = [
  "Harness Adapter",
  "Instructions",
  "Messages",
  "Work Context",
  "Middleware",
  "Sandbox",
  "Structured Output",
  "Persistence",
  "Provenance",
].map((member) => RunPlanProjectionDisposition.make({ member, disposition: "projected" }));

const memberDisposition = (
  projectedMembers: ReadonlyArray<RunPlanMember>,
  member: "Tools" | "Skills" | "Subagents",
) =>
  projectedMembers.includes(member)
    ? RunPlanProjectionDisposition.make({ member, disposition: "projected" })
    : RunPlanProjectionDisposition.make({
        member,
        disposition: "not-projected",
        reason: `selected harness does not project ${member}`,
      });

export const harnessOptions = (operation: WorkflowOperation) =>
  Object.fromEntries(operation.model.options.map(({ id, value }) => [id, value]));

const workContextBody = (admission: TriggerAdmission, workflow: string) => {
  const payload = admission.event.payload;
  if (!TriggerEventPayload.guards.GranolaNote(payload)) {
    return `Scheduled instant ${admission.event.revision} for Workflow ${workflow}.`;
  }
  return [
    `# ${payload.title}`,
    "",
    "## Attendees",
    payload.attendees.join("\n"),
    "",
    "## Calendar event",
    payload.calendarEvent,
    "",
    "## Summary",
    payload.summary,
    "",
    "## Transcript",
    payload.transcript,
  ].join("\n");
};

export const admissionProse = (admission: TriggerAdmission) =>
  admission.event.workContext ??
  RunPlanWorkContextProse.make({
    body: workContextBody(admission, admission.subscription.workflow),
    comments: [],
  });

const workContextProse = ({ admission, lineageArtifacts }: RunPlanFacts) => {
  const prose = admissionProse(admission);
  if (lineageArtifacts.length === 0) return prose;
  const artifacts = Option.getOrElse(encodeArtifactContext(lineageArtifacts), () => "");
  return RunPlanWorkContextProse.make(
    Struct.assign(prose, {
      body: [prose.body, "", "## Artifacts this lineage created", artifacts].join("\n"),
    }),
  );
};

const gitOperationFact = ({ operation, unmergedPaths }: GitOperationInProgress) => ({
  operation,
  unmergedPaths,
  instruction: `This ${operation} was in progress in the worktree when the last Run of this work item ended. Finish or abort it before any other work.`,
});

const sharedWorktreeFact = {
  instruction:
    "Cogwork did not make this worktree. A person or another agent has this branch checked out here and can work in it now. Changes that you did not make are theirs: do not commit, stash, or discard them. Commit only your own changes. Stay on this branch: do not check out another branch or an older commit here. Cogwork did not sync the branch, so compare it with its remote before you change it. Cogwork did not run the Worktree setup, and the `worktree-setup` tool is not available here. Nothing blocks a push from the shell here, so follow the push rules of your instructions.",
};

const workContextFacts = (
  facts: ConstructorParameters<typeof RunPlanWorkContextFacts>[0],
  { gitOperationInProgress, sharesWorktree }: RunPlanFacts,
) => {
  const withOperation =
    gitOperationInProgress === null
      ? facts
      : Struct.assign(facts, { gitOperationInProgress: gitOperationFact(gitOperationInProgress) });
  return RunPlanWorkContextFacts.make(
    sharesWorktree ? Struct.assign(withOperation, { sharedWorktree: sharedWorktreeFact }) : withOperation,
  );
};

const operationMessage = ({ operation, handback, continueRequest }: RunPlanFacts) => {
  const note = handback?.note?.trim();
  return [
    `Run Workflow Operation: ${operation.name}`,
    ...(note ? [`Person's note: ${note}`] : []),
    ...(continueRequest === null ? [] : [continueRequest]),
  ].join("\n\n");
};

export const readyHarness = HarnessPreflight.$match({
  Unselected: () => Result.fail(RunPlanRejection.NoHarness()),
  NeedMissing: ({ need }) => Result.fail(RunPlanRejection.MissingNeed({ need })),
  ResourceUnread: (unread) => Result.fail(RunPlanRejection.ResourceUnread(unread)),
  McpServerUnready: (unready) => Result.fail(RunPlanRejection.McpServerUnready(unready)),
  Failed: ({ name, message }) => Result.fail(RunPlanRejection.PreflightFailed({ harness: name, message })),
  Passed: (harness): Result.Result<PreparedHarness, RunPlanRejection> => Result.succeed(harness),
});

export const readyWorktreeSetup = (
  operation: Pick<WorkflowOperation, "permissionProfile">,
  workspace: RegisteredWorkspace | null,
): Result.Result<void, RunPlanRejection> => {
  const undeclared =
    workspace !== null && writableOperation(operation) && !worktreeSetupDeclared(workspace.config.worktrees);
  if (!undeclared) return Result.void;
  return Result.fail(RunPlanRejection.WorktreeSetupUndeclared({ workspace: workspace.config.displayName }));
};

const pushCommands = {
  engine: () => enginePushCommands,
  agent: agentPushRules,
} satisfies Record<PushOwner, (workspaceBaseBranch: string) => ReadonlyArray<string>>;

const sandboxCommands = ({ operation, push }: RunPlanFacts) => ({
  ...operation.commands,
  deny: [...operation.commands.deny, ...pushCommands[push.owner](push.workspaceBaseBranch)],
});

const planOf = (facts: RunPlanFacts, harness: PreparedHarness, toolNeeds: ReadonlySet<EngineToolName>) => {
  const { admission, operation, instructions } = facts;
  const prose = workContextProse(facts);
  const observation = RunPlanObservation.make({
    generation: facts.workflow.publishedRevision ?? 0,
    observedAtMillis: admission.event.atMillis,
  });
  return RunPlan.make({
    id: facts.id,
    operation: operation.id,
    harness: RunPlanHarness.make({
      name: harness.name,
      model: operation.model.model,
      options: harnessOptions(operation),
      profile: operation.permissionProfile,
    }),
    instructions: instructions.layers.map((layer) => RunPlanInstruction.make(layer)),
    operatingInstructions: RunPlanOperatingInstructions.make({
      name: instructions.operatingInstructionsName,
      path: instructions.operatingInstructionsPath,
      resources: [
        ...instructions.operatingInstructionResources.map((resource) => RunPlanResource.make(resource)),
        ...(facts.previousResultIssues === null
          ? []
          : [
              RunPlanResource.make({ source: "previous-result-issues", content: facts.previousResultIssues }),
            ]),
      ],
    }),
    messages: [
      RunPlanMessage.make({
        role: "user",
        content: facts.resendRequest ?? operationMessage(facts),
      }),
    ],
    tools: harness.projectedMembers.includes("Tools")
      ? engineToolNames.filter((tool) => toolNeeds.has(tool))
      : [],
    skills: facts.skills,
    mcp: facts.mcp.servers,
    subagents: facts.subagents,
    hooks: [],
    middleware: [...harness.middleware],
    structuredOutput: workflowOperationResultJsonSchema(
      operation,
      facts.catalog,
      facts.outputWorkspaces,
      itemWorkspaceOf(admission),
    ),
    connections: [],
    workContext: RunPlanWorkContext.make({
      reference: RunPlanWorkContextReference.make({
        workItem: WorkItemId.make(keyOf(admission.event.key)),
        url: admission.event.subject?.url ?? null,
      }),
      facts: workContextFacts(
        {
          assignees: [],
          openBlockers: 0,
          claim: facts.claim,
          priority: admission.event.priority ?? defaultPriority,
        },
        facts,
      ),
      prose,
      resourceReferences: resourceReferencesOf(prose),
      observation,
    }),
    sandbox: RunPlanSandbox.make({
      workspace: facts.workspaceCheckout,
      policy: operation.permissionProfile,
      commands: sandboxCommands(facts),
      connections: operation.connections,
    }),
    persistence: RunPlanPersistence.make({ sessionKind: harness.sessionKind }),
    provenance: RunPlanProvenance.make({
      resolution: facts.mcp.resolution,
      stamps: [],
      projectedNames: [],
      projection: [
        ...projection,
        memberDisposition(harness.projectedMembers, "Tools"),
        memberDisposition(harness.projectedMembers, "Skills"),
        memberDisposition(harness.projectedMembers, "Subagents"),
      ],
      observation,
    }),
  });
};

const projectsNeededTools = (harness: PreparedHarness, toolNeeds: ReadonlySet<EngineToolName>) => {
  const unprojected = toolNeeds.has("publish-pull-request") && !harness.projectedMembers.includes("Tools");
  if (!unprojected) return Result.succeed(harness);
  return Result.fail(
    RunPlanRejection.ToolsUnprojected({ harness: harness.name, tool: "publish-pull-request" }),
  );
};

export const resolveRunPlan = (facts: RunPlanFacts) => {
  const toolNeeds = engineToolsFor(facts);
  const harnessResult = Result.flatMap(readyHarness(facts.harness), (harness) =>
    projectsNeededTools(harness, toolNeeds),
  );
  return Result.match(harnessResult, {
    onFailure: (reason) => RunPlanResolution.Rejected({ reason }),
    onSuccess: (harness) =>
      RunPlanResolution.Accepted({ plan: planOf(facts, harness, toolNeeds), toolNeeds }),
  });
};
