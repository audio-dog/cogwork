import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { IssueTrackerType, SourceControlType, TrimmedNonEmptyString, WorkspaceId } from "./base-schemas";
import { ConnectionBindingId } from "./connection";
import { McpSkill } from "./mcp-skill";

export const OAuthAppConfig = Schema.Struct({
  clientId: TrimmedNonEmptyString,
  clientSecretEnv: Schema.optional(TrimmedNonEmptyString),
  redirectPort: Schema.optional(Schema.Int.check(Schema.isGreaterThan(0), Schema.isLessThan(65536))),
});
export type OAuthAppConfig = typeof OAuthAppConfig.Type;

export const GitHubIssueFieldId = Schema.Int.check(Schema.isGreaterThan(0)).pipe(
  Schema.brand("GitHubIssueFieldId"),
);
export type GitHubIssueFieldId = typeof GitHubIssueFieldId.Type;

export const GitHubPriorityField = Schema.Struct({
  id: GitHubIssueFieldId,
  name: TrimmedNonEmptyString,
});
export type GitHubPriorityField = typeof GitHubPriorityField.Type;

export const GitHubPrioritySource = Schema.Struct({ field: GitHubIssueFieldId });
export type GitHubPrioritySource = typeof GitHubPrioritySource.Type;

export const IssueTrackerPerson = Schema.Struct({
  identity: TrimmedNonEmptyString,
  label: TrimmedNonEmptyString,
});
export type IssueTrackerPerson = typeof IssueTrackerPerson.Type;

export const LinearTeam = Schema.Struct({
  key: TrimmedNonEmptyString,
  name: TrimmedNonEmptyString,
});
export type LinearTeam = typeof LinearTeam.Type;

export const IssueTrackerConfig = Schema.Struct({
  type: IssueTrackerType,
  connectionId: ConnectionBindingId.pipe(Schema.withDecodingDefaultKey(Effect.succeed("unbound"))),
  teams: Schema.optional(Schema.Array(TrimmedNonEmptyString).check(Schema.isMinLength(1))),
  organization: Schema.optional(TrimmedNonEmptyString),
  assigneeAllowlist: Schema.optional(Schema.Array(TrimmedNonEmptyString).check(Schema.isMinLength(1))),
  botAllowlist: Schema.optional(Schema.Array(TrimmedNonEmptyString).check(Schema.isMinLength(1))),
  priority: Schema.optional(GitHubPrioritySource),
});
export type IssueTrackerConfig = typeof IssueTrackerConfig.Type;

export const linearTeams = (source: IssueTrackerConfig) => {
  if (source.type !== "linear") return [];
  return [...new Set(source.teams ?? [])];
};

export const SourceControlConfig = Schema.Struct({
  type: SourceControlType,
  connectionId: ConnectionBindingId.pipe(Schema.withDecodingDefaultKey(Effect.succeed("unbound"))),
  botAllowlist: Schema.optional(Schema.Array(TrimmedNonEmptyString).check(Schema.isMinLength(1))),
});
export type SourceControlConfig = typeof SourceControlConfig.Type;

export const OperationNeedKind = Schema.Literals(["mcp-server", "skill", "subagent", "hook", "connection"]);
export type OperationNeedKind = typeof OperationNeedKind.Type;

export const OperationNeed = Schema.Struct({
  name: TrimmedNonEmptyString,
  kind: OperationNeedKind,
});
export type OperationNeed = typeof OperationNeed.Type;

export const WorktreeSetup = Schema.Union([
  Schema.Literal("not-needed"),
  Schema.Array(TrimmedNonEmptyString),
]);
export type WorktreeSetup = typeof WorktreeSetup.Type;

export const worktreeSetupCommands = (setup: WorktreeSetup | undefined) =>
  setup === "not-needed" ? [] : (setup ?? []);

export const WorktreeConfig = Schema.Struct({
  root: Schema.optional(TrimmedNonEmptyString),
  remote: Schema.optional(TrimmedNonEmptyString),
  baseBranch: Schema.optional(TrimmedNonEmptyString),
  linkPaths: Schema.optional(Schema.Array(TrimmedNonEmptyString)),
  setup: Schema.optional(WorktreeSetup),
  reapAfterMillis: Schema.optional(Schema.Finite.check(Schema.isGreaterThan(0))),
});
export type WorktreeConfig = typeof WorktreeConfig.Type;

