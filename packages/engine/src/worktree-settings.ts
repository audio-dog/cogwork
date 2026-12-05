import type { WorktreeSetup } from "@cogwork/contracts";

export interface WorktreeSettings {
  readonly root?: string;
  readonly remote?: string;
  readonly baseBranch?: string;
  readonly linkPaths?: ReadonlyArray<string>;
  readonly setup?: WorktreeSetup;
  readonly reapAfterMillis?: number;
}

export const remoteOf = (config?: WorktreeSettings) => config?.remote ?? "origin";

export const baseBranchOf = (config?: WorktreeSettings) => config?.baseBranch ?? "main";

export const linkPathsFor = (config?: WorktreeSettings) => [...new Set(config?.linkPaths ?? [])];

export const setupCommandsOf = (config?: WorktreeSettings) =>
  config?.setup === "not-needed" ? [] : (config?.setup ?? []);

export const worktreeSetupDeclared = (config?: WorktreeSettings) =>
  config?.setup === "not-needed" || setupCommandsOf(config).length > 0 || linkPathsFor(config).length > 0;
