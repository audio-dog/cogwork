// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiCheckLine, RiFolderLine, RiMacbookLine, RiStackLine } from "@remixicon/react";

import { useSetting, useSettingsPrototype } from "./settings-prototype-context";
import { settingsFilePath } from "./settings-prototype-data";
import { formatSettingValue, type SettingDefinition } from "./settings-prototype-definitions";
import {
  type ProjectOverride,
  projectOverridesOf,
  type ResolvedSetting,
  type SettingLayer,
} from "./settings-prototype-resolve";
import { summaryOf } from "./settings-prototype-words";

const markTones: ReadonlyArray<{
  readonly applies: (setting: ResolvedSetting) => boolean;
  readonly className: string;
}> = [
  { applies: (setting) => setting.problems.length > 0, className: "text-warning" },
  { applies: (setting) => setting.source === "project", className: "text-primary" },
];

const layerValueTones: ReadonlyArray<{
  readonly applies: (layer: SettingLayer) => boolean;
  readonly className: string;
}> = [
  { applies: (layer) => layer.effective, className: "text-foreground" },
  { applies: (layer) => layer.set, className: "text-muted-foreground" },
  { applies: () => true, className: "text-muted-foreground/60" },
];

function ChainLayer({ definition, layer }: { definition: SettingDefinition; layer: SettingLayer }) {
  const { meta } = useSettingsPrototype();
  return (
    <li
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-md px-2 py-1",
        layer.effective && "bg-foreground/[0.06]",
      )}
    >
      <span
        className={cn(
          "min-w-0 truncate",
          layer.effective ? "font-medium text-foreground" : "text-muted-foreground",
        )}
      >
        {meta.words.source[layer.source]}
      </span>
      <span
        className={cn(
          "flex items-center gap-1.5 tabular-nums",
          layerValueTones.find((tone) => tone.applies(layer))?.className,
        )}
      >
        <span className="max-w-32 truncate">
          {layer.set ? formatSettingValue(definition, layer.value) : meta.words.inherits}
        </span>
        {layer.effective ? (
          <RiCheckLine aria-hidden className="size-3.5 shrink-0 text-primary" />
        ) : (
          <span aria-hidden className="size-3.5 shrink-0" />
        )}
      </span>
    </li>
  );
}

function ChainHeading() {
  const { meta, state } = useSettingsPrototype();
  const project = state.levelProjectId === null ? null : meta.selectedProject;
  const Icon = project ? RiFolderLine : RiMacbookLine;
  return (
    <h4 className="flex items-center gap-1.5 pb-1.5 text-xs font-medium text-muted-foreground">
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="min-w-0 truncate">{project?.name ?? meta.words.machineName}</span>
    </h4>
  );
}

function ChainProblems({ setting }: { setting: ResolvedSetting }) {
  if (setting.problems.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1 border-t border-border/60 px-2 pt-2 text-xs text-warning">
      {setting.problems.map((problem) => (
        <li key={problem.id}>
          <span className="font-medium">{settingsFilePath(problem.file)}</span> {problem.message}
        </li>
      ))}
    </ul>
  );
}

function OverridingProjects({
  definition,
  overrides,
}: {
  definition: SettingDefinition;
  overrides: ReadonlyArray<ProjectOverride>;
}) {
  const { actions, meta } = useSettingsPrototype();
  if (overrides.length === 0) return null;
  const resettable = overrides
    .filter((override) => override.source === "project")
    .map((override) => override.projectId);
  return (
    <div className="mt-2 border-t border-border/60 pt-2">
      <div className="flex items-center justify-between gap-3 px-2 text-xs text-muted-foreground">
        <span>{meta.words.overrides.heading}</span>
        {resettable.length > 0 ? (
          <Button
            variant="link"
            size="xs"
            className="h-auto p-0"
            onClick={() => actions.resetProjectOverrides(definition.key, resettable)}
          >
            {resettable.length === 1 ? meta.words.overrides.resetOne : meta.words.overrides.resetAll}
          </Button>
        ) : null}
      </div>
      <ul className="mt-0.5 text-sm">
        {overrides.map((override) => (
          <li
            key={override.projectId}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-2 py-1"
          >
            <span className="flex min-w-0 flex-col items-start">
              <Button
                variant="link"
                size="sm"
                className="h-auto max-w-full min-w-0 justify-start p-0"
                onClick={() => actions.selectProject(override.projectId)}
              >
                <span className="truncate">
                  {meta.projects.find((project) => project.id === override.projectId)?.name}
                </span>
              </Button>
              {override.source === "projectFile" ? (
                <span className="max-w-full truncate text-xs text-muted-foreground">
                  {meta.words.source.projectFile}
                </span>
              ) : null}
            </span>
            <span className="max-w-32 truncate text-muted-foreground tabular-nums">
              {formatSettingValue(definition, override.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SettingSourceMark({ settingKey }: { settingKey: string }) {
  const { meta, state } = useSettingsPrototype();
  const setting = useSetting(settingKey);
  const overrides =
    state.levelProjectId === null && setting.definition.projectCanOverride
      ? projectOverridesOf(
          meta.files,
          settingKey,
          meta.projects.map((project) => project.id),
        )
      : [];
  const summary = meta.words.summary[summaryOf(setting.source, state.levelProjectId)];
  const overrideSummary =
    overrides.length > 0 ? `${summary} · ${meta.words.overrides.count(overrides.length)}` : summary;
  const explainsNothingNew =
    state.levelProjectId === null && overrides.length === 0 && setting.problems.length === 0;
  return (
    <span
      className={cn(
        "inline-flex h-5 w-5 shrink-0 items-center justify-center",
        explainsNothingNew &&
          "opacity-0 group-hover/settings-row:opacity-100 has-focus-visible:opacity-100 has-data-popup-open:opacity-100",
      )}
    >
      <Popover>
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                render={
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    className="size-5 text-muted-foreground"
                    aria-label={meta.words.markAriaLabel(overrideSummary)}
                  />
                }
              />
            }
          >
            <RiStackLine className={cn("size-3", markTones.find((tone) => tone.applies(setting))?.className)} />
          </TooltipTrigger>
          <TooltipContent side="top">{overrideSummary}</TooltipContent>
        </Tooltip>
        <PopoverContent align="start" className="w-80 gap-0 p-0">
          <section className="px-3 py-2.5">
            <ChainHeading />
            <ol className="text-sm">
              {setting.chain.map((layer) => (
                <ChainLayer key={layer.source} definition={setting.definition} layer={layer} />
              ))}
            </ol>
            <ChainProblems setting={setting} />
            <OverridingProjects definition={setting.definition} overrides={overrides} />
          </section>
        </PopoverContent>
      </Popover>
    </span>
  );
}
