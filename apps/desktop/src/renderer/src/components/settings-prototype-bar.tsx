// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { RiAlarmWarningLine } from "@remixicon/react";

import { PrototypeNotes, PrototypeSwitcher } from "./prototype-switcher";
import { useSettingsPrototype } from "./settings-prototype-context";
import { fixtureProblems } from "./settings-prototype-data";
import { settingKeysWithNoPlace } from "./settings-prototype-search";

function FilesMenu() {
  const { actions, meta } = useSettingsPrototype();
  const onCount = fixtureProblems.filter((problem) => problem.isOn(meta.files)).length;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="sm" variant="ghost" />}>
        <RiAlarmWarningLine data-icon="inline-start" />
        Files
        {onCount > 0 && <span className="text-muted-foreground tabular-nums">{onCount}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="center" className="min-w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Break a file</DropdownMenuLabel>
          {fixtureProblems.map((problem) => (
            <DropdownMenuCheckboxItem
              key={problem.id}
              checked={problem.isOn(meta.files)}
              onCheckedChange={() => actions.toggleFixtureProblem(problem)}
            >
              {problem.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Notes() {
  return (
    <PrototypeNotes title="Settings pages (#1739)">
      <ul className="flex list-disc flex-col gap-1.5 ps-4 text-sm">
        <li>The frame copies the Settings of t3code. ADR 0062 gives the behaviour.</li>
        <li>
          The three picks are made (2026-12-18): the t3code words, the problem banner on the page with the
          warning text at the row, and the badge and button for a custom worktree command.
        </li>
        <li>Projects: cogwork has a Project file, docs-site has none, billing-api has one with problems.</li>
        <li>Worktrees has the rows that a Project can override. General is for the machine only.</li>
        {settingKeysWithNoPlace.length > 0 && (
          <li className="text-destructive">No place on a page: {settingKeysWithNoPlace.join(", ")}</li>
        )}
      </ul>
    </PrototypeNotes>
  );
}

export function SettingsPrototypeBar() {
  return (
    <PrototypeSwitcher>
      <FilesMenu />
      <Notes />
    </PrototypeSwitcher>
  );
}
