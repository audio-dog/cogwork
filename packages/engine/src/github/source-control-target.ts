import type { ConnectionBindingId, PrBaseDivergence } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { IssueTrackerError } from "../issue-tracker/issue-tracker";
import type { WorkspaceIssueTrackerBinding } from "../projector";
import { type GitHubRepoRef, type RawPull, repoRefFromRepository } from "./client";

export interface BotWakeMode {
  readonly acceptsAnyComment: boolean;
}

export type BotAllowlist = ReadonlyMap<string, BotWakeMode>;

export interface GitHubTargetConfig extends GitHubRepoRef {
  readonly botAllowlist: BotAllowlist;
}

const botAllowlistEntry = (entry: string): readonly [string, BotWakeMode] => {
  const acceptsAnyComment = entry.endsWith(":any");
  const login = acceptsAnyComment ? entry.slice(0, -4) : entry;
  return [login, { acceptsAnyComment }];
};

export const botAllowlistFrom = (entries: ReadonlyArray<string>) => new Map(entries.map(botAllowlistEntry));

const targetFromRepo = (
  repo: string,
  connectionId: ConnectionBindingId,
  botAllowlist: ReadonlyArray<string> | undefined,
) =>
  Option.fromNullishOr(repoRefFromRepository(repo)).pipe(
    Option.map((repository): GitHubTargetConfig => ({
      ...repository,
      connectionId: connectionId === "unbound" ? undefined : connectionId,
      botAllowlist: botAllowlistFrom(botAllowlist ?? []),
    })),
  );

export const sourceControlTargetFor = (
  workspace: WorkspaceIssueTrackerBinding,
): GitHubTargetConfig | null => {
  const binding = workspace.config.sourceControl ?? workspace.config.issueTracker;
  return binding.type === "github" && workspace.repository
    ? Option.getOrNull(targetFromRepo(workspace.repository, binding.connectionId, binding.botAllowlist))
    : null;
};

const missingSourceControlTarget = () =>
  new IssueTrackerError({
    reason: "unavailable",
    retryable: false,
    message: "GitHub source control target is not configured",
  });

export const sourceControlTarget = (workspace: WorkspaceIssueTrackerBinding) =>
  Effect.fromNullishOr(sourceControlTargetFor(workspace)).pipe(Effect.mapError(missingSourceControlTarget));

export const headAndBaseRevision = (condition: string, pull: RawPull) =>
  `${condition}:${pull.headSha}:${pull.baseSha ?? "unknown"}`;

export const baseDivergenceOf = (mergeableState: string | null): PrBaseDivergence => {
  if (mergeableState === "dirty") return "conflict";
  if (mergeableState === "behind") return "clean";
  return "none";
};
