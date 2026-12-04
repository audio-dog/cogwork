export interface WorktreeSettings {
  readonly root?: string;
  readonly remote?: string;
  readonly baseBranch?: string;
  readonly linkPaths?: ReadonlyArray<string>;
  readonly setup?: ReadonlyArray<string>;
  readonly reapAfterMillis?: number;
}

export const remoteOf = (config?: WorktreeSettings) => config?.remote ?? "origin";

export const baseBranchOf = (config?: WorktreeSettings) => config?.baseBranch ?? "main";

export const linkPathsFor = (config?: WorktreeSettings) => [...new Set(config?.linkPaths ?? [])];

export const declaresSetup = (config?: WorktreeSettings) =>
  Boolean(config?.setup?.length || config?.linkPaths?.length);
