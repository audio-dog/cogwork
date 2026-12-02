import { type RunId, WorkItemId, WorkspaceId } from "@cogwork/contracts";
import { arrayMove } from "@dnd-kit/sortable";
import { useAtomValue } from "@effect/atom-react";
import * as Option from "effect/Option";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";

import { localStorageRuntime } from "./local-storage-runtime";

const ToolKind = Schema.Literals(["attention", "activity", "terminal"]);
type ToolKind = typeof ToolKind.Type;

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

const itemSurface = (workspace: WorkspaceId, workItem: WorkItemId, run?: RunId): ItemSurface => {
  const surface = { id: itemSurfaceId(workspace, workItem), kind: "item" as const, workspace, workItem };
  return run ? { ...surface, runId: run } : surface;
};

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

const StoredSurface = Schema.Union([
  ...ToolKind.literals.map((kind) => Schema.Struct({ id: Schema.Literal(kind), kind: Schema.Literal(kind) })),
  Schema.Struct({
    id: Schema.TemplateLiteral(["item:", Schema.String, ":", Schema.String]),
    kind: Schema.Literal("item"),
    workspace: WorkspaceId,
    workItem: WorkItemId,
  }),
  Schema.Struct({
    id: Schema.NonEmptyString,
    kind: Schema.Literal("file"),
    path: Schema.NonEmptyString,
    title: Schema.NonEmptyString,
  }),
]);

const decodeStoredSurface = Schema.decodeUnknownOption(StoredSurface);

const restoreSurface = (stored: typeof StoredSurface.Type) =>
  stored.kind === "file" ? fileSurface(stored.path, stored.title) : stored;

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

const closeSurface = (panel: RightPanel, id: SurfaceId) => {
  const surfaces = panel.surfaces.filter((surface) => surface.id !== id);
  if (surfaces.length === panel.surfaces.length) return panel;
  return { ...panel, surfaces, active: fallbackActiveSurfaceId(surfaces, id, panel.active) };
};

const closeOtherSurfaces = (panel: RightPanel, id: SurfaceId) => {
  const surface = panel.surfaces.find((entry) => entry.id === id);
  if (!surface) return panel;
  return { ...panel, surfaces: [surface], active: id };
};

const open = (panel: RightPanel, next: Surface) => ({
  ...panel,
  open: true,
  active: next.id,
  surfaces: upsertSurface(panel.surfaces, next),
});

const StoredRightPanel = Schema.Struct({
  state: Schema.Struct({ surfaces: Schema.Array(Schema.Unknown), active: Schema.Unknown }),
});

const storedRightPanelAtom = Atom.kvs({
  runtime: localStorageRuntime,
  key: "right-panel",
  schema: StoredRightPanel,
  defaultValue: () => ({ state: { surfaces: [], active: null } }),
});

const restoreRightPanel = ({ state }: typeof StoredRightPanel.Type): RightPanel => {
  const stored = state.surfaces.flatMap((surface) => Option.toArray(decodeStoredSurface(surface)));
  const surfaces = stored.map(restoreSurface);
  const active = surfaces[stored.findIndex((surface) => surface.id === state.active)] ?? surfaces.at(-1);
  return { open: false, maximized: false, surfaces, active: active?.id ?? null };
};

const storedRightPanel = (panel: RightPanel) => ({
  state: { surfaces: panel.surfaces.map(persistedSurface), active: panel.active },
});

const readPanel = (get: Atom.AtomContext) => {
  get.mount(storedRightPanelAtom);
  return restoreRightPanel(get.once(storedRightPanelAtom));
};

const panelAtom = Atom.keepAlive(
  Atom.writable(readPanel, (ctx, panel: RightPanel) => {
    ctx.setSelf(panel);
    ctx.set(storedRightPanelAtom, storedRightPanel(panel));
  }),
);

const rightPanelActions = (get: Atom.AtomContext) => {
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
    closeSurface: (id: SurfaceId) => update((panel) => closeSurface(panel, id)),
    closeOtherSurfaces: (id: SurfaceId) => update((panel) => closeOtherSurfaces(panel, id)),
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
};

const actionsAtom = Atom.keepAlive(Atom.make(rightPanelActions));

const rightPanelState = (get: Atom.AtomContext): RightPanelState => {
  const panel = get(panelAtom);
  const actions = get(actionsAtom);
  return { ...panel, ...actions };
};

export const rightPanelAtom = Atom.make(rightPanelState);

export const useRightPanelStore = <A>(selector: (state: RightPanelState) => A) =>
  useAtomValue(rightPanelAtom, selector);
