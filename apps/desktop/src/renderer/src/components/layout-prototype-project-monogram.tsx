// PROTOTYPE — throwaway. The mark of a Project in the chat home layout prototype (wayfinder ticket
// #1535). Delete this file with the other layout-prototype files.

import type { CSSProperties } from "react";

import { projects, projectMonogram } from "./layout-prototype-data";

const hueOf = (project: string) => projects.find((candidate) => candidate.name === project)?.hue ?? 0;

/**
 * The mark of a Project: its monogram in its colour, as `ProjectMonogram` of t3code. `@cogwork/ui`
 * has no set of Project colours, so the colour is the lightness of the muted text at the hue of the
 * Project. It follows the theme.
 */
export function ProjectMonogram({ project }: { project: string }) {
  const hue = { "--project-hue": hueOf(project) } satisfies CSSProperties;
  return (
    <span
      aria-hidden
      style={hue}
      className="flex size-4 shrink-0 items-center justify-center rounded-sm bg-[oklch(from_var(--muted-foreground)_l_0.13_var(--project-hue)_/_0.16)] text-[8px] leading-none font-bold text-[oklch(from_var(--muted-foreground)_l_0.13_var(--project-hue))]"
    >
      {projectMonogram(project)}
    </span>
  );
}
