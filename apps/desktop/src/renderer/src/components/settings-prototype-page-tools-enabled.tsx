// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { Switch } from "@cogwork/ui/components/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiCheckLine, RiFolderLine, RiMacbookLine, RiStackLine } from "@remixicon/react";
import { createContext, use } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { SettingResetButton } from "./settings-prototype-layout";
import type { SettingLayer, SettingSource } from "./settings-prototype-resolve";
import { summaryOf } from "./settings-prototype-words";

type ValuesByServer = Readonly<Record<string, boolean>>;

export interface McpEnabledValues {
  readonly machine: ValuesByServer;
  readonly projects: Readonly<Record<string, ValuesByServer>>;
}

export const initialMcpEnabledValues: McpEnabledValues = {
  machine: { postgres: false },
  projects: { prj_docs: { playwright: false }, prj_billing: { postgres: true } },
};

const projectFileValues: Readonly<Record<string, ValuesByServer>> = { prj_cogwork: { sentry: false } };

const enabledByDefault = true;

interface LevelFacts {
  readonly projectId: string | null;
  readonly hasProjectFile: boolean;
}

export function resolveMcpEnabled(values: McpEnabledValues, name: string, level: LevelFacts) {
  const projectId = level.projectId;
  const rawLayers: ReadonlyArray<{ readonly source: SettingSource; readonly raw: boolean | undefined }> = [
    ...(projectId === null ? [] : [{ source: "project" as const, raw: values.projects[projectId]?.[name] }]),
    ...(projectId !== null && level.hasProjectFile
      ? [{ source: "projectFile" as const, raw: projectFileValues[projectId]?.[name] }]
      : []),
    { source: "machine", raw: values.machine[name] },
    { source: "default", raw: enabledByDefault },
  ];
  const effectiveIndex = rawLayers.findIndex((layer) => layer.raw !== undefined);
  const chain: ReadonlyArray<SettingLayer> = rawLayers.map((layer, index) => ({
    source: layer.source,
    set: layer.raw !== undefined,
    value: layer.raw ?? enabledByDefault,
    effective: index === effectiveIndex,
  }));
  const effective = chain[effectiveIndex];
  return { value: effective.value === true, source: effective.source, chain };
}

export function setMcpEnabled(
  values: McpEnabledValues,
  projectId: string | null,
  name: string,
  value: boolean | undefined,
): McpEnabledValues {
  const current = projectId === null ? values.machine : (values.projects[projectId] ?? {});
  const without = Object.fromEntries(Object.entries(current).filter(([key]) => key !== name));
  const next = value === undefined ? without : { ...without, [name]: value };
  if (projectId === null) return { ...values, machine: next };
  return { ...values, projects: { ...values.projects, [projectId]: next } };
}

export interface McpEnabledStore {
  readonly values: McpEnabledValues;
  readonly change: (projectId: string | null, name: string, value: boolean | undefined) => void;
}

export const McpEnabledContext = createContext<McpEnabledStore | null>(null);

function useMcpEnabledStore() {
  const store = use(McpEnabledContext);
  if (!store) throw new Error("useMcpEnabled needs a McpEnabledContext");
  return store;
}

export function useMcpEnabledLevel(): LevelFacts {
  const { meta, state } = useSettingsPrototype();
  const projectId = state.levelProjectId;
  return { projectId, hasProjectFile: projectId !== null && meta.files.projectFiles[projectId] != null };
}

export function useMcpEnabled(name: string) {
  const store = useMcpEnabledStore();
  const level = useMcpEnabledLevel();
  const writable = level.projectId === null ? store.values.machine : store.values.projects[level.projectId];
  return {
    ...resolveMcpEnabled(store.values, name, level),
    isSetAtLevel: writable?.[name] !== undefined,
    set: (value: boolean) => store.change(level.projectId, name, value),
    reset: () => store.change(level.projectId, name, undefined),
  };
}

const formatEnabled = (value: unknown) => (value === true ? "On" : "Off");

function ChainLayer({ layer }: { layer: SettingLayer }) {
  const { meta } = useSettingsPrototype();
  return (
    <li
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-md px-2 py-1",
        layer.effective && "bg-foreground/[0.06]",
      )}
    >
      <span className={cn("min-w-0 truncate", layer.effective ? "font-medium text-foreground" : "text-muted-foreground")}>
        {meta.words.source[layer.source]}
      </span>
      <span
        className={cn(
          "flex items-center gap-1.5 tabular-nums",
          layer.effective ? "text-foreground" : "text-muted-foreground",
          !layer.set && "text-muted-foreground/60",
        )}
      >
        <span className="max-w-32 truncate">{layer.set ? formatEnabled(layer.value) : meta.words.inherits}</span>
        {layer.effective ? (
          <RiCheckLine aria-hidden className="size-3.5 shrink-0 text-primary" />
        ) : (
          <span aria-hidden className="size-3.5 shrink-0" />
        )}
      </span>
    </li>
  );
}

