// PROTOTYPE — throwaway (#1739).
import { Alert, AlertDescription, AlertTitle } from "@cogwork/ui/components/alert";
import { Button } from "@cogwork/ui/components/button";
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@cogwork/ui/components/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiAlertLine, RiBracesLine, RiErrorWarningLine } from "@remixicon/react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { settingsFilePath } from "./settings-prototype-data";
import { findDefinition, settingRowId, type SettingsPageId } from "./settings-prototype-definitions";
import { settingsPages } from "./settings-prototype-pages";
import {
  levelProblems,
  type SettingsFileRef,
  settingsFileRefId,
  type SettingsProblem,
} from "./settings-prototype-resolve";

const rowPageOf = (problem: SettingsProblem) =>
  problem.key === null ? undefined : findDefinition(problem.key)?.page;

function groupByFile(problems: ReadonlyArray<SettingsProblem>) {
  const fileIds = [...new Set(problems.map((problem) => settingsFileRefId(problem.file)))];
  return fileIds.map((fileId) => {
    const ofFile = problems.filter((problem) => settingsFileRefId(problem.file) === fileId);
    return { fileId, file: ofFile[0].file, problems: ofFile };
  });
}

export function useSelectionProblems() {
  const { meta, state } = useSettingsPrototype();
  return levelProblems(meta.files, state.selectedProjectId);
}

export function OpenSettingsFileButton({ file }: { file: SettingsFileRef }) {
  const { actions, meta } = useSettingsPrototype();
  const label = meta.words.openFile(settingsFilePath(file));
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={label}
            onClick={() => actions.openFile(file)}
          />
        }
      >
        <RiBracesLine aria-hidden />
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

function ParseProblemLine({ problem }: { problem: SettingsProblem }) {
  const { meta } = useSettingsPrototype();
  return (
    <li>
      {meta.words.problem.parseError(settingsFilePath(problem.file), problem.line)} {problem.message}.{" "}
      {meta.words.problem.lastGoodValues}
    </li>
  );
}

function EntryProblemLine({ problem }: { problem: SettingsProblem }) {
  const { actions, meta } = useSettingsPrototype();
  const page = rowPageOf(problem);
  const key = problem.key ?? "";
  return (
    <li className="flex flex-wrap items-baseline gap-x-1.5">
      <code className="font-mono text-xs">{key}</code>
      <span>
        {meta.words.problem.kind[problem.kind]}. {problem.message}
      </span>
      {page ? (
        <Button
          variant="link"
          size="xs"
          className="h-auto p-0"
          onClick={() => actions.jumpTo(page, settingRowId(key))}
        >
          {meta.words.problem.showRow}
        </Button>
      ) : null}
    </li>
  );
}

export function ProblemFileGroups({ problems }: { problems: ReadonlyArray<SettingsProblem> }) {
  const { meta } = useSettingsPrototype();
  return (
    <div className="flex flex-col gap-3">
      {groupByFile(problems).map((group) => (
        <div key={group.fileId} className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm font-medium text-foreground">
              {meta.words.file[group.file.kind]}{" "}
              <span className="font-mono text-xs font-normal text-muted-foreground">
                {settingsFilePath(group.file)}
              </span>
            </p>
            <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
              {group.problems.map((problem) =>
                problem.kind === "parse" ? (
                  <ParseProblemLine key={problem.id} problem={problem} />
                ) : (
                  <EntryProblemLine key={problem.id} problem={problem} />
                ),
              )}
            </ul>
          </div>
          <OpenSettingsFileButton file={group.file} />
        </div>
      ))}
    </div>
  );
}

export function ProblemsBanner() {
  const { meta, state } = useSettingsPrototype();
  if (state.problemVariant !== "A" || state.showsProblemsPage || meta.problems.length === 0) return null;
  return (
    <Alert variant="warning">
      <RiAlertLine />
      <AlertTitle>{meta.words.problem.count(meta.problems.length)}</AlertTitle>
      <AlertDescription className="pt-1">
        <ProblemFileGroups problems={meta.problems} />
      </AlertDescription>
    </Alert>
  );
}

export function RowProblemStatus({ problems }: { problems: ReadonlyArray<SettingsProblem> }) {
  const { state } = useSettingsPrototype();
  if (state.problemVariant === "B" || problems.length === 0) return null;
  return (
    <ul className="flex flex-col gap-0.5 text-warning">
      {problems.map((problem) => (
        <li key={problem.id}>
          <span className="font-mono">{settingsFilePath(problem.file)}</span> {problem.message}
        </li>
      ))}
    </ul>
  );
}

export function RowProblemMark({ problems }: { problems: ReadonlyArray<SettingsProblem> }) {
  const { meta, state } = useSettingsPrototype();
  if (state.problemVariant !== "B" || problems.length === 0) return null;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            tabIndex={0}
            role="img"
            aria-label={meta.words.problem.count(problems.length)}
            className="inline-flex size-5 shrink-0 items-center justify-center rounded-md text-warning outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        }
      >
        <RiErrorWarningLine className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent side="top" className="flex-col items-start">
        {problems.map((problem) => (
          <span key={problem.id}>
            {settingsFilePath(problem.file)}: {problem.message}
          </span>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

export function NavProblemCount({ page }: { page: SettingsPageId }) {
  const { meta, state } = useSettingsPrototype();
  if (state.problemVariant !== "B") return null;
  const projectId = settingsPages[page].hasProjectSelector ? state.selectedProjectId : null;
  const count = new Set(
    levelProblems(meta.files, projectId)
      .filter((problem) => rowPageOf(problem) === page)
      .map((problem) => problem.key),
  ).size;
  if (count === 0) return null;
  return (
    <SidebarMenuBadge aria-label={meta.words.problem.count(count)} className="text-warning">
      {count}
    </SidebarMenuBadge>
  );
}

export function SidebarFileProblems() {
  const { actions, meta, state } = useSettingsPrototype();
  const problems = useSelectionProblems().filter((problem) => rowPageOf(problem) === undefined);
  if (state.problemVariant !== "B" || problems.length === 0) return null;
  return (
    <SidebarMenu>
      {groupByFile(problems).map((group) => (
        <SidebarMenuItem key={group.fileId}>
          <Tooltip>
            <TooltipTrigger
              render={
                <SidebarMenuButton
                  size="sm"
                  className="h-auto min-h-7 text-warning"
                  onClick={() => actions.openFile(group.file)}
                />
              }
            >
              <RiErrorWarningLine />
              <span className="truncate font-mono">{settingsFilePath(group.file)}</span>
              <span className="ms-auto shrink-0 tabular-nums">{group.problems.length}</span>
            </TooltipTrigger>
            <TooltipContent side="right" className="flex-col items-start">
              {group.problems.map((problem) => (
                <span key={problem.id}>
                  {problem.key ?? `Line ${problem.line}`}: {problem.message}
                </span>
              ))}
              <span>{meta.words.openFile(settingsFilePath(group.file))}</span>
            </TooltipContent>
          </Tooltip>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

export function NavProblemsEntry() {
  const { actions, meta, state } = useSettingsPrototype();
  const count = useSelectionProblems().length;
  if (state.problemVariant !== "C" || count === 0) return null;
  return (
    <SidebarGroup>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            aria-current={state.showsProblemsPage ? "page" : undefined}
            isActive={state.showsProblemsPage}
            className="text-warning"
            onClick={actions.openProblemsPage}
          >
            <RiErrorWarningLine />
            <span className="truncate">{meta.words.problem.heading}</span>
          </SidebarMenuButton>
          <SidebarMenuBadge className="text-warning">{count}</SidebarMenuBadge>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  );
}
