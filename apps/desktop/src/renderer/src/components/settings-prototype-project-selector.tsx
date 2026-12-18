// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { RiArrowDownSLine, RiFolderLine } from "@remixicon/react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { settingsPages } from "./settings-prototype-pages";
import { settingsWords } from "./settings-prototype-words";

const allProjectsValue = "all";

function ProjectMenu() {
  const { actions, meta, state } = useSettingsPrototype();
  const label = meta.selectedProject?.name ?? settingsWords.selector.allProjects;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${settingsWords.selector.ariaLabel}: ${label}`}
        render={<Button variant="outline" size="sm" />}
        className="max-w-[min(100%,18rem)] min-w-0"
      >
        {meta.selectedProject ? <RiFolderLine aria-hidden data-icon="inline-start" /> : null}
        <span className="min-w-0 truncate">{label}</span>
        <RiArrowDownSLine aria-hidden data-icon="inline-end" className="text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72 max-w-full">
        <DropdownMenuRadioGroup
          value={state.selectedProjectId ?? allProjectsValue}
          onValueChange={(next) => actions.selectProject(next === allProjectsValue ? null : String(next))}
        >
          <DropdownMenuGroup>
            <DropdownMenuRadioItem value={allProjectsValue}>
              <span className="truncate">{settingsWords.selector.allProjects}</span>
            </DropdownMenuRadioItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {meta.projects.map((project) => (
              <DropdownMenuRadioItem key={project.id} value={project.id}>
                <RiFolderLine aria-hidden />
                <span className="truncate">{project.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ProjectSelectorSentence() {
  const { state } = useSettingsPrototype();
  if (!settingsPages[state.page].hasProjectSelector) return null;
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 px-3 text-sm text-muted-foreground sm:px-4">
      <span className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="shrink-0">{settingsWords.selector.sentence}</span>
        <ProjectMenu />
      </span>
    </p>
  );
}
