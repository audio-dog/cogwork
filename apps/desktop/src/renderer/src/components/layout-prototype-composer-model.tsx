// PROTOTYPE — throwaway. The model picker and the Permission mode of the composer of the chat home
// layout prototype (wayfinder ticket #1535), after t3code: the trigger of `ComposerControlsBar.tsx`
// with the effort of `ComposerModelEffort.tsx` and `EffortGlyph.tsx`; the popup of
// `ProviderModelPicker.tsx`, `ModelPickerSidebar.tsx`, `ModelPickerContent.tsx` and `ModelListRow.tsx`;
// the Permissions of `ComposerFooterControls.tsx` and `runtimeModeConfig.ts`. The models are mock data.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Combobox, ComboboxInput, ComboboxItem, ComboboxList } from "@cogwork/ui/components/combobox";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { ToggleGroup, ToggleGroupItem } from "@cogwork/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import {
  RiArrowUpSLine,
  RiCheckLine,
  RiLockLine,
  RiPencilLine,
  RiShieldCheckLine,
  RiShieldCrossLine,
  RiStarFill,
  RiStarLine,
} from "@remixicon/react";
import type { ReactNode } from "react";

import type { Effort, PermissionMode } from "../store/layout-prototype-chat";
import { useModelSettings } from "./layout-prototype-composer-model-context";
import { useComposerUi } from "./layout-prototype-composer-ui";
import type { Harness } from "./layout-prototype-data";
import { harnessGlyph } from "./layout-prototype-sidebar";
import { ProviderGlyphIcon } from "./provider-glyph";

interface EffortLevel {
  readonly value: Effort;
  readonly label: string;
  readonly isDefault?: true;
}

interface HarnessModels {
  readonly label: string;
  readonly models: ReadonlyArray<string>;
  readonly efforts: ReadonlyArray<EffortLevel>;
  /** `EffortGlyph`: Max sits above the bars, so the trigger names it. */
  readonly namedEfforts: ReadonlyArray<Effort>;
}

const harnessOrder: ReadonlyArray<Harness> = ["claude", "codex", "cursor"];

export const harnessModels: Readonly<Record<Harness, HarnessModels>> = {
  claude: {
    label: "Claude",
    models: ["Opus 5", "Sonnet 5.5", "Haiku 5"],
    efforts: [
      { value: "low", label: "Low" },
      { value: "medium", label: "Medium", isDefault: true },
      { value: "high", label: "High" },
      { value: "max", label: "Max" },
    ],
    namedEfforts: ["max"],
  },
  codex: {
    label: "Codex",
    models: ["GPT-5.6", "GPT-5.6 mini"],
    efforts: [
      { value: "low", label: "Low" },
      { value: "medium", label: "Medium", isDefault: true },
      { value: "high", label: "High" },
      { value: "max", label: "Extra High" },
    ],
    namedEfforts: [],
  },
  cursor: { label: "Cursor", models: ["Composer 2.5"], efforts: [], namedEfforts: [] },
};

const allModels = harnessOrder.flatMap((harness) =>
  harnessModels[harness].models.map((model) => ({ model, harness })),
);

export const harnessOfModel = (model: string, fallback: Harness) =>
  allModels.find((entry) => entry.model === model)?.harness ?? fallback;

/** D3: the model decides the Harness, so a model of another Harness hands the thread off. */
export function useComposerHarness() {
  const { state, meta } = useModelSettings();
  return harnessOfModel(state.model, meta.harness);
}

interface PermissionModeInfo {
  readonly label: string;
  readonly description: string;
  readonly icon: typeof RiLockLine;
}

const permissionModeOrder: ReadonlyArray<PermissionMode> = [
  "supervised",
  "auto-accept-edits",
  "auto",
  "full-access",
];

const permissionModes: Readonly<Record<PermissionMode, PermissionModeInfo>> = {
  supervised: {
    label: "Supervised",
    description: "Ask before commands and file changes.",
    icon: RiLockLine,
  },
  "auto-accept-edits": {
    label: "Auto-accept edits",
    description: "Auto-approve edits, ask before other actions.",
    icon: RiPencilLine,
  },
  auto: {
    label: "Auto",
    description: "Supported providers approve routine actions; others still ask.",
    icon: RiShieldCheckLine,
  },
  "full-access": {
    label: "Full access",
    description: "Allow commands and edits without prompts.",
    icon: RiShieldCrossLine,
  },
};

/** HI-01: a mode that the Harness does not have stays listed, disabled with its cause. */
function permissionDisabledReason(mode: PermissionMode, harness: Harness) {
  if (harness === "cursor" && mode === "supervised") return "Cursor doesn't support approvals yet.";
  return undefined;
}

