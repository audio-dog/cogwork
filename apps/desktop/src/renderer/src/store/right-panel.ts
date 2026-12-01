import type { RunId, WorkItemId, WorkspaceId } from "@cogwork/contracts";
import { arrayMove } from "@dnd-kit/sortable";
import { useAtomValue } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";

import { localStorageRuntime } from "./local-storage-runtime";

type ToolKind = "attention" | "activity" | "terminal";

type ToolSurface = { readonly id: ToolKind; readonly kind: ToolKind };

type ItemSurface = {
  readonly id: `item:${string}:${string}`;
  readonly kind: "item";
  readonly workspace: WorkspaceId;
  readonly workItem: WorkItemId;
  readonly runId?: RunId;
};

type FileSurface = {
  readonly id: `file:${string}`;
  readonly kind: "file";
  readonly path: string;
  readonly title: string;
};

type Surface = ToolSurface | ItemSurface | FileSurface;

type SurfaceId = Surface["id"];

const itemSurfaceId = (workspace: WorkspaceId, workItem: WorkItemId) =>
  `item:${workspace}:${workItem}` as const;

const runFields = (run?: RunId) => {
  if (!run) return {};
  return { runId: run };
};

const itemSurface = (workspace: WorkspaceId, workItem: WorkItemId, run?: RunId): ItemSurface => ({
  id: itemSurfaceId(workspace, workItem),
  kind: "item",
  workspace,
  workItem,
  ...runFields(run),
});

const fileSurface = (path: string, title: string): FileSurface => ({
  id: `file:${path}`,
  kind: "file",
  path,
  title,
});

const upsertSurface = (surfaces: readonly Surface[], next: Surface) => {
  const existing = surfaces.findIndex((surface) => surface.id === next.id);
  if (existing === -1) return [...surfaces, next];
  return surfaces.map((surface, index) => (index === existing ? next : surface));
};

const fallbackActiveSurfaceId = (
  surfaces: readonly Surface[],
  closingId: SurfaceId,
  active: SurfaceId | null,
) => {
  if (active !== closingId) return active;
  return surfaces.at(-1)?.id ?? null;
};

