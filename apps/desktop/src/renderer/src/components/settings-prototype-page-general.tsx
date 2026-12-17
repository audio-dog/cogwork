// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import {
  RiArrowDownSLine,
  RiBarChart2Line,
  RiGitPullRequestLine,
  RiRecordCircleLine,
} from "@remixicon/react";
import { useState } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { SettingResetButton, SettingsPageContainer, SettingsRow } from "./settings-prototype-layout";
import { navigationEntriesTargetId } from "./settings-prototype-page-general-data";
import { SettingRow, SettingsLayoutSection } from "./settings-prototype-row";

const navigationEntries = [
  { id: "pullRequests", label: "Pull requests", icon: RiGitPullRequestLine },
  { id: "issues", label: "Issues", icon: RiRecordCircleLine },
  { id: "usage", label: "Usage", icon: RiBarChart2Line },
] as const;

function NavigationEntriesRow() {
  const { meta } = useSettingsPrototype();
  const [hidden, setHidden] = useState<ReadonlyArray<string>>([]);
  const visibleCount = navigationEntries.length - hidden.length;
  const toggle = (id: string, checked: boolean) =>
    setHidden(checked ? hidden.filter((entry) => entry !== id) : [...hidden, id]);
  return (
    <SettingsRow
      id={navigationEntriesTargetId}
      title="Navigation entries"
      description="Choose which links appear in the sidebar. Settings always stays visible. Saved on this device."
      reset={
        hidden.length > 0 ? (
          <SettingResetButton
            ariaLabel="Show all navigation entries"
            tooltip={meta.words.reset.machine}
            onClick={() => setHidden([])}
          />
        ) : null
      }
      control={
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="sm" className="w-full justify-between sm:w-44" />}
            aria-label={`Navigation entries: ${visibleCount} of ${navigationEntries.length} on`}
          >
            {visibleCount} of {navigationEntries.length} on
            <RiArrowDownSLine aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {navigationEntries.map((entry) => (
              <DropdownMenuCheckboxItem
                key={entry.id}
                checked={!hidden.includes(entry.id)}
                onCheckedChange={(checked) => toggle(entry.id, checked)}
              >
                <span className="flex items-center gap-2">
                  <entry.icon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                  <span>{entry.label}</span>
                </span>
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      }
    />
  );
}

export function GeneralSettingsPage() {
  return (
    <SettingsPageContainer>
      <SettingsLayoutSection id="notifications" />
      <SettingsLayoutSection id="sidebar">
        <NavigationEntriesRow />
        <SettingRow settingKey="sidebar.projectOrder" />
        <SettingRow settingKey="sidebar.workingSection" />
      </SettingsLayoutSection>
      <SettingsLayoutSection id="confirmations" />
      <SettingsLayoutSection id="display" />
    </SettingsPageContainer>
  );
}
