// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const archivedThreadsTargetId = "archived-threads";

export const archiveSections: ReadonlyArray<SettingsSectionLayout> = [
  {
    id: "archive",
    title: "Archived threads",
    customTargets: [
      {
        id: archivedThreadsTargetId,
        title: "Archived threads",
        searchTerms: "archive archived threads unarchive delete restore",
      },
    ],
  },
];

export const archiveDefinitions: ReadonlyArray<SettingDefinition> = [];

export interface ArchivedThread {
  readonly id: string;
  readonly projectId: string;
  readonly title: string;
  readonly archived: string;
  readonly created: string;
  readonly lastThreadOfWorktree: string | null;
}

export const archivedThreads: ReadonlyArray<ArchivedThread> = [
  {
    id: "thr_01",
    projectId: "prj_cogwork",
    title: "Move the Control store schema to drizzle-kit",
    archived: "2 hours ago",
    created: "3 days ago",
    lastThreadOfWorktree: "worktrees/cogwork/control-store-drizzle",
  },
  {
    id: "thr_02",
    projectId: "prj_cogwork",
    title: "Fix the flaky Scenario for the Review tab",
    archived: "yesterday",
    created: "5 days ago",
    lastThreadOfWorktree: null,
  },
  {
    id: "thr_03",
    projectId: "prj_cogwork",
    title: "Why does the daemon restart on wake?",
    archived: "4 days ago",
    created: "2 weeks ago",
    lastThreadOfWorktree: null,
  },
  {
    id: "thr_04",
    projectId: "prj_billing",
    title: "Add idempotency keys to the invoice endpoint",
    archived: "3 days ago",
    created: "last week",
    lastThreadOfWorktree: "worktrees/billing-api/idempotency-keys",
  },
  {
    id: "thr_05",
    projectId: "prj_billing",
    title: "Upgrade the Postgres driver",
    archived: "last month",
    created: "2 months ago",
    lastThreadOfWorktree: null,
  },
];
