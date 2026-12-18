// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowRightSLine } from "@remixicon/react";
import { useState } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { SettingsRow, useSettingsSearchTarget } from "./settings-prototype-layout";
import {
  cleanupRuleKeys,
  deleteNowTargetId,
  lastRunTargetId,
} from "./settings-prototype-page-worktrees-data";
import { resolveSetting } from "./settings-prototype-resolve";

interface CleanupEntry {
  readonly outcome: "removed" | "kept" | "failed";
  readonly reason: string;
  readonly projectPath: string;
  readonly path: string;
  readonly threadTitle: string;
  readonly size: string | null;
}

export interface CleanupReport {
  readonly finished: string;
  readonly recovered: string;
  readonly entries: ReadonlyArray<CleanupEntry>;
}

export const initialCleanupReport: CleanupReport = {
  finished: "2 hours ago",
  recovered: "1.3 GB",
  entries: [
    {
      outcome: "removed",
      reason: "The pull request is merged.",
      projectPath: "~/sites/cogwork",
      path: "~/.cogwork/worktrees/cogwork/ts-settings-search",
      threadTitle: "Add search to the Settings pages",
      size: "812 MB",
    },
    {
      outcome: "removed",
      reason: "The thread was inactive for 30 days.",
      projectPath: "~/work/billing-api",
      path: "~/.cogwork/worktrees/billing-api/ts-invoice-rounding",
      threadTitle: "Fix the invoice rounding",
      size: "498 MB",
    },
    {
      outcome: "kept",
      reason: "The worktree has uncommitted changes.",
      projectPath: "~/sites/docs-site",
      path: "~/.cogwork/worktrees/docs-site/ts-nav-redesign",
      threadTitle: "Redesign the docs navigation",
      size: "236 MB",
    },
    {
      outcome: "failed",
      reason: "The folder is in use by another process.",
      projectPath: "~/sites/cogwork",
      path: "~/.cogwork/worktrees/cogwork/ts-flaky-test",
      threadTitle: "Find the flaky daemon test",
      size: null,
    },
  ],
};

export const emptyCleanupReport: CleanupReport = { finished: "just now", recovered: "0 B", entries: [] };

const countOf = (report: CleanupReport, outcome: CleanupEntry["outcome"]) =>
  report.entries.filter((entry) => entry.outcome === outcome).length;

function countsSummary(report: CleanupReport) {
  const failed = countOf(report, "failed");
  const counts = `${countOf(report, "removed")} removed, ${countOf(report, "kept")} kept`;
  return failed > 0 ? `${counts}, ${failed} failed` : counts;
}

const failedSentences: ReadonlyArray<{
  readonly applies: (failed: number) => boolean;
  readonly text: (failed: number) => string;
}> = [
  { applies: (failed) => failed === 0, text: () => "" },
  { applies: (failed) => failed === 1, text: () => " 1 item couldn't be removed." },
  { applies: () => true, text: (failed) => ` ${failed} items couldn't be removed.` },
];

function lastRunDescription(report: CleanupReport | null) {
  if (report === null) return "Cleanup hasn't run yet.";
  const failed = countOf(report, "failed");
  const failedSentence = failedSentences.find((sentence) => sentence.applies(failed))?.text(failed) ?? "";
  return `Last run ${report.finished}. ${report.recovered} recovered.${failedSentence}`;
}

function useHasCleanupRule() {
  const { meta } = useSettingsPrototype();
  const levels = [null, ...meta.projects.map((project) => project.id)];
  return levels.some((projectId) =>
    cleanupRuleKeys.some((key) => {
      const { value } = resolveSetting(meta.files, key, projectId);
      return value !== null && value !== false;
    }),
  );
}

export function DeleteNowRow({ report, onRun }: { report: CleanupReport | null; onRun: () => void }) {
  const hasRules = useHasCleanupRule();
  return (
    <SettingsRow
      id={deleteNowTargetId}
      title="Delete now"
      description={hasRules ? lastRunDescription(report) : "Turn on a cleanup rule to use this."}
      control={
        <Button variant="outline" size="sm" disabled={!hasRules} onClick={onRun}>
          Delete now
        </Button>
      }
    />
  );
}

function CleanupResult({ entry }: { entry: CleanupEntry }) {
  return (
    <SettingsRow
      title={<span className="wrap-anywhere select-text">{entry.path.split("/").findLast(Boolean)}</span>}
      description={
        <span className="block space-y-2 wrap-anywhere select-text">
          <span className={cn("block", entry.outcome === "failed" && "text-destructive")}>
            {entry.reason}
          </span>
          <span className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 border-l border-border/60 pl-3">
            <span>Project</span>
            <code className="text-foreground/80">{entry.projectPath}</code>
            <span>Folder</span>
            <code className="text-foreground/80">{entry.path}</code>
            <span>Thread</span>
            <span>{entry.threadTitle}</span>
          </span>
        </span>
      }
      control={
        entry.size !== null && entry.outcome !== "failed" ? (
          <span className="text-xs text-muted-foreground">{entry.size}</span>
        ) : null
      }
    />
  );
}

export function LastRunFold({ report }: { report: CleanupReport | null }) {
  const { state } = useSettingsPrototype();
  const targetRef = useSettingsSearchTarget<HTMLDivElement>(lastRunTargetId);
  const [open, setOpen] = useState(false);
  const [seenJumpTargetId, setSeenJumpTargetId] = useState<string | null>(null);
  if (seenJumpTargetId !== state.jumpTargetId) {
    setSeenJumpTargetId(state.jumpTargetId);
    if (state.jumpTargetId === lastRunTargetId) setOpen(true);
  }
  if (report === null) return null;
  return (
    <div id={lastRunTargetId} ref={targetRef} tabIndex={-1} className="outline-none">
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="flex flex-wrap items-center gap-x-4 px-3 sm:px-4">
          <CollapsibleTrigger className="flex min-h-11 min-w-0 flex-1 basis-40 items-center gap-2 rounded-md py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
            <RiArrowRightSLine
              aria-hidden
              className={cn(
                "size-4 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none",
                open && "rotate-90",
              )}
            />
            <span className="shrink-0 text-sm font-medium">Last run</span>
            <span className="min-w-0 truncate text-xs text-muted-foreground">{countsSummary(report)}</span>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <div className="border-t border-border/50 *:not-first:border-t *:not-first:border-border/50 [&_[data-slot=settings-row]]:rounded-none">
            {report.entries.map((entry) => (
              <CleanupResult key={entry.path} entry={entry} />
            ))}
            {report.entries.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-muted-foreground sm:px-4">Nothing needed cleanup.</p>
            ) : null}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
