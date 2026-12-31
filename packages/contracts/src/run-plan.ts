import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { HarnessName, TrimmedNonEmptyString, WorkItemId } from "./base-schemas";
import { ConnectionSystem } from "./connection";
import { Claim } from "./coordination";
import { ProvenanceStamp } from "./provenance";
import { ResourceReference } from "./resource-reference";
import { RunId, SessionKind } from "./run";
import { ModelOptionSelections, ResolutionOperator, RunPlanPolicyProfile } from "./settings";
import { Priority } from "./work-item";

export class RunPlanHarness extends Schema.Class<RunPlanHarness, { readonly brand: unique symbol }>(
  "RunPlanHarness",
)({
  name: HarnessName,
  model: Schema.NullOr(TrimmedNonEmptyString),
  options: ModelOptionSelections.pipe(
    Schema.withConstructorDefault(Effect.succeed({})),
    Schema.withDecodingDefaultKey(Effect.succeed({})),
  ),
  profile: RunPlanPolicyProfile,
}) {}

export class RunPlanInstruction extends Schema.Class<RunPlanInstruction, { readonly brand: unique symbol }>(
  "RunPlanInstruction",
)({
  kind: Schema.Literals(["rules", "repo", "operating-instructions"]),
  source: TrimmedNonEmptyString,
  content: TrimmedNonEmptyString,
}) {}

export class RunPlanResource extends Schema.Class<RunPlanResource, { readonly brand: unique symbol }>(
  "RunPlanResource",
)({
  source: TrimmedNonEmptyString,
  content: TrimmedNonEmptyString,
}) {}

export class RunPlanOperatingInstructions extends Schema.Class<
  RunPlanOperatingInstructions,
  { readonly brand: unique symbol }
>("RunPlanOperatingInstructions")({
  name: TrimmedNonEmptyString,
  path: TrimmedNonEmptyString,
  resources: Schema.Array(RunPlanResource),
}) {}

export class RunPlanMcpServer extends Schema.Class<RunPlanMcpServer, { readonly brand: unique symbol }>(
  "RunPlanMcpServer",
)({
  identity: TrimmedNonEmptyString,
  name: TrimmedNonEmptyString,
  projectedName: TrimmedNonEmptyString,
  endpoint: TrimmedNonEmptyString,
  authenticated: Schema.Boolean,
  unavailableReason: Schema.NullOr(TrimmedNonEmptyString).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed(null)),
  ),
}) {}

export class RunPlanContributionMember extends Schema.Class<
  RunPlanContributionMember,
  { readonly brand: unique symbol }
>("RunPlanContributionMember")({
  identity: TrimmedNonEmptyString,
  name: TrimmedNonEmptyString,
  source: TrimmedNonEmptyString,
  unavailableReason: Schema.optionalKey(Schema.NullOr(TrimmedNonEmptyString)),
}) {}

export const ModelLevel = Schema.Literals(["light", "standard", "deep"]);
export type ModelLevel = typeof ModelLevel.Type;

const RunPlanSubagentSource = {
  identity: TrimmedNonEmptyString,
  name: TrimmedNonEmptyString,
  source: TrimmedNonEmptyString,
};

export const RunPlanSubagent = Schema.TaggedUnion({
  Available: {
    ...RunPlanSubagentSource,
    description: TrimmedNonEmptyString,
    tools: Schema.Array(TrimmedNonEmptyString),
    modelLevel: ModelLevel,
    prompt: TrimmedNonEmptyString,
  },
  Unavailable: { ...RunPlanSubagentSource, reason: TrimmedNonEmptyString },
});
export type RunPlanSubagent = typeof RunPlanSubagent.Type;

export class RunPlanMessage extends Schema.Class<RunPlanMessage, { readonly brand: unique symbol }>(
  "RunPlanMessage",
)({
  role: Schema.Literal("user"),
  content: TrimmedNonEmptyString,
}) {}

export class RunPlanObservation extends Schema.Class<RunPlanObservation, { readonly brand: unique symbol }>(
  "RunPlanObservation",
)({
  generation: Schema.Natural,
  observedAtMillis: Schema.Natural,
}) {}