const toolKinds: readonly ToolKind[] = ["attention", "activity", "terminal"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isNonEmptyString = (value: unknown): value is string => typeof value === "string" && value.length > 0;

const isToolKind = (value: unknown): value is ToolKind => toolKinds.some((kind) => kind === value);

const isRestorableSurface = (value: unknown): value is Surface => {
  if (!isRecord(value) || !isNonEmptyString(value.id)) return false;
  if (isToolKind(value.kind)) return value.kind === value.id;
  if (value.kind === "item") return isNonEmptyString(value.workspace) && isNonEmptyString(value.workItem);
  if (value.kind === "file") return isNonEmptyString(value.path) && isNonEmptyString(value.title);
  return false;
};

const restoreSurface = (value: unknown) => {
  if (!isRestorableSurface(value)) return null;
  if (value.kind !== "file") return value;
  return fileSurface(value.path, value.title);
};

const restoreSurfaces = (value: unknown) =>
  Array.isArray(value) ? value.flatMap((surface) => restoreSurface(surface) ?? []) : [];

const restoredActive = (surfaces: unknown, active: unknown) => {
  if (!Array.isArray(surfaces) || !isNonEmptyString(active)) return active;
  const surface = surfaces.find((candidate) => isRecord(candidate) && candidate.id === active);
  if (!isRecord(surface) || surface.kind !== "file" || !isNonEmptyString(surface.path)) return active;
  return `file:${surface.path}`;
};

const restoredActiveSurfaceId = (surfaces: readonly Surface[], active: unknown) =>
  (isNonEmptyString(active) ? surfaces.find((surface) => surface.id === active)?.id : undefined) ??
  surfaces.at(-1)?.id ??
  null;

const persistedSurface = (surface: Surface) => {
  if (surface.kind !== "item") return surface;
  return {
    id: surface.id,
    kind: surface.kind,
    workspace: surface.workspace,
    workItem: surface.workItem,
  };
};

const reorderSurfaces = (surfaces: readonly Surface[], activeId: SurfaceId, overId: SurfaceId) => {
  const activeIndex = surfaces.findIndex((surface) => surface.id === activeId);
  const overIndex = surfaces.findIndex((surface) => surface.id === overId);
  if (activeIndex < 0 || overIndex < 0 || activeIndex === overIndex) return surfaces;
  return arrayMove([...surfaces], activeIndex, overIndex);
};

export interface RightPanelState {
  readonly open: boolean;
  readonly maximized: boolean;
  readonly surfaces: readonly Surface[];
  readonly active: SurfaceId | null;
  readonly togglePanel: () => void;
  readonly openItem: (workspace: WorkspaceId, workItem: WorkItemId, run?: RunId) => void;
  readonly openTool: (kind: ToolKind) => void;
  readonly openFile: (path: string, title: string) => void;
  readonly closeSurface: (id: SurfaceId) => void;
  readonly closeOtherSurfaces: (id: SurfaceId) => void;
  readonly closeAllSurfaces: () => void;
  readonly reorderSurface: (activeId: SurfaceId, overId: SurfaceId) => void;
  readonly setActive: (id: SurfaceId) => void;
  readonly toggleMaximized: () => void;
}

type RightPanel = Pick<RightPanelState, "open" | "maximized" | "surfaces" | "active">;

const open = (panel: RightPanel, next: Surface) => ({
  ...panel,
  open: true,
  active: next.id,
  surfaces: upsertSurface(panel.surfaces, next),
});

const StoredRightPanel = Schema.Struct({
  state: Schema.Struct({ surfaces: Schema.Unknown, active: Schema.Unknown }),
});

const storedRightPanelAtom = Atom.kvs({
  runtime: localStorageRuntime,
  key: "right-panel",
  schema: StoredRightPanel,
  defaultValue: () => ({ state: { surfaces: [], active: null } }),
});

const restoreRightPanel = ({ state }: typeof StoredRightPanel.Type): RightPanel => {
  const surfaces = restoreSurfaces(state.surfaces);
  const active = restoredActive(state.surfaces, state.active);
  return {
    open: false,
    maximized: false,
    surfaces,
    active: restoredActiveSurfaceId(surfaces, active),
  };
};

const storedRightPanel = (panel: RightPanel) => ({
  state: { surfaces: panel.surfaces.map(persistedSurface), active: panel.active },
});

const panelAtom = Atom.keepAlive(
  Atom.writable(
    (get) => {
      get.mount(storedRightPanelAtom);
      return restoreRightPanel(get.once(storedRightPanelAtom));
    },
    (ctx, panel: RightPanel) => {
      ctx.setSelf(panel);
      ctx.set(storedRightPanelAtom, storedRightPanel(panel));
    },
  ),
);

const actionsAtom = Atom.keepAlive(
  Atom.make((get) => {
    const update = (change: (panel: RightPanel) => RightPanel) => {
      const panel = get.once(panelAtom);
      const next = change(panel);
      if (next !== panel) get.set(panelAtom, next);
    };
    return {
      togglePanel: () => update((panel) => ({ ...panel, open: !panel.open, maximized: false })),
      openItem: (workspace: WorkspaceId, workItem: WorkItemId, run?: RunId) =>
        update((panel) => open(panel, itemSurface(workspace, workItem, run))),
      openTool: (kind: ToolKind) => update((panel) => open(panel, { id: kind, kind })),
      openFile: (path: string, title: string) => update((panel) => open(panel, fileSurface(path, title))),
      closeSurface: (id: SurfaceId) =>
        update((panel) => {
          const surfaces = panel.surfaces.filter((surface) => surface.id !== id);
          if (surfaces.length === panel.surfaces.length) return panel;
          return { ...panel, surfaces, active: fallbackActiveSurfaceId(surfaces, id, panel.active) };
        }),
      closeOtherSurfaces: (id: SurfaceId) =>
        update((panel) => {
          const surface = panel.surfaces.find((entry) => entry.id === id);
          if (!surface) return panel;
          return { ...panel, surfaces: [surface], active: id };
        }),
      closeAllSurfaces: () => update((panel) => ({ ...panel, surfaces: [], active: null })),
      reorderSurface: (activeId: SurfaceId, overId: SurfaceId) =>
        update((panel) => ({
          ...panel,
          surfaces: reorderSurfaces(panel.surfaces, activeId, overId),
        })),
      setActive: (id: SurfaceId) =>
        update((panel) =>
          panel.surfaces.some((surface) => surface.id === id) ? { ...panel, active: id } : panel,
        ),
      toggleMaximized: () => update((panel) => ({ ...panel, maximized: !panel.maximized })),
    };
  }),
);

export const rightPanelAtom = Atom.make((get): RightPanelState => ({
  ...get(panelAtom),
  ...get(actionsAtom),
}));

export const useRightPanelStore = <A>(selector: (state: RightPanelState) => A) =>
  useAtomValue(rightPanelAtom, selector);
