// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import { Slider } from "@cogwork/ui/components/slider";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import { RiArrowDownSLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { useSetting } from "./settings-prototype-context";
import { formatSettingValue, type SettingOption, settingRowId } from "./settings-prototype-definitions";
import { AdvancedSettings, SettingResetButton, SettingsRow } from "./settings-prototype-layout";
import { threadDetailsTargetId } from "./settings-prototype-page-appearance-data";
import { SidebarThreadRowsRow } from "./settings-prototype-page-appearance-sidebar-rows";
import { SettingRow, SettingsLayoutSection } from "./settings-prototype-row";
import { settingsWords } from "./settings-prototype-words";

function SliderControl({
  settingKey,
  step,
  suffix,
  outputClassName,
}: {
  settingKey: string;
  step: number;
  suffix: string;
  outputClassName: string;
}) {
  const setting = useSetting(settingKey);
  const control = setting.definition.control;
  const value = Number(setting.value);
  const inputId = `${settingRowId(settingKey)}-slider`;
  return control.kind === "number" ? (
    <div className="flex w-full items-center gap-3">
      <output
        className={cn(
          "rounded-md bg-muted px-2 py-1 text-center font-mono text-xs font-medium text-foreground tabular-nums",
          outputClassName,
        )}
        htmlFor={inputId}
      >
        {value}
        {suffix}
      </output>
      <Slider
        aria-label={setting.definition.ariaLabel ?? setting.definition.title}
        className="min-w-0 flex-1"
        id={inputId}
        max={control.maximum}
        min={control.minimum}
        onValueChange={(next) => setting.set(Number([next].flat()[0]))}
        step={step}
        value={[value]}
      />
    </div>
  ) : null;
}

function PercentSliderRow({ settingKey }: { settingKey: string }) {
  return (
    <SettingRow
      settingKey={settingKey}
      control={
        <div className="w-full sm:w-52">
          <SliderControl settingKey={settingKey} step={5} suffix="%" outputClassName="min-w-12" />
        </div>
      }
    />
  );
}

function DefaultMarkedSelect({ settingKey }: { settingKey: string }) {
  const setting = useSetting(settingKey);
  const control = setting.definition.control;
  const defaultMarkedLabel = (option: SettingOption) =>
    option.value === setting.definition.default ? `${option.label} (default)` : option.label;
  return control.kind === "select" ? (
    <div className="w-full sm:w-40">
      <Select
        value={String(setting.value)}
        onValueChange={(next) => {
          if (next !== null) setting.set(next);
        }}
      >
        <SelectTrigger size="sm" className="w-full min-w-0" aria-label={setting.definition.title}>
          <SelectValue>{formatSettingValue(setting.definition, setting.value)}</SelectValue>
        </SelectTrigger>
        <SelectContent align="end" alignItemWithTrigger={false} className="w-auto min-w-(--anchor-width)">
          <SelectGroup>
            {control.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {defaultMarkedLabel(option)}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  ) : null;
}

function DefaultMarkedSelectRow({ settingKey }: { settingKey: string }) {
  return <SettingRow settingKey={settingKey} control={<DefaultMarkedSelect settingKey={settingKey} />} />;
}

const panelsOpenAtom = Atom.family((_instance: string) => Atom.make(true));

function PanelAnimationsPreview({ durationMs }: { durationMs: number }) {
  const [panelsOpen, setPanelsOpen] = useAtom(panelsOpenAtom(useId()));
  const transitionClass =
    "transition-[width,height,border-width] duration-(--preview-duration) ease-out motion-reduce:transition-none";
  return (
    <button
      type="button"
      aria-label="Replay panel animation preview"
      className="flex h-10 w-full cursor-pointer overflow-hidden rounded-lg border border-border bg-background p-1 shadow-xs/5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      onClick={() => setPanelsOpen(!panelsOpen)}
      style={{ "--preview-duration": `${durationMs}ms` }}
    >
      <span
        aria-hidden
        className={cn(
          "h-full shrink-0 overflow-hidden rounded-md bg-sidebar",
          transitionClass,
          panelsOpen ? "w-4" : "w-0",
        )}
      />
      <span aria-hidden className="flex min-w-0 flex-1 flex-col px-1">
        <span className="flex min-h-0 flex-1 flex-col gap-1 pt-1">
          <span className="h-0.5 w-full rounded-full bg-muted-foreground/25" />
          <span className="h-0.5 w-4/5 rounded-full bg-muted-foreground/20" />
          <span className="h-0.5 w-3/5 rounded-full bg-muted-foreground/15" />
        </span>
        <span
          className={cn(
            "flex shrink-0 items-center overflow-hidden bg-foreground/5 px-2",
            transitionClass,
            panelsOpen ? "h-2 border-t border-border/70" : "h-0 border-t-0",
          )}
        >
          <span className="h-px w-2/3 rounded-full bg-muted-foreground/25" />
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          "h-full shrink-0 overflow-hidden rounded-md bg-muted",
          transitionClass,
          panelsOpen ? "w-5" : "w-0",
        )}
      />
    </button>
  );
}

