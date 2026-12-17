// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { RiArrowDownSLine, RiFolderLine } from "@remixicon/react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { settingsPages } from "./settings-prototype-pages";

const allProjectsValue = "all";

function ProjectMenu() {
  const { actions, meta, state } = useSettingsPrototype();
  const label = meta.selectedProject?.name ?? meta.words.selector.allProjects;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${meta.words.selector.ariaLabel}: ${label}`}
        render={<Button variant="outline" size="sm" />}
        className="max-w-[min(100%,18rem)] min-w-0"
      >
        {meta.selectedProject ? <RiFolderLine aria-hidden className="size-3.5 shrink-0" /> : null}
        <span className="min-w-0 truncate">{label}</span>
        <RiArrowDownSLine aria-hidden className="-me-0.5 size-3.5 shrink-0 text-muted-foreground opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72 max-w-full">
        <DropdownMenuRadioGroup
          value={state.selectedProjectId ?? allProjectsValue}
          onValueChange={(next) => actions.selectProject(next === allProjectsValue ? null : String(next))}
        >
          <DropdownMenuRadioItem value={allProjectsValue}>
            <span className="truncate">{meta.words.selector.allProjects}</span>
          </DropdownMenuRadioItem>
          <DropdownMenuSeparator />
          {meta.projects.map((project) => (
            <DropdownMenuRadioItem key={project.id} value={project.id}>
              <RiFolderLine aria-hidden className="size-3.5 shrink-0" />
              <span className="truncate">{project.name}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ProjectSelectorSentence() {
  const { meta, state } = useSettingsPrototype();
  if (state.showsProblemsPage || !settingsPages[state.page].hasProjectSelector) return null;
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 px-3 text-sm text-muted-foreground sm:px-4">
      <span className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="shrink-0">{meta.words.selector.sentence}</span>
        <ProjectMenu />
      </span>
    </p>
  );
}
