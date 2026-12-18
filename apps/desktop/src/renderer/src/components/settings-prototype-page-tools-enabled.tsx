// PROTOTYPE — throwaway (#1739).
import { Switch } from "@cogwork/ui/components/switch";
import { createContext, use } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { SettingResetButton } from "./settings-prototype-layout";
import { settingsWords } from "./settings-prototype-words";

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
  const valuesFromNearest: ReadonlyArray<boolean | undefined> = [
    projectId === null ? undefined : values.projects[projectId]?.[name],
    projectId !== null && level.hasProjectFile ? projectFileValues[projectId]?.[name] : undefined,
    values.machine[name],
  ];
  return { value: valuesFromNearest.find((value) => value !== undefined) ?? enabledByDefault };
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

export function McpEnabledReset({ name }: { name: string }) {
  const level = useMcpEnabledLevel();
  const enabled = useMcpEnabled(name);
  if (!enabled.isSetAtLevel) return null;
  return (
    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
      <SettingResetButton
        ariaLabel={settingsWords.reset.ariaLabel(`Use ${name}`)}
        tooltip={level.projectId === null ? settingsWords.reset.machine : settingsWords.reset.project}
        onClick={enabled.reset}
      />
    </span>
  );
}

export function McpEnabledSwitch({ name }: { name: string }) {
  const enabled = useMcpEnabled(name);
  return <Switch checked={enabled.value} onCheckedChange={enabled.set} aria-label={`Use ${name}`} />;
}