const panelAnimationsKey = "interface.panelAnimationDurationMs";

function PanelAnimationsRow() {
  const duration = useSetting(panelAnimationsKey);
  return (
    <SettingRow
      settingKey={panelAnimationsKey}
      control={
        <div className="grid w-full grid-cols-[5rem_minmax(0,1fr)] items-center gap-3 sm:w-auto sm:grid-cols-[7rem_13rem] sm:gap-4">
          <PanelAnimationsPreview durationMs={Number(duration.value)} />
          <SliderControl settingKey={panelAnimationsKey} step={25} suffix=" ms" outputClassName="min-w-16" />
        </div>
      }
    />
  );
}

const threadDetailsItems = [
  { id: "worktree", label: "Worktree", defaultVisible: true },
  { id: "openIn", label: "Open in editor", defaultVisible: true },
  { id: "scripts", label: "Project scripts", defaultVisible: true },
  { id: "branch", label: "Branch and pull request", defaultVisible: true },
  { id: "gitActions", label: "Git actions", defaultVisible: true },
  { id: "repositories", label: "Repositories", defaultVisible: true },
  { id: "changes", label: "Changes", defaultVisible: true },
  { id: "servers", label: "Servers", defaultVisible: true },
  { id: "automations", label: "Automations", defaultVisible: true },
  { id: "lineage", label: "Lineage", defaultVisible: true },
  { id: "sideChats", label: "Side chats", defaultVisible: true },
  { id: "tasks", label: "Agent tasks", defaultVisible: false },
  { id: "usage", label: "Usage limits", defaultVisible: false },
  { id: "context", label: "Context window", defaultVisible: false },
] as const;

type ThreadDetailsItemId = (typeof threadDetailsItems)[number]["id"];

const changedThreadDetailsAtom = Atom.family((_instance: string) =>
  Atom.make<Readonly<Partial<Record<ThreadDetailsItemId, boolean>>>>({}),
);

function ThreadDetailsItemsRow() {
  const [changed, setChanged] = useAtom(changedThreadDetailsAtom(useId()));
  const isVisible = (item: (typeof threadDetailsItems)[number]) => changed[item.id] ?? item.defaultVisible;
  const enabled = threadDetailsItems.filter(isVisible).length;
  const isDefault = threadDetailsItems.every((item) => isVisible(item) === item.defaultVisible);
  const reset = () => setChanged({});
  return (
    <SettingsRow
      id={threadDetailsTargetId}
      title="Thread details"
      description="Choose what the thread details card shows. On the card, right-click for this list or drag an item to move it."
      reset={
        isDefault ? null : (
          <SettingResetButton
            ariaLabel="Reset thread details to default"
            tooltip={settingsWords.reset.machine}
            onClick={reset}
          />
        )
      }
      control={
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="sm" className="w-full justify-between sm:w-40" />}
            aria-label={`Thread details: ${enabled} of ${threadDetailsItems.length} on`}
          >
            {enabled} of {threadDetailsItems.length} on
            <RiArrowDownSLine aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-(--anchor-width)">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Show in thread details</DropdownMenuLabel>
              {threadDetailsItems.map((item) => (
                <DropdownMenuCheckboxItem
                  key={item.id}
                  checked={isVisible(item)}
                  onCheckedChange={(checked) => setChanged({ ...changed, [item.id]: checked })}
                >
                  {item.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem disabled={isDefault} onClick={reset}>
                Reset to default
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    />
  );
}

export function InterfaceSection() {
  return (
    <SettingsLayoutSection id="appearance-interface">
      <PercentSliderRow settingKey="interface.contrast" />
      <PercentSliderRow settingKey="interface.glassOpacity" />
      <DefaultMarkedSelectRow settingKey="interface.chatWidth" />
      <DefaultMarkedSelectRow settingKey="interface.htmlPreviewWidth" />
      <ThreadDetailsItemsRow />
      <SidebarThreadRowsRow />
      <DefaultMarkedSelectRow settingKey="interface.effortDisplay" />
      <SettingRow settingKey="interface.mathRendering" />
      <AdvancedSettings
        targetIds={[settingRowId(panelAnimationsKey), settingRowId("interface.persistComposerContext")]}
      >
        <PanelAnimationsRow />
        <SettingRow settingKey="interface.persistComposerContext" />
      </AdvancedSettings>
    </SettingsLayoutSection>
  );
}