export class RunPlanWorkContextReference extends Schema.Class<
  RunPlanWorkContextReference,
  { readonly brand: unique symbol }
>("RunPlanWorkContextReference")({
  workItem: WorkItemId,
  url: Schema.NullOr(TrimmedNonEmptyString),
}) {}

export const RunPlanFollowUpTrigger = Schema.Struct({
  kind: Schema.Literals(["human-feedback", "trusted-bot-finding", "failing-check", "merge-conflict"]),
  atMillis: Schema.Natural,
});
export type RunPlanFollowUpTrigger = typeof RunPlanFollowUpTrigger.Type;

export const RunPlanGitOperationInProgress = Schema.Struct({
  operation: Schema.Literals(["merge", "rebase", "cherry-pick"]),
  unmergedPaths: Schema.Array(Schema.String),
  instruction: TrimmedNonEmptyString,
});
export type RunPlanGitOperationInProgress = typeof RunPlanGitOperationInProgress.Type;

export const RunPlanSharedWorktree = Schema.Struct({ instruction: TrimmedNonEmptyString });

export class RunPlanWorkContextFacts extends Schema.Class<
  RunPlanWorkContextFacts,
  { readonly brand: unique symbol }
>("RunPlanWorkContextFacts")({
  assignees: Schema.Array(TrimmedNonEmptyString),
  openBlockers: Schema.Natural,
  claim: Schema.NullOr(Claim),
  priority: Priority,
  gitOperationInProgress: Schema.optionalKey(RunPlanGitOperationInProgress),
  sharedWorktree: Schema.optionalKey(RunPlanSharedWorktree),
}) {}

export class RunPlanWorkContextComment extends Schema.Class<
  RunPlanWorkContextComment,
  { readonly brand: unique symbol }
>("RunPlanWorkContextComment")({
  author: Schema.NullOr(TrimmedNonEmptyString),
  authorAssociation: Schema.NullOr(TrimmedNonEmptyString),
  body: Schema.String,
  createdAtMillis: Schema.Natural,
}) {}

export class RunPlanWorkContextProse extends Schema.Class<
  RunPlanWorkContextProse,
  { readonly brand: unique symbol }
>("RunPlanWorkContextProse")({
  body: Schema.String,
  comments: Schema.Array(RunPlanWorkContextComment),
}) {}

export const RunPlanMcpMember = Schema.Union([RunPlanMcpServer, RunPlanContributionMember]);
export type RunPlanMcpMember = typeof RunPlanMcpMember.Type;

export class RunPlanWorkContext extends Schema.Class<RunPlanWorkContext, { readonly brand: unique symbol }>(
  "RunPlanWorkContext",
)({
  reference: RunPlanWorkContextReference,
  facts: RunPlanWorkContextFacts,
  prose: RunPlanWorkContextProse,
  resourceReferences: Schema.Array(ResourceReference),
  observation: RunPlanObservation,
}) {}

export class RunPlanResolutionCandidate extends Schema.Class<
  RunPlanResolutionCandidate,
  { readonly brand: unique symbol }
>("RunPlanResolutionCandidate")({
  scope: TrimmedNonEmptyString,
  level: TrimmedNonEmptyString,
  source: TrimmedNonEmptyString,
  value: Schema.Unknown,
}) {}

export class RunPlanDroppedCandidate extends Schema.Class<
  RunPlanDroppedCandidate,
  { readonly brand: unique symbol }
>("RunPlanDroppedCandidate")({
  candidate: RunPlanResolutionCandidate,
  reason: TrimmedNonEmptyString,
}) {}

export class RunPlanResolutionTrace extends Schema.Class<
  RunPlanResolutionTrace,
  { readonly brand: unique symbol }
>("RunPlanResolutionTrace")({
  key: TrimmedNonEmptyString,
  operator: ResolutionOperator,
  winner: Schema.NullOr(RunPlanResolutionCandidate),
  contributors: Schema.Array(RunPlanResolutionCandidate),
  shadowed: Schema.Array(RunPlanResolutionCandidate),
  dropped: Schema.Array(RunPlanDroppedCandidate),
}) {}

