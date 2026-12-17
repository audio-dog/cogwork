// PROTOTYPE — throwaway. The chips of the agent in the footer of the composer of variant A of the
// Workflow editor (wayfinder ticket #1536): the Harness and the model, the Permission mode, and
// plan mode, after the footer of the chat composer. A chip with no value in the document shows the
// default in quiet text. Delete this file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { ToggleGroup, ToggleGroupItem } from "@cogwork/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiListCheck3,
  RiLockLine,
  RiPencilLine,
  RiShieldCheckLine,
  RiShieldCrossLine,
} from "@remixicon/react";

import { harnessGlyph } from "./layout-prototype-sidebar";
import { ProviderGlyphIcon } from "./provider-glyph";
import {
  type HarnessEntry,
  harnessOf,
  type PermissionModeEntry,
  type PermissionModeKey,
} from "./workflow-editor-prototype-catalog";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { WorkflowView } from "./workflow-editor-prototype-document-read";
import { DiagnosticMark, markedClassName } from "./workflow-editor-prototype-variant-a-diagnostic";
import { useDiagnosticsAt, useMarkTarget, useSettingWrites } from "./workflow-editor-prototype-variant-a-ui";

/**
 * A guess: the defaults that apply when the document has no value. The real ones are those of the
 * Project, then of the app.
 */
export const settingsDefaults = {
  harness: "claude",
  permissionMode: "supervised",
  worksIn: "worktree",
} as const;

export const chipClassName = "min-w-0 shrink data-popup-open:bg-muted";
export const quietChipClassName = "font-normal text-muted-foreground";

/** The model, or the Harness with its default model in quiet text when the document names no model. */
function ModelChipLabel({ view }: { view: WorkflowView }) {
  const harness = harnessOf(view.harness ?? settingsDefaults.harness);
  const [defaultModel] = harness.models;
  if (view.model !== null) {
    return harness.models.find((model) => model.key === view.model)?.label ?? view.model;
  }
  if (view.harness === null) return defaultModel.label;
  return (
    <>
      {harness.label}
      <span className={quietChipClassName}>{defaultModel.label}</span>
    </>
  );
}

function HarnessModels({ harness }: { harness: HarnessEntry }) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{harness.label}</DropdownMenuLabel>
      {harness.models.map((model) => (
        <DropdownMenuRadioItem key={model.key} value={`${harness.key}/${model.key}`} closeOnClick>
          <ProviderGlyphIcon glyph={harnessGlyph[harness.key]} />
          {model.label}
        </DropdownMenuRadioItem>
      ))}
      <DropdownMenuRadioItem value={`${harness.key}/`} closeOnClick>
        <ProviderGlyphIcon glyph={harnessGlyph[harness.key]} />
        <span className="text-muted-foreground">The default model</span>
      </DropdownMenuRadioItem>
    </DropdownMenuGroup>
  );
}

/** The Harness and the model are one picker, as in the chat: the model decides the Harness. */
function HarnessModelChip() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const mark = useMarkTarget(["harness"]);
  const { view } = meta;
  if (view === null) return null;
  const harness = harnessOf(view.harness ?? settingsDefaults.harness);
  const hasValue = view.harness !== null || view.model !== null;
  function choose(value: string) {
    const [harnessKey, modelKey] = value.split("/");
    const chosen = meta.catalogs.harnesses.find((candidate) => candidate.key === harnessKey);
    if (chosen === undefined) return;
    writes.apply([
      { path: ["harness"], value: chosen.key },
      modelKey ? { path: ["model"], value: modelKey } : { path: ["model"], remove: true },
    ]);
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            {...mark}
            size="sm"
            variant="ghost"
            aria-label="Harness and model"
            className={cn(chipClassName, markedClassName, !hasValue && quietChipClassName)}
          />
        }
      >
        <ProviderGlyphIcon glyph={harnessGlyph[harness.key]} data-icon="inline-start" />
        <ModelChipLabel view={view} />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-auto min-w-56">
        <DropdownMenuRadioGroup
          value={view.harness === null ? "" : `${view.harness}/${view.model ?? ""}`}
          onValueChange={choose}
        >
          {meta.catalogs.harnesses.map((entry) => (
            <HarnessModels key={entry.key} harness={entry} />
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            disabled={!hasValue}
            onClick={() =>
              writes.apply([
                { path: ["harness"], remove: true },
                { path: ["model"], remove: true },
              ])
            }
          >
            Use the default
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface PermissionModeLook {
  readonly description: string;
  readonly icon: typeof RiLockLine;
}

/** The icons and the descriptions of the Permissions of the chat composer. */
const permissionModeLooks: Readonly<Record<PermissionModeKey, PermissionModeLook>> = {
  supervised: { description: "Ask before commands and file changes.", icon: RiLockLine },
  "auto-accept-edits": { description: "Auto-approve edits, ask before other actions.", icon: RiPencilLine },
  auto: {
    description: "Supported providers approve routine actions; others still ask.",
    icon: RiShieldCheckLine,
  },
  "full-access": { description: "Allow commands and edits without prompts.", icon: RiShieldCrossLine },
};

function PermissionModeOption({ mode }: { mode: PermissionModeEntry }) {
  const Icon = permissionModeLooks[mode.key].icon;
  return (
    <Tooltip>
      <TooltipTrigger
        render={<ToggleGroupItem value={mode.key} size="sm" aria-label={mode.label} className="h-6 flex-1" />}
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent side="top">{mode.label}</TooltipContent>
    </Tooltip>
  );
}

function PermissionModeChip() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const path = ["permission-mode"];
  const mark = useMarkTarget(path);
  const { view } = meta;
  if (view === null) return null;
  const modes = meta.catalogs.permissionModes;
  const shown = view.permissionMode ?? settingsDefaults.permissionMode;
  const mode = modes.find((candidate) => candidate.key === shown) ?? modes[0];
  const look = permissionModeLooks[mode.key];
  const Icon = look.icon;
  function choose(values: ReadonlyArray<string>) {
    const next = modes.find((candidate) => candidate.key === values[0]);
    if (next !== undefined) writes.set(path, next.key);
  }
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            {...mark}
            size="sm"
            variant="ghost"
            aria-label={`Permission mode: ${mode.label}`}
            className={cn(chipClassName, markedClassName, view.permissionMode === null && quietChipClassName)}
          />
        }
      >
        <Icon data-icon="inline-start" />
        {mode.label}
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-auto">
        <div className="grid w-72 gap-1.5">
          <div className="flex items-center text-xs font-medium text-muted-foreground">
            Permission mode
            <Button
              size="xs"
              variant="link"
              className="ms-auto h-auto p-0"
              disabled={view.permissionMode === null}
              onClick={() => writes.remove(path)}
            >
              Use the default
            </Button>
          </div>
          <ToggleGroup
            aria-label="Permission mode"
            spacing={0}
            className="flex w-full rounded-lg bg-input/40 p-0.5"
            value={[mode.key]}
            onValueChange={choose}
          >
            {modes.map((candidate) => (
              <PermissionModeOption key={candidate.key} mode={candidate} />
            ))}
          </ToggleGroup>
          <div className="grid gap-0.5">
            <span className="text-sm text-foreground">{mode.label}</span>
            <span className="min-h-8 text-xs leading-4 text-muted-foreground">{look.description}</span>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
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
    <>
      <HarnessModelChip />
      <PermissionModeChip />
      <PlanChip />
    </>
  );
}
