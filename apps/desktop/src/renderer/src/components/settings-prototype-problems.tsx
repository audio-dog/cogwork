// PROTOTYPE — throwaway (#1739).
import { Alert, AlertDescription, AlertTitle } from "@cogwork/ui/components/alert";
import { Button } from "@cogwork/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiAlertLine, RiBracesLine } from "@remixicon/react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { settingsFilePath } from "./settings-prototype-data";
import { findDefinition, settingRowId } from "./settings-prototype-definitions";
import { type SettingsFileRef, settingsFileRefId, type SettingsProblem } from "./settings-prototype-resolve";
import { settingsWords } from "./settings-prototype-words";

const rowPageOf = (problem: SettingsProblem) =>
  problem.key === null ? undefined : findDefinition(problem.key)?.page;

function fileGroup(problems: ReadonlyArray<SettingsProblem>, fileId: string) {
  const ofFile = problems.filter((problem) => settingsFileRefId(problem.file) === fileId);
  return { fileId, file: ofFile[0].file, problems: ofFile };
}

function groupByFile(problems: ReadonlyArray<SettingsProblem>) {
  const fileIds = [...new Set(problems.map((problem) => settingsFileRefId(problem.file)))];
  return fileIds.map((fileId) => fileGroup(problems, fileId));
}

export function OpenSettingsFileButton({ file }: { file: SettingsFileRef }) {
  const { actions } = useSettingsPrototype();
  const label = settingsWords.openFile(settingsFilePath(file));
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
  return (
    <li>
      {settingsWords.problem.parseError(settingsFilePath(problem.file), problem.line)} {problem.message}.{" "}
      {settingsWords.problem.lastGoodValues}
    </li>
  );
}

function EntryProblemLine({ problem }: { problem: SettingsProblem }) {
  const { actions } = useSettingsPrototype();
  const page = rowPageOf(problem);
  const key = problem.key ?? "";
  return (
    <li className="flex flex-wrap items-baseline gap-x-1.5">
      <code className="font-mono text-xs">{key}</code>
      <span>
        {settingsWords.problem.kind[problem.kind]}. {problem.message}
      </span>
      {page ? (
        <Button
          variant="link"
          size="xs"
          className="h-auto p-0"
          onClick={() => actions.jumpTo(page, settingRowId(key))}
        >
          {settingsWords.problem.showRow}
        </Button>
      ) : null}
    </li>
  );
}

function ProblemFileGroups({ problems }: { problems: ReadonlyArray<SettingsProblem> }) {
  return (
    <div className="flex flex-col gap-3">
      {groupByFile(problems).map((group) => (
        <div key={group.fileId} className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm font-medium text-foreground">
              {settingsWords.file[group.file.kind]}{" "}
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
  const { meta } = useSettingsPrototype();
  if (meta.problems.length === 0) return null;
  return (
    <Alert variant="warning">
      <RiAlertLine />
      <AlertTitle>{settingsWords.problem.count(meta.problems.length)}</AlertTitle>
      <AlertDescription className="pt-1">
        <ProblemFileGroups problems={meta.problems} />
      </AlertDescription>
    </Alert>
  );
}

export function RowProblemStatus({ problems }: { problems: ReadonlyArray<SettingsProblem> }) {
  if (problems.length === 0) return null;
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