export const WorkspaceConcurrency = Schema.Int.check(Schema.isGreaterThan(0));
export type WorkspaceConcurrency = typeof WorkspaceConcurrency.Type;

export const WorkspaceBindingWorktreeConfig = WorktreeConfig;
export type WorkspaceBindingWorktreeConfig = typeof WorkspaceBindingWorktreeConfig.Type;

const workspaceUpdateFields = {
  displayName: TrimmedNonEmptyString,
  issueTracker: IssueTrackerConfig,
  sourceControl: Schema.optional(SourceControlConfig),
  mcpSkills: Schema.optional(Schema.Array(McpSkill)),
  linearHistory: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(false))),
  worktrees: Schema.optional(WorkspaceBindingWorktreeConfig),
  concurrency: Schema.optional(WorkspaceConcurrency),
} as const;

const assigneeIdentityFormats = new Map([
  [
    "github",
    {
      expected: "a GitHub login",
      matches: Schema.is(
        Schema.String.check(Schema.isPattern(/^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/)),
      ),
    },
  ],
  ["linear", { expected: "a Linear user id", matches: Schema.is(Schema.String.check(Schema.isUUID())) }],
]);

const assigneeAllowlistIssue = ({ issueTracker }: { readonly issueTracker: IssueTrackerConfig }) => {
  const format = assigneeIdentityFormats.get(issueTracker.type);
  if (!format) return undefined;
  const invalid = (issueTracker.assigneeAllowlist ?? []).filter((entry) => !format.matches(entry));
  if (invalid.length === 0) return undefined;
  return {
    path: ["issueTracker", "assigneeAllowlist"],
    issue: `Expected each assignee allowlist entry to be ${format.expected}, got ${invalid.join(", ")}`,
  };
};

const assigneeAllowlistFitsTracker = Schema.makeFilter(assigneeAllowlistIssue);

export const WorkspaceUpdate = Schema.Struct(workspaceUpdateFields).check(assigneeAllowlistFitsTracker);
export type WorkspaceUpdate = typeof WorkspaceUpdate.Type;
export type WorkspaceUpdateInput = Schema.Codec.Encoded<typeof WorkspaceUpdate>;

export const WorkspaceRecord = Schema.Struct({
  ...workspaceUpdateFields,
  checkoutPath: TrimmedNonEmptyString,
});
export type WorkspaceRecord = typeof WorkspaceRecord.Type;

export const WorkspaceRegistration = WorkspaceRecord.check(assigneeAllowlistFitsTracker);
export type WorkspaceRegistration = typeof WorkspaceRegistration.Type;
export type WorkspaceRegistrationInput = Schema.Codec.Encoded<typeof WorkspaceRegistration>;

export class WorkspaceRegistrationError extends Schema.TaggedError<
  WorkspaceRegistrationError,
  { readonly brand: unique symbol }
>()("WorkspaceRegistrationError", { message: Schema.String }) {}

export class WorkspaceRegistryError extends Schema.TaggedError<
  WorkspaceRegistryError,
  { readonly brand: unique symbol }
>()("WorkspaceRegistryError", {
  reason: Schema.Literals(["not-found", "management-failed"]),
  workspace: WorkspaceId,
  operation: Schema.optional(Schema.String),
  message: Schema.String,
}) {}

export const WorkspaceConfig = Schema.Struct({
  id: WorkspaceId,
  displayName: TrimmedNonEmptyString,
  checkoutPath: TrimmedNonEmptyString,
  issueTracker: IssueTrackerConfig,
  sourceControl: Schema.optional(SourceControlConfig),
  mcpSkills: Schema.optional(Schema.Array(McpSkill)),
  worktrees: Schema.optional(WorktreeConfig),
  linearHistory: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(false))),
});
export type WorkspaceConfig = typeof WorkspaceConfig.Type;
export type WorkspaceConfigInput = Schema.Codec.Encoded<typeof WorkspaceConfig>;