interface McpEnabledOverride {
  readonly projectId: string;
  readonly source: SettingSource;
  readonly value: boolean;
}

function useMcpEnabledOverrides(name: string): ReadonlyArray<McpEnabledOverride> {
  const { meta } = useSettingsPrototype();
  const store = useMcpEnabledStore();
  const level = useMcpEnabledLevel();
  if (level.projectId !== null) return [];
  return meta.projects
    .map((project) => {
      const hasProjectFile = meta.files.projectFiles[project.id] != null;
      const resolved = resolveMcpEnabled(store.values, name, { projectId: project.id, hasProjectFile });
      return { projectId: project.id, source: resolved.source, value: resolved.value };
    })
    .filter((override) => override.source === "project" || override.source === "projectFile");
}

function OverridingProjects({ name, overrides }: { name: string; overrides: ReadonlyArray<McpEnabledOverride> }) {
  const { actions, meta } = useSettingsPrototype();
  const store = useMcpEnabledStore();
  if (overrides.length === 0) return null;
  const resettable = overrides.filter((override) => override.source === "project");
  return (
    <div className="mt-2 border-t border-border/60 pt-2">
      <div className="flex items-center justify-between gap-3 px-2 text-xs text-muted-foreground">
        <span>{meta.words.overrides.heading}</span>
        {resettable.length > 0 ? (
          <Button
            variant="link"
            size="xs"
            className="h-auto p-0"
            onClick={() => resettable.forEach((override) => store.change(override.projectId, name, undefined))}
          >
            {resettable.length === 1 ? meta.words.overrides.resetOne : meta.words.overrides.resetAll}
          </Button>
        ) : null}
      </div>
      <ul className="mt-0.5 text-sm">
        {overrides.map((override) => (
          <li key={override.projectId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-2 py-1">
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
              {formatEnabled(override.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function McpEnabledSourceMark({ name }: { name: string }) {
  const { meta } = useSettingsPrototype();
  const level = useMcpEnabledLevel();
  const enabled = useMcpEnabled(name);
  const overrides = useMcpEnabledOverrides(name);
  const project = level.projectId === null ? null : meta.selectedProject;
  const summary = meta.words.summary[summaryOf(enabled.source, level.projectId)];
  const overrideSummary =
    overrides.length > 0 ? `${summary} · ${meta.words.overrides.count(overrides.length)}` : summary;
  const explainsNothingNew = level.projectId === null && overrides.length === 0;
  const HeadingIcon = project ? RiFolderLine : RiMacbookLine;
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
            <RiStackLine className={cn("size-3", enabled.source === "project" && "text-primary")} />
          </TooltipTrigger>
          <TooltipContent side="top">{overrideSummary}</TooltipContent>
        </Tooltip>
        <PopoverContent align="start" className="w-80 gap-0 p-0">
          <section className="px-3 py-2.5">
            <h4 className="flex items-center gap-1.5 pb-1.5 text-xs font-medium text-muted-foreground">
              <HeadingIcon aria-hidden className="size-3.5 shrink-0" />
              <span className="min-w-0 truncate">{project?.name ?? meta.words.machineName}</span>
            </h4>
            <ol className="text-sm">
              {enabled.chain.map((layer) => (
                <ChainLayer key={layer.source} layer={layer} />
              ))}
            </ol>
            <OverridingProjects name={name} overrides={overrides} />
          </section>
        </PopoverContent>
      </Popover>
    </span>
  );
}

export function McpEnabledReset({ name }: { name: string }) {
  const { meta } = useSettingsPrototype();
  const level = useMcpEnabledLevel();
  const enabled = useMcpEnabled(name);
  if (!enabled.isSetAtLevel) return null;
  return (
    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
      <SettingResetButton
        ariaLabel={meta.words.reset.ariaLabel(`Use ${name}`)}
        tooltip={level.projectId === null ? meta.words.reset.machine : meta.words.reset.project}
        onClick={enabled.reset}
      />
    </span>
  );
}

export function McpEnabledSwitch({ name }: { name: string }) {
  const enabled = useMcpEnabled(name);
  return <Switch checked={enabled.value} onCheckedChange={enabled.set} aria-label={`Use ${name}`} />;
}