/** The mode that the thread really runs in: a mode that the Harness lacks falls to Full access. */
function useEffectivePermissionMode() {
  const { state } = useModelSettings();
  const harness = useComposerHarness();
  return permissionDisabledReason(state.permissionMode, harness) === undefined
    ? state.permissionMode
    : "full-access";
}

function effortOf(harness: Harness, effort: Effort) {
  const models = harnessModels[harness];
  const level = models.efforts.find((candidate) => candidate.value === effort);
  if (!level) return undefined;
  return { label: level.label };
}

function EffortSuffix({ harness }: { harness: Harness }) {
  const { state } = useModelSettings();
  const effort = effortOf(harness, state.effort);
  if (!effort) return null;
  return (
    <span className="-ms-0.5 flex shrink-0 items-center gap-1.5 text-muted-foreground group-hover/model-trigger:text-foreground group-data-popup-open/model-trigger:text-foreground">
      {/* `effortDisplay` of t3code defaults to "label": the trigger names the level. */}
      <span className="max-w-24 truncate">{effort.label}</span>
    </span>
  );
}

const railButtonClassName = "aspect-square h-auto w-full";

function RailButton({
  label,
  selected,
  onSelect,
  children,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <div className="relative w-full">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              size="icon"
              variant="ghost"
              className={railButtonClassName}
              aria-label={label}
              aria-pressed={selected}
              onClick={onSelect}
            />
          }
        >
          {children}
        </TooltipTrigger>
        <TooltipContent side="left" sideOffset={8}>
          {label}
        </TooltipContent>
      </Tooltip>
      {selected && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-0 h-5 w-0.75 -translate-y-1/2 rounded-full bg-primary"
        />
      )}
    </div>
  );
}

/** `ModelPickerSidebar`: Favorites, then one button for each Harness. */
export function PickerRail({ tab }: { tab: Harness | "favorites" }) {
  const ui = useComposerUi();
  function select(next: Harness | "favorites") {
    ui.setPickerTab(next);
    ui.setPickerQuery("");
  }
  return (
    <nav aria-label="Providers" className="flex w-11 shrink-0 flex-col gap-1 bg-muted/30 p-1">
      <RailButton label="Favorites" selected={tab === "favorites"} onSelect={() => select("favorites")}>
        <RiStarFill />
      </RailButton>
      <div aria-hidden className="border-b border-border/70" />
      {harnessOrder.map((harness) => (
        <RailButton
          key={harness}
          label={harnessModels[harness].label}
          selected={tab === harness}
          onSelect={() => select(harness)}
        >
          <ProviderGlyphIcon glyph={harnessGlyph[harness]} />
        </RailButton>
      ))}
    </nav>
  );
}

function FavoriteStar({ model }: { model: string }) {
  const ui = useComposerUi();
  const favorite = ui.favoriteModels.includes(model);
  const label = favorite ? "Remove from favorites" : "Add to favorites";
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={label}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              ui.toggleFavorite(model);
            }}
          />
        }
      >
        {favorite ? (
          <RiStarFill className="text-warning" />
        ) : (
          <RiStarLine className="opacity-0 group-hover/model-row:opacity-100 group-data-highlighted/model-row:opacity-100" />
        )}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function ModelRow({ model, harness }: { model: string; harness: Harness }) {
  return (
    <ComboboxItem value={model} className="group/model-row min-h-8 cursor-pointer">
      <ProviderGlyphIcon glyph={harnessGlyph[harness]} />
      <span className="min-w-0 flex-1 truncate leading-snug">
        {model}
        <span className="sr-only">, {harnessModels[harness].label}</span>
      </span>
      <FavoriteStar model={model} />
    </ComboboxItem>
  );
}

function modelEmptyLabel(tab: Harness | "favorites", query: string) {
  if (tab === "favorites" && query === "") return "No favorites yet";
  return "No models found";
}

