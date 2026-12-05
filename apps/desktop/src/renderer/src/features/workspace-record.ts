import {
  type Board,
  McpSkill,
  type WorkspaceId,
  WorkspaceState,
  WorkspaceUpdate,
  type WorktreeSetup,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Equal from "effect/Equal";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

export interface WorkspaceRecordDraft {
  readonly displayName: string;
  readonly checkoutPath: string;
  readonly issueTrackerType: "github" | "linear";
  readonly issueTrackerConnectionId: string;
  readonly teams: readonly string[];
  readonly organization: string;
  readonly assigneeAllowlist: readonly string[];
  readonly trackerBotAllowlist: string;
  readonly priorityFieldId: string;
  readonly linearHistory: boolean;
  readonly sourceControlType: "none" | "github";
  readonly sourceControlConnectionId: string;
  readonly sourceControlBotAllowlist: string;
  readonly worktreeRoot: string;
  readonly worktreeRemote: string;
  readonly worktreeBaseBranch: string;
  readonly worktreeLinkPaths: string;
  readonly worktreeSetup: string;
  readonly worktreeSetupNotNeeded: boolean;
  readonly worktreeReapAfterMillis: string;
  readonly concurrency: string;
  readonly mcpSkills: string;
}

export const emptyDraft: WorkspaceRecordDraft = {
  displayName: "",
  checkoutPath: "",
  issueTrackerType: "github",
  issueTrackerConnectionId: "unbound",
  teams: [],
  organization: "",
  assigneeAllowlist: [],
  trackerBotAllowlist: "",
  priorityFieldId: "",
  linearHistory: false,
  sourceControlType: "none",
  sourceControlConnectionId: "unbound",
  sourceControlBotAllowlist: "",
  worktreeRoot: "",
  worktreeRemote: "",
  worktreeBaseBranch: "",
  worktreeLinkPaths: "",
  worktreeSetup: "",
  worktreeSetupNotNeeded: false,
  worktreeReapAfterMillis: "",
  concurrency: "",
  mcpSkills: "[]",
};

const joined = (values: readonly string[] | undefined, separator = ", ") => values?.join(separator) ?? "";
const setupCommands = (setup: WorktreeSetup | undefined) => (setup === "not-needed" ? [] : setup);
const encodeMcpSkills = Schema.encodeOption(Schema.fromJsonString(Schema.Array(McpSkill)));
const decodeMcpSkills = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(McpSkill)));
const decodeWorkspaceUpdate = Schema.decodeUnknownOption(WorkspaceUpdate);

export const changedFieldCount = (draft: WorkspaceRecordDraft, against: WorkspaceRecordDraft) =>
  Struct.keys(draft).filter((key) => !Equal.equals(draft[key], against[key])).length;

const draftFromRecord = (record: WorkspaceUpdate & { readonly checkoutPath: string }) => {
  const tracker = record.issueTracker;
  const sourceControl = record.sourceControl;
  const worktrees = record.worktrees;
  return {
    displayName: record.displayName,
    checkoutPath: record.checkoutPath,
    issueTrackerType: tracker.type === "linear" ? "linear" : "github",
    issueTrackerConnectionId: tracker.connectionId,
    teams: tracker.teams ?? [],
    organization: tracker.organization ?? "",
    assigneeAllowlist: tracker.assigneeAllowlist ?? [],
    trackerBotAllowlist: joined(tracker.botAllowlist),
    priorityFieldId: tracker.priority?.field.toString() ?? "",
    linearHistory: record.linearHistory,
    sourceControlType: sourceControl?.type === "github" ? "github" : "none",
    sourceControlConnectionId: sourceControl?.connectionId ?? "unbound",
    sourceControlBotAllowlist: joined(sourceControl?.botAllowlist),
    worktreeRoot: worktrees?.root ?? "",
    worktreeRemote: worktrees?.remote ?? "",
    worktreeBaseBranch: worktrees?.baseBranch ?? "",
    worktreeLinkPaths: joined(worktrees?.linkPaths, "\n"),
    worktreeSetup: joined(setupCommands(worktrees?.setup), "\n"),
    worktreeSetupNotNeeded: worktrees?.setup === "not-needed",
    worktreeReapAfterMillis: worktrees?.reapAfterMillis?.toString() ?? "",
    concurrency: record.concurrency?.toString() ?? "",
    mcpSkills: Option.getOrThrow(encodeMcpSkills(record.mcpSkills ?? [])),
  } satisfies WorkspaceRecordDraft;
};

export const seededDraft = (workspace: WorkspaceState): WorkspaceRecordDraft =>
  WorkspaceState.match(workspace, {
    Registered: ({ record }) => draftFromRecord(record),
    Failed: ({ displayName, source }) => ({
      ...emptyDraft,
      displayName: displayName ?? "",
      checkoutPath: source,
    }),
  });

const optional = (value: string) => value.trim() || undefined;
const list = (value: string) => {
  const values = value
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  return values.length > 0 ? values : undefined;
};
const lines = (value: string) => {
  const values = value
    .split("\n")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return values.length > 0 ? values : undefined;
};
const notNeededSetup = (draft: WorkspaceRecordDraft) =>
  draft.worktreeSetupNotNeeded ? ("not-needed" as const) : undefined;
