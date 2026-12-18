// PROTOTYPE — throwaway (#1739).
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";

import { useSetting } from "./settings-prototype-context";
import { formatSettingValue } from "./settings-prototype-definitions";
import { SettingsPageContainer } from "./settings-prototype-layout";
import { SettingRow, SettingsLayoutSection } from "./settings-prototype-row";

const diffColorSchemes: Readonly<
  Record<
    string,
    {
      readonly menuLabel: string;
      readonly deletion: string;
      readonly addition: string;
      readonly dots: string;
    }
  >
> = {
  "red-green": {
    menuLabel: "Red & green (default)",
    deletion: "bg-red-500",
    addition: "bg-green-500",
    dots: "flex shrink-0 gap-1",
  },
  "blue-orange": {
    menuLabel: "Blue & orange",
    deletion: "bg-orange-500",
    addition: "bg-blue-500",
    dots: "flex shrink-0 flex-row-reverse gap-1",
  },
};

const diffColorSchemeEntries = Object.entries(diffColorSchemes);

function DiffColorsControl() {
  const colors = useSetting("diffs.colorScheme");
  const scheme = diffColorSchemes[String(colors.value)];
  return (
    <div className="w-full sm:w-40">
      <Select
        value={String(colors.value)}
        onValueChange={(next) => {
          if (typeof next === "string") colors.set(next);
        }}
      >
        <SelectTrigger size="sm" className="w-full min-w-0" aria-label={colors.definition.title}>
          {scheme ? (
            <span aria-hidden="true" className={scheme.dots}>
              <span className={`size-2 rounded-full ${scheme.deletion}`} />
              <span className={`size-2 rounded-full ${scheme.addition}`} />
            </span>
          ) : null}
          <SelectValue>{formatSettingValue(colors.definition, colors.value)}</SelectValue>
        </SelectTrigger>
        <SelectContent align="end" alignItemWithTrigger={false} className="w-auto min-w-(--anchor-width)">
          <SelectGroup>
            {diffColorSchemeEntries.map(([value, entry]) => (
              <SelectItem key={value} value={value}>
                <span aria-hidden="true" className={entry.dots}>
                  <span className={`size-2 rounded-full ${entry.deletion}`} />
                  <span className={`size-2 rounded-full ${entry.addition}`} />
                </span>
                {entry.menuLabel}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}

export function DiffsSettingsPage() {
  return (
    <SettingsPageContainer>
      <SettingsLayoutSection id="diffs">
        <SettingRow settingKey="diffs.layout" />
        <SettingRow settingKey="diffs.ignoreWhitespace" />
        <SettingRow settingKey="diffs.fileState" />
        <SettingRow settingKey="diffs.colorScheme" control={<DiffColorsControl />} />
      </SettingsLayoutSection>
      <SettingsLayoutSection id="pull-requests" />
    </SettingsPageContainer>
  );
}
