// PROTOTYPE — throwaway (#1739).
import { useAtom } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";

import type { PrototypeRepository } from "./settings-prototype-page-projects-data";

export type ActionIcon = "play" | "test" | "lint" | "configure" | "build" | "debug";

export interface ActionInput {
  readonly name: string;
  readonly command: string;
  readonly icon: ActionIcon;
  readonly runOnWorktreeCreate: boolean;
  readonly waitForSetup: boolean;
  readonly runOnSettle: boolean;
  readonly stopOnSettle: boolean;
  readonly keybinding: string | null;
  readonly previewUrl: string | null;
}

export interface ProjectAction extends ActionInput {
  readonly id: string;
}

export interface ProjectFileAction {
  readonly name: string;
  readonly command: string;
  readonly icon?: ActionIcon;
  readonly runOnWorktreeCreate?: boolean;
  readonly async?: boolean;
  readonly runOnSettle?: boolean;
  readonly stopOnSettle?: boolean;
  readonly previewUrl?: string;
}

export const emptyActionInput: ActionInput = {
  name: "",
  command: "",
  icon: "play",
  runOnWorktreeCreate: false,
  waitForSetup: false,
  runOnSettle: false,
  stopOnSettle: false,
  keybinding: null,
  previewUrl: null,
};

export const machineLevel = "machine";

export const projectFileActionsByProject = new Map<string, ReadonlyArray<ProjectFileAction>>([
  [
    "prj_cogwork",
    [
      {
        name: "Install",
        command: "pnpm install --frozen-lockfile",
        icon: "configure",
        runOnWorktreeCreate: true,
        async: false,
      },
      { name: "test", command: "pnpm vitest run", icon: "test" },
      {
        name: "Storybook",
        command: "pnpm --filter @cogwork/ui storybook",
        previewUrl: "http://localhost:6006",
      },
      { name: "Clean", command: "pnpm clean", icon: "build", runOnSettle: true, stopOnSettle: true },
    ],
  ],
  [
    "prj_billing",
    [{ name: "Migrate", command: "make migrate", icon: "configure", runOnWorktreeCreate: true }],
  ],
]);

export type ProjectIcon =
  | { readonly kind: "automatic" }
  | { readonly kind: "icon"; readonly name: string; readonly color: string }
  | { readonly kind: "monogram"; readonly text: string; readonly color: string }
  | { readonly kind: "emoji"; readonly emoji: string }
  | { readonly kind: "file"; readonly path: string };

export interface ProjectRecord {
  readonly name: string | null;
  readonly pinned: boolean;
  readonly archived: boolean;
  readonly removed: boolean;
  readonly icon: ProjectIcon;
}

export const defaultProjectRecord: ProjectRecord = {
  name: null,
  pinned: false,
  archived: false,
  removed: false,
  icon: { kind: "automatic" },
};

export const projectFileIconPathByProject = new Map([["prj_cogwork", "apps/desktop/resources/icon.png"]]);

export const threadCountByProject = new Map([
  ["prj_cogwork", 42],
  ["prj_docs", 1],
  ["prj_billing", 7],
]);

export type LayoutCommandKind = "create" | "remove";

export interface LayoutCommand {
  readonly kind: LayoutCommandKind;
  readonly command: string;
}

export const layoutCommandsByProject = new Map<string, ReadonlyArray<LayoutCommand>>([
  [
    "prj_cogwork",
    [
      {
        kind: "create",
        command:
          'git worktree add "$COGWORK_WORKTREE_PATH" -b "$COGWORK_BRANCH" "$COGWORK_BASE_REF"\ncp .env.local "$COGWORK_WORKTREE_PATH/.env.local"\npnpm --dir "$COGWORK_WORKTREE_PATH" install --frozen-lockfile',
      },
      { kind: "remove", command: 'git worktree remove --force "$COGWORK_WORKTREE_PATH"' },
    ],
  ],
  [
    "prj_billing",
    [{ kind: "create", command: './scripts/new-worktree.sh "$COGWORK_WORKTREE_PATH" "$COGWORK_BRANCH"' }],
  ],
]);

interface ProjectsPrototypeState {
  readonly records: Readonly<Record<string, ProjectRecord>>;
  readonly actionsByLevel: Readonly<Record<string, ReadonlyArray<ProjectAction> | undefined>>;
  readonly repositories: Readonly<Record<string, ReadonlyArray<PrototypeRepository>>>;
  readonly ignoredWithNoSetting: Readonly<Record<string, boolean>>;
  readonly approvedCommandText: Readonly<Record<string, string>>;
}

const initialState: ProjectsPrototypeState = {
  records: {},
  actionsByLevel: {
    [machineLevel]: [
      {
        ...emptyActionInput,
        id: "test",
        name: "Test",
        command: "pnpm test",
        icon: "test",
        keybinding: "mod+shift+t",
      },
      { ...emptyActionInput, id: "lint", name: "Lint", command: "pnpm lint", icon: "lint" },
    ],
  },
  repositories: {},
  ignoredWithNoSetting: {},
  approvedCommandText: {
    "prj_cogwork:remove": 'git worktree remove --force "$COGWORK_WORKTREE_PATH"',
  },
};

const projectsPrototypeAtom = Atom.keepAlive(Atom.make<ProjectsPrototypeState>(initialState));

export const approvalKey = (projectId: string, kind: LayoutCommandKind) => `${projectId}:${kind}`;

export function useProjectsPrototype() {
  const [state, setState] = useAtom(projectsPrototypeAtom);
  const patch = (change: Partial<ProjectsPrototypeState>) => setState({ ...state, ...change });
  const recordOf = (projectId: string) => state.records[projectId] ?? defaultProjectRecord;
  return {
    state,
    patch,
    recordOf,
    patchRecord: (projectId: string, change: Partial<ProjectRecord>) => {
      const record = recordOf(projectId);
      patch({ records: { ...state.records, [projectId]: { ...record, ...change } } });
    },
  };
}