/** `ModelPickerContent`: the search, then the models of the tab, or of every Harness while searching. */
export function ModelList({ tab }: { tab: Harness | "favorites" }) {
  const { state, actions } = useModelSettings();
  const ui = useComposerUi();
  const query = ui.pickerQuery.trim().toLowerCase();
  const tabModels =
    tab === "favorites"
      ? allModels.filter((entry) => ui.favoriteModels.includes(entry.model))
      : allModels.filter((entry) => entry.harness === tab);
  const shown =
    query === "" ? tabModels : allModels.filter((entry) => entry.model.toLowerCase().includes(query));
  return (
    <Combobox
      inline
      open
      autoHighlight
      filter={null}
      items={shown.map((entry) => entry.model)}
      value={state.model}
      inputValue={ui.pickerQuery}
      onInputValueChange={(query, details) => {
        if (details.reason === "input-change" || details.reason === "input-clear") ui.setPickerQuery(query);
      }}
      onValueChange={(model) => {
        if (model !== null) actions.setModel(model);
      }}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-l border-border/70 bg-muted/40">
        <div className="shrink-0 px-3 pt-2.5">
          <ComboboxInput
            showTrigger={false}
            placeholder="Search models..."
            aria-label="Search models"
            className="h-8.25 rounded-none border-0 border-b border-border/70 bg-transparent pb-1.5 has-[[data-slot=input-group-control]:focus-visible]:ring-0 dark:bg-transparent [&_input]:px-0"
          />
        </div>
        <ComboboxList className="max-h-none min-h-0 flex-1 px-2 py-1.5">
          {(model: string) => (
            <ModelRow key={model} model={model} harness={harnessOfModel(model, "claude")} />
          )}
        </ComboboxList>
        {shown.length === 0 && (
          <p className="px-3 py-2 text-center text-sm text-muted-foreground">{modelEmptyLabel(tab, query)}</p>
        )}
      </div>
    </Combobox>
  );
}

function EffortRow({ level, selected }: { level: EffortLevel; selected: boolean }) {
  return (
    <ToggleGroupItem
      value={level.value}
      aria-label={level.label}
      className="h-8 w-full justify-start px-2 font-normal"
    >
      <span className="min-w-0 flex-1 truncate text-left">{level.label}</span>
      {selected && level.isDefault && <span className="sr-only">Default</span>}
      {selected && <RiCheckLine />}
      {!selected && level.isDefault && <span className="text-xs text-muted-foreground/70">Default</span>}
    </ToggleGroupItem>
  );
}

/** `ComposerEffortColumn`: the levels of the selected model, under a header that names it. */
function EffortColumn({ harness }: { harness: Harness }) {
  const { state, actions } = useModelSettings();
  const { efforts } = harnessModels[harness];
  function pick(values: ReadonlyArray<unknown>) {
    const level = efforts.find((candidate) => candidate.value === values[0]);
    if (level) actions.setEffort(level.value);
  }
  return (
    <div className="flex min-h-0 w-48 shrink-0 flex-col border-l border-border/70 bg-muted/40">
      <div className="shrink-0 px-3 pt-2.5">
        <div className="flex h-8.25 items-center gap-2 border-b border-border/70 pb-1.5 text-sm">
          <span className="text-muted-foreground">Effort</span>
          <span className="ms-auto min-w-0 truncate text-xs text-muted-foreground">{state.model}</span>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pt-2.5 pb-1.5">
        {efforts.length === 0 ? (
          <div className="flex h-8 items-center px-2 text-sm text-muted-foreground">No effort levels</div>
        ) : (
          <ToggleGroup
            orientation="vertical"
            spacing={0.5}
            aria-label="Effort"
            className="w-full"
            value={[state.effort]}
            onValueChange={pick}
          >
            {efforts.map((level) => (
              <EffortRow key={level.value} level={level} selected={level.value === state.effort} />
            ))}
          </ToggleGroup>
        )}
      </div>
    </div>
  );
}

