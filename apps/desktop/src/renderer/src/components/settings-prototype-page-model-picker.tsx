// PROTOTYPE — throwaway (#1739).
import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { useAtom } from "@effect/atom-react";
import { RiArrowDownSLine, RiDashboard3Line } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { harnessModels, harnessOfModel, ModelList, PickerRail } from "./layout-prototype-composer-model";
import { type ModelSettings, ModelSettingsContext } from "./layout-prototype-composer-model-context";
import { useComposerUi } from "./layout-prototype-composer-ui";
import { harnessGlyph } from "./layout-prototype-data";
import { ProviderGlyphIcon } from "./provider-glyph";
import { useSetting } from "./settings-prototype-context";
import { formatSettingValue, type SettingValue } from "./settings-prototype-definitions";
import { pickerModels } from "./settings-prototype-page-model-picker-data";

const pickerModelOf = (value: SettingValue) => pickerModels.find((model) => model.value === value);

const harnessOfValue = (value: SettingValue) => {
  const model = pickerModelOf(value);
  return model ? harnessOfModel(model.pickerName, "claude") : undefined;
};

const pickerOpenAtom = Atom.family((_instance: string) => Atom.make(false));

export function SettingsModelPicker({ settingKey }: { settingKey: string }) {
  const setting = useSetting(settingKey);
  const ui = useComposerUi();
  const [open, setOpen] = useAtom(pickerOpenAtom(useId()));
  const picked = pickerModelOf(setting.value);
  const harness = harnessOfValue(setting.value);
  const tab = ui.pickerTab ?? harness ?? "favorites";
  const shownName = picked?.pickerName ?? formatSettingValue(setting.definition, setting.value);
  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next) return;
    ui.setPickerTab(null);
    ui.setPickerQuery("");
  };
  const modelSettings: ModelSettings = {
    state: { model: picked?.pickerName ?? "", effort: "medium", permissionMode: "supervised" },
    actions: {
      setModel: (pickerName) => {
        const next = pickerModels.find((model) => model.pickerName === pickerName);
        if (!next) return;
        setting.set(next.value);
        changeOpen(false);
      },
      setEffort: () => undefined,
      setPermissionMode: () => undefined,
    },
    meta: { harness: harness ?? "claude" },
  };
  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        render={
          <Button
            size="sm"
            variant="outline"
            aria-label={`${setting.definition.title}: ${shownName}`}
            className="min-w-0 shrink justify-between"
          />
        }
      >
        {harness ? <ProviderGlyphIcon glyph={harnessGlyph[harness]} data-icon="inline-start" /> : null}
        <span className="max-w-56 min-w-0 truncate">{shownName}</span>
        <RiArrowDownSLine data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-auto gap-0 overflow-hidden p-0">
        <ModelSettingsContext value={modelSettings}>
          <div className="flex h-86.5 min-h-0">
            <PickerRail tab={tab} />
            <div className="flex w-79 min-w-0">
              <ModelList tab={tab} />
            </div>
          </div>
        </ModelSettingsContext>
      </PopoverContent>
    </Popover>
  );
}

type EffortLevel = (typeof harnessModels)[keyof typeof harnessModels]["efforts"][number];

const effortLevelItem = (level: EffortLevel) => (
  <DropdownMenuRadioItem key={level.value} value={level.value}>
    {level.label}
    {level.isDefault ? <Badge variant="outline">Default</Badge> : null}
  </DropdownMenuRadioItem>
);

export function SettingsEffortPicker({ modelKey, effortKey }: { modelKey: string; effortKey: string }) {
  const model = useSetting(modelKey);
  const effort = useSetting(effortKey);
  const harness = harnessOfValue(model.value);
  const efforts = harness ? harnessModels[harness].efforts : [];
  const shownLabel = efforts.find((level) => level.value === effort.value)?.label ?? "Effort";
  return efforts.length === 0 ? null : (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="sm" variant="outline" aria-label={`${effort.definition.title}: ${shownLabel}`} />
        }
      >
        <RiDashboard3Line data-icon="inline-start" />
        {shownLabel}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Effort</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={String(effort.value)}
            onValueChange={(next) => {
              const level = efforts.find((candidate) => candidate.value === next);
              if (level) effort.set(level.value);
            }}
          >
            {efforts.map(effortLevelItem)}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SettingsModelControl({ modelKey, effortKey }: { modelKey: string; effortKey: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
      <SettingsModelPicker settingKey={modelKey} />
      <SettingsEffortPicker modelKey={modelKey} effortKey={effortKey} />
    </div>
  );
}
