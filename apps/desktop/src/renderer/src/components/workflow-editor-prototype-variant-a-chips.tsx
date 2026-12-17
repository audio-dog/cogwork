// PROTOTYPE — throwaway. The chips of the agent in the footer of the composer of variant A of the
// Workflow editor (wayfinder ticket #1536): the model picker and the Permission chip of the chat
// composer, on the settings of the Workflow document, and plan mode. Delete this file with the
// other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { cn } from "@cogwork/ui/lib/utils";
import { RiListCheck3 } from "@remixicon/react";
import type { ReactNode } from "react";

import type { Effort } from "../store/layout-prototype-chat";
import { ModelPicker, PermissionChip } from "./layout-prototype-composer-model";
import { type ModelSettings, ModelSettingsContext } from "./layout-prototype-composer-model-context";
import { harnesses, harnessOf } from "./workflow-editor-prototype-catalog";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { WorkflowView } from "./workflow-editor-prototype-document-read";
import { DiagnosticMark, markedClassName } from "./workflow-editor-prototype-variant-a-diagnostic";
import { useDiagnosticsAt, useMarkTarget, useSettingWrites } from "./workflow-editor-prototype-variant-a-ui";

/**
 * The defaults that apply when the document has no value. The real ones are settings (WM-28). The
 * Harness and the place of the work are a guess. Full access is the default Permission mode of a
 * thread (SP-01 of the sandbox and permission grill).
 */
export const settingsDefaults = {
  harness: "claude",
  permissionMode: "full-access",
  worksIn: "worktree",
} as const;

export const chipClassName = "min-w-0 shrink data-popup-open:bg-muted";
export const quietChipClassName = "font-normal text-muted-foreground";

const efforts: ReadonlyArray<Effort> = ["low", "medium", "high", "max"];

/** WM-20: the effort is one of the model options of the document. With no value it is the default. */
const effortOf = (view: WorkflowView) =>
  efforts.find((effort) => effort === view.modelOptions.effort) ?? "medium";

const catalogModels = harnesses.flatMap((harness) =>
  harness.models.map((model) => ({ harness: harness.key, key: model.key, label: model.label })),
);

/** The document has the key of a model, and the picker shows its name. */
const modelNameOf = (view: WorkflowView) => {
  const harness = harnessOf(view.harness ?? settingsDefaults.harness);
  const [defaultModel] = harness.models;
  if (view.model === null) return defaultModel.label;
  return harness.models.find((model) => model.key === view.model)?.label ?? view.model;
};

/**
 * The model picker and the Permission chip are those of the chat composer. Here they show the
 * settings of the Workflow document, and a choice writes the front matter.
 */
function WorkflowModelSettings({ children }: { children: ReactNode }) {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const { view } = meta;
  if (view === null) return null;
  const settings: ModelSettings = {
    state: {
      model: modelNameOf(view),
      effort: effortOf(view),
      permissionMode: view.permissionMode ?? settingsDefaults.permissionMode,
    },
    actions: {
      setModel: (name) => {
        const model = catalogModels.find((candidate) => candidate.label === name);
        if (model === undefined) return;
        writes.apply([
          { path: ["harness"], value: model.harness },
          { path: ["model"], value: model.key },
        ]);
      },
      setEffort: (effort) => writes.set(["model-options"], { ...view.modelOptions, effort }),
      setPermissionMode: (mode) => writes.set(["permission-mode"], mode),
    },
    meta: { harness: view.harness ?? settingsDefaults.harness },
  };
  return <ModelSettingsContext value={settings}>{children}</ModelSettingsContext>;
}

/** Plan mode is off with no key, so the chip removes the key when a person turns it off. */
function PlanChip() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const path = ["plan-mode"];
  const mark = useMarkTarget(path);
  const stops = useDiagnosticsAt(path).some((diagnostic) => diagnostic.class === "stops");
  const on = meta.view?.planMode ?? false;
  function toggle() {
    if (on) return writes.remove(path);
    writes.set(path, true);
  }
  return (
    <Button
      {...mark}
      size="sm"
      variant="ghost"
      aria-pressed={on}
      className={cn(
        chipClassName,
        markedClassName,
        on ? "bg-muted" : quietChipClassName,
        stops && "bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive",
      )}
      onClick={toggle}
    >
      <RiListCheck3 data-icon="inline-start" />
      Plan
      <DiagnosticMark path={path} />
    </Button>
  );
}

/** The settings of the agent of a Workflow that starts a Run. */
export function AgentChips() {
  return (
    <WorkflowModelSettings>
      <ModelPicker />
      <PermissionChip />
      <PlanChip />
    </WorkflowModelSettings>
  );
}