function PermissionSegment({ mode, harness }: { mode: PermissionMode; harness: Harness }) {
  const info = permissionModes[mode];
  const Icon = info.icon;
  const disabledReason = permissionDisabledReason(mode, harness);
  if (disabledReason !== undefined) {
    return (
      <Tooltip>
        <TooltipTrigger render={<span className="flex flex-1" />}>
          <ToggleGroupItem value={mode} size="sm" disabled aria-label={info.label} className="h-6 flex-1">
            <Icon />
          </ToggleGroupItem>
        </TooltipTrigger>
        <TooltipContent side="top">{disabledReason}</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger
        render={<ToggleGroupItem value={mode} size="sm" aria-label={info.label} className="h-6 flex-1" />}
      >
        <Icon />
      </TooltipTrigger>
      <TooltipContent side="top">{info.description}</TooltipContent>
    </Tooltip>
  );
}

/** `ComposerPermissionsSection`: the modes as one toggle, with the mode named below it. */
function PermissionsSection() {
  const { actions } = useModelSettings();
  const ui = useComposerUi();
  const harness = useComposerHarness();
  const mode = useEffectivePermissionMode();
  const shown = permissionModes[mode];
  function pick(values: ReadonlyArray<unknown>) {
    const next = permissionModeOrder.find((candidate) => candidate === values[0]);
    if (next === undefined || permissionDisabledReason(next, harness) !== undefined) return;
    actions.setPermissionMode(next);
    ui.setPermissionsOpen(null);
  }
  return (
    <div data-composer-permissions="" className="grid w-72 gap-1.5">
      <div className="text-xs font-medium text-muted-foreground">Permissions</div>
      <ToggleGroup
        aria-label="Permissions"
        spacing={0}
        className="flex w-full rounded-lg bg-input/40 p-0.5"
        value={[mode]}
        onValueChange={pick}
      >
        {permissionModeOrder.map((candidate) => (
          <PermissionSegment key={candidate} mode={candidate} harness={harness} />
        ))}
      </ToggleGroup>
      <div aria-hidden className="grid gap-0.5">
        <span className="text-sm text-foreground">{shown.label}</span>
        <span className="min-h-8 text-xs leading-4 text-muted-foreground">{shown.description}</span>
      </div>
    </div>
  );
}

/** `PermissionsMenu` of the picker footer: permissions change rarely, so they sit one popover deeper. */
function PickerPermissions() {
  const ui = useComposerUi();
  const mode = useEffectivePermissionMode();
  const info = permissionModes[mode];
  const Icon = info.icon;
  return (
    <Popover
      open={ui.permissionsOpen === "picker"}
      onOpenChange={(open) => ui.setPermissionsOpen(open ? "picker" : null)}
    >
      <PopoverTrigger
        render={
          <Button
            size="xs"
            variant="ghost"
            className="ms-auto text-muted-foreground"
            aria-label={`Permissions: ${info.label}`}
          />
        }
      >
        <Icon data-icon="inline-start" />
        {info.label}
        <RiArrowUpSLine data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-auto">
        <PermissionsSection />
      </PopoverContent>
    </Popover>
  );
}

/**
 * F6: the model and its effort share one trigger. The popup docks above the composer: the Harness
 * rail, the searchable models, the effort column, and the Permissions in its footer.
 */
export function ModelPicker() {
  const { state } = useModelSettings();
  const ui = useComposerUi();
  const harness = useComposerHarness();
  const tab = ui.pickerTab ?? harness;
  const effort = effortOf(harness, state.effort);
  const ariaLabel = effort ? `${state.model}, ${effort.label}` : state.model;
  return (
    <Popover
      open={ui.modelPickerOpen}
      onOpenChange={(open) => {
        ui.setModelPickerOpen(open);
        if (!open) {
          ui.setPickerTab(null);
          ui.setPickerQuery("");
        }
      }}
    >
      <PopoverTrigger
        render={
          <Button
            size="sm"
            variant="ghost"
            aria-label={ariaLabel}
            className="group/model-trigger min-w-0 shrink justify-between data-popup-open:bg-muted"
          />
        }
      >
        <ProviderGlyphIcon glyph={harnessGlyph[harness]} data-icon="inline-start" />
        <span className="max-w-56 min-w-0 truncate">{state.model}</span>
        <EffortSuffix harness={harness} />
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-auto gap-0 overflow-hidden p-0">
        <div className="flex h-86.5 min-h-0">
          <PickerRail tab={tab} />
          <div className="flex w-79 min-w-0">
            <ModelList tab={tab} />
          </div>
          <EffortColumn harness={harness} />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-border/70 bg-muted/40 px-3 py-2">
          <PickerPermissions />
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** F7: the chip shows only while the mode differs from the default, as in t3code. */
export function usePermissionChipShown() {
  return useEffectivePermissionMode() !== "supervised";
}

export function PermissionChip() {
  const ui = useComposerUi();
  const mode = useEffectivePermissionMode();
  const info = permissionModes[mode];
  const Icon = info.icon;
  return (
    <Popover
      open={ui.permissionsOpen === "chip"}
      onOpenChange={(open) => ui.setPermissionsOpen(open ? "chip" : null)}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  size="sm"
                  variant="ghost"
                  className="ps-1.5"
                  aria-label={`Permissions: ${info.label}`}
                />
              }
            />
          }
        >
          <Icon data-icon="inline-start" />
          {info.label}
        </TooltipTrigger>
        <TooltipContent side="top">
          Permissions: {info.label}. {info.description}
        </TooltipContent>
      </Tooltip>
      <PopoverContent side="top" align="start" className="w-auto">
        <PermissionsSection />
      </PopoverContent>
    </Popover>
  );
}
