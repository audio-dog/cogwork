// PROTOTYPE — throwaway. What the Projects menu shows and changes (wayfinder tickets #1535 and
// #1536). The thread list gives it the Projects whose threads it shows, and the Workflow editor
// gives it the Projects of the Workflow document, so the two places have the same menu. Delete this
// file with the other layout-prototype files.

import { createContext, use } from "react";

export interface ProjectScopeValue {
  readonly state: {
    /** The Projects of the scope. Empty is all Projects. */
    readonly scope: ReadonlyArray<string>;
    readonly pinned: ReadonlyArray<string>;
  };
  readonly actions: {
    readonly setScope: (projects: ReadonlyArray<string>) => void;
    readonly toggleScope: (project: string) => void;
    readonly togglePin: (project: string) => void;
  };
  readonly meta: {
    /** The words for the row of all Projects. */
    readonly allLabel: string;
  };
}

export const ProjectScopeContext = createContext<ProjectScopeValue | null>(null);

export function useProjectScope() {
  const value = use(ProjectScopeContext);
  if (!value) throw new Error("useProjectScope needs the Projects of a thread list or of a Workflow");
  return value;
}