export class RunPlanProjectedName extends Schema.Class<
  RunPlanProjectedName,
  { readonly brand: unique symbol }
>("RunPlanProjectedName")({
  identity: TrimmedNonEmptyString,
  name: TrimmedNonEmptyString,
}) {}

export const RunPlanMember = Schema.Literals([
  "Harness Adapter",
  "Instructions",
  "Messages",
  "Work Context",
  "Tools",
  "Skills",
  "MCP",
  "Subagents",
  "Hooks",
  "Middleware",
  "Sandbox",
  "Structured Output",
  "Persistence",
  "Connections",
  "Provenance",
]);
export type RunPlanMember = typeof RunPlanMember.Type;

export class RunPlanProjectionDisposition extends Schema.Class<
  RunPlanProjectionDisposition,
  { readonly brand: unique symbol }
>("RunPlanProjectionDisposition")({
  member: TrimmedNonEmptyString,
  disposition: Schema.Literals(["projected", "not-projected"]),
  reason: Schema.optionalKey(TrimmedNonEmptyString),
}) {}

export class RunPlanProvenance extends Schema.Class<RunPlanProvenance, { readonly brand: unique symbol }>(
  "RunPlanProvenance",
)({
  resolution: Schema.Array(RunPlanResolutionTrace),
  stamps: Schema.Array(ProvenanceStamp),
  projectedNames: Schema.Array(RunPlanProjectedName),
  projection: Schema.Array(RunPlanProjectionDisposition),
  observation: RunPlanObservation,
}) {}

export const RunPlanCommandRules = Schema.Struct({
  allow: Schema.Array(TrimmedNonEmptyString),
  deny: Schema.Array(TrimmedNonEmptyString),
});
export type RunPlanCommandRules = typeof RunPlanCommandRules.Type;

export const RunPlanConnectionSystem = ConnectionSystem.pick(["github"]);
export type RunPlanConnectionSystem = typeof RunPlanConnectionSystem.Type;

export class RunPlanSandbox extends Schema.Class<RunPlanSandbox, { readonly brand: unique symbol }>(
  "RunPlanSandbox",
)({
  workspace: Schema.NullOr(TrimmedNonEmptyString),
  policy: RunPlanPolicyProfile,
  commands: RunPlanCommandRules,
  connections: Schema.Array(RunPlanConnectionSystem),
}) {}

export class RunPlanPersistence extends Schema.Class<RunPlanPersistence, { readonly brand: unique symbol }>(
  "RunPlanPersistence",
)({
  sessionKind: SessionKind,
}) {}

export const RunPlanMiddlewareName = Schema.Literals(["sandbox", "persistence", "instruction-context"]);
export type RunPlanMiddlewareName = typeof RunPlanMiddlewareName.Type;

const StructuredOutput = Schema.NullOr(Schema.Record(Schema.String, Schema.Unknown));

export class RunPlan extends Schema.Class<RunPlan, { readonly brand: unique symbol }>("RunPlan")({
  id: RunId,
  operation: TrimmedNonEmptyString,
  harness: RunPlanHarness,
  instructions: Schema.Array(RunPlanInstruction),
  operatingInstructions: RunPlanOperatingInstructions,
  messages: Schema.Array(RunPlanMessage),
  tools: Schema.Array(TrimmedNonEmptyString),
  skills: Schema.Array(RunPlanContributionMember),
  mcp: Schema.Array(RunPlanMcpMember),
  subagents: Schema.Array(RunPlanSubagent),
  hooks: Schema.Array(RunPlanContributionMember),
  middleware: Schema.Array(RunPlanMiddlewareName),
  structuredOutput: StructuredOutput,
  connections: Schema.Array(TrimmedNonEmptyString),
  workContext: RunPlanWorkContext,
  sandbox: RunPlanSandbox,
  persistence: RunPlanPersistence,
  provenance: RunPlanProvenance,
}) {}