const positiveNumber = (value: string) => {
  if (!value.trim()) return undefined;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : Number.NaN;
};
const priorityFrom = (draft: WorkspaceRecordDraft) => {
  if (!draft.priorityFieldId.trim()) return undefined;
  return { field: positiveNumber(draft.priorityFieldId) };
};
const connectionChecks = [
  {
    unbound: (draft: WorkspaceRecordDraft) => draft.issueTrackerConnectionId === "unbound",
    error: "Choose an issue tracker Connection.",
  },
  {
    unbound: (draft: WorkspaceRecordDraft) =>
      draft.sourceControlType === "github" && draft.sourceControlConnectionId === "unbound",
    error: "Choose a source control Connection.",
  },
] as const;

const missingConnectionError = (draft: WorkspaceRecordDraft) =>
  Arr.findFirst(connectionChecks, (check) => check.unbound(draft)).pipe(Option.map(({ error }) => error));

export const workspaceRecordDraftError = (draft: WorkspaceRecordDraft) =>
  Option.getOrElse(
    missingConnectionError(draft),
    () => "Check the workspace fields. JSON and positive numbers must be valid.",
  );

const connectionsAreBound = (draft: WorkspaceRecordDraft) => Option.isNone(missingConnectionError(draft));

const workspaceUpdateInput = (draft: WorkspaceRecordDraft, mcpSkills: ReadonlyArray<McpSkill>) => {
  const worktrees = {
    root: optional(draft.worktreeRoot),
    remote: optional(draft.worktreeRemote),
    baseBranch: optional(draft.worktreeBaseBranch),
    linkPaths: lines(draft.worktreeLinkPaths),
    setup: lines(draft.worktreeSetup) ?? notNeededSetup(draft),
    reapAfterMillis: positiveNumber(draft.worktreeReapAfterMillis),
  };
  const hasWorktrees = Object.values(worktrees).some((value) => value !== undefined);
  return {
    displayName: draft.displayName,
    issueTracker: {
      type: draft.issueTrackerType,
      connectionId: draft.issueTrackerConnectionId,
      teams: draft.teams.length > 0 ? draft.teams : undefined,
      organization: optional(draft.organization),
      assigneeAllowlist: draft.assigneeAllowlist.length > 0 ? draft.assigneeAllowlist : undefined,
      botAllowlist: list(draft.trackerBotAllowlist),
      priority: priorityFrom(draft),
    },
    sourceControl:
      draft.sourceControlType === "github"
        ? {
            type: "github",
            connectionId: draft.sourceControlConnectionId,
            botAllowlist: list(draft.sourceControlBotAllowlist),
          }
        : undefined,
    mcpSkills,
    linearHistory: draft.linearHistory,
    worktrees: hasWorktrees ? worktrees : undefined,
    concurrency: positiveNumber(draft.concurrency),
  };
};

export const workspaceUpdateFromDraft = (draft: WorkspaceRecordDraft) =>
  connectionsAreBound(draft)
    ? decodeMcpSkills(draft.mcpSkills.trim() || "[]").pipe(
        Option.flatMap((mcpSkills) => decodeWorkspaceUpdate(workspaceUpdateInput(draft, mcpSkills))),
        Option.getOrNull,
      )
    : null;

export const draftAfterSubmission = (
  draft: WorkspaceRecordDraft,
  checkoutPath: string,
  update: WorkspaceUpdate | null,
) => {
  if (!update) return { ...draft, checkoutPath };
  return draftFromRecord({ ...update, checkoutPath });
};

export const workspaceRecordWritable = (workspace: WorkspaceState) =>
  WorkspaceState.guards.Registered(workspace);

export const workspaceIdentity = (workspace: WorkspaceState) =>
  WorkspaceState.match(workspace, {
    Registered: ({ id }) => id,
    Failed: ({ id }) => id ?? null,
  });

export const workspaceKey = (workspace: WorkspaceState) =>
  WorkspaceState.match(workspace, {
    Registered: ({ id }) => id,
    Failed: ({ id, source }) => id ?? source,
  });

export const workspaceStateLabel = (workspace: WorkspaceState) =>
  WorkspaceState.match(workspace, {
    Registered: ({ displayName }) => displayName,
    Failed: ({ displayName, id, source }) => displayName ?? id ?? source,
  });

export const workspaceLabelById = (board: Board, workspace: WorkspaceId) => {
  const state = board.workspaces.get(workspace);
  return state ? workspaceStateLabel(state) : workspace;
};

export interface WorkspaceHealth {
  readonly tone: "ok" | "failed";
  readonly label: string;
  readonly detail: string;
}

export const workspaceHealth = (workspace: WorkspaceState, dangling: boolean): WorkspaceHealth => {
  if (WorkspaceState.guards.Failed(workspace))
    return { tone: "failed", label: "Workspace input failed", detail: workspace.message };
  if (dangling)
    return {
      tone: "failed",
      label: "Connection removed",
      detail: "Establish it again on Connections to start polling.",
    };
  return { tone: "ok", label: "Registered", detail: "Trigger sources read this workspace." };
};
