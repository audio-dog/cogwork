import { RunId, WorkItemId, WorkspaceId } from "@cogwork/contracts";
import { assert, beforeEach, describe, expect, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as Schema from "effect/Schema";

import { rightPanelAtom } from "./right-panel";

const storageEntries = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => storageEntries.get(key) ?? null,
  setItem: (key: string, value: string) => storageEntries.set(key, value),
  removeItem: (key: string) => storageEntries.delete(key),
});

const registry = AtomRegistry.make();
const panel = () => registry.get(rightPanelAtom);

const workspace = (id: string) => WorkspaceId.make(id);
const workItem = (id: string) => WorkItemId.make(id);
const runId = (id: string) => RunId.make(id);
const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));
const decodeJson = Schema.decodeUnknownEffect(Schema.fromJsonString(Schema.Unknown));
const itemFields = (ws: string, id: string) => ({
  kind: "item" as const,
  workspace: workspace(ws),
  workItem: workItem(id),
});
const item = (ws: string, id: string) => expect.objectContaining(itemFields(ws, id));

const surfaceIdAt = (index: number) => {
  const surface = panel().surfaces[index];
  if (!surface) throw new Error(`Missing surface at index ${index}`);
  return surface.id;
};

const reset = () => {
  storageEntries.clear();
  registry.reset();
};

const restoredPanel = (text: string) => {
  reset();
  storageEntries.set("right-panel", text);
  return panel();
};

const restore = <Persisted>(persisted: Persisted) =>
  encodeJson({ state: persisted, version: 0 }).pipe(Effect.map(restoredPanel));

describe("right-panel store", () => {
  beforeEach(reset);

  it("starts closed with no surfaces", () => {
    const state = panel();
    expect(state.open).toBe(false);
    expect(state.surfaces).toEqual([]);
    expect(state.active).toBeNull();
  });

  it("focuses an existing Tool surface instead of adding it twice", () => {
    const { openTool, setActive } = panel();
    openTool("attention");
    openTool("activity");
    setActive("activity");
    openTool("attention");

    const state = panel();
    expect(state.surfaces.map((surface) => surface.id)).toEqual(["attention", "activity"]);
    expect(state.active).toBe("attention");
  });

  it("reorders Tool and Subject surfaces freely", () => {
    const { openItem, openTool, reorderSurface } = panel();
    openTool("attention");
    openItem(workspace("acme"), workItem("#50"));
    openTool("activity");

    reorderSurface("activity", "attention");
    reorderSurface("item:acme:#50", "attention");

    expect(panel().surfaces.map((surface) => surface.id)).toEqual(["activity", "item:acme:#50", "attention"]);
  });

  it("keeps the order when a reordered surface is absent or already in place", () => {
    const { openTool, reorderSurface } = panel();
    openTool("attention");
    openTool("activity");

    reorderSurface("attention", "attention");
    reorderSurface("item:acme:#50", "attention");
    reorderSurface("attention", "item:acme:#50");

    expect(panel().surfaces.map((surface) => surface.id)).toEqual(["attention", "activity"]);
  });

  it("closes a Tool surface and clears active when it was the last tab", () => {
    const { openTool, closeSurface } = panel();
    openTool("terminal");
    closeSurface("terminal");

    const state = panel();
    expect(state.surfaces).toEqual([]);
    expect(state.active).toBeNull();
  });

  it("opens the panel and focuses an item tab when the item opens", () => {
    panel().openItem(workspace("acme"), workItem("#50"));
    const state = panel();
    expect(state.open).toBe(true);
    expect(state.active).toBe(surfaceIdAt(0));
    expect(state.surfaces).toEqual([item("acme", "#50")]);
  });

  it("focuses the existing tab on a second open of the same item", () => {
    const { openItem, setActive } = panel();
    openItem(workspace("acme"), workItem("#50"));
    openItem(workspace("acme"), workItem("#51"));
    setActive(surfaceIdAt(1));
    openItem(workspace("acme"), workItem("#50"));
    const state = panel();
    expect(state.surfaces).toEqual([item("acme", "#50"), item("acme", "#51")]);
    expect(state.active).toBe(surfaceIdAt(0));
  });

  it("open resets a run pin", () => {
    const { openItem } = panel();
    openItem(workspace("acme"), workItem("#50"), runId("run-1"));
    openItem(workspace("acme"), workItem("#50"));

    expect(panel().surfaces).toEqual([item("acme", "#50")]);
  });

  it("focus preserves a run pin", () => {
    const { openItem, openTool, setActive } = panel();
    openItem(workspace("acme"), workItem("#50"), runId("run-1"));
    openTool("attention");
    setActive(surfaceIdAt(0));

    expect(panel().surfaces).toContainEqual(
      expect.objectContaining({
        kind: "item",
        workspace: workspace("acme"),
        workItem: workItem("#50"),
        runId: runId("run-1"),
      }),
    );
    expect(panel().surfaces.map((surface) => surface.id)).toEqual([surfaceIdAt(0), "attention"]);
  });

  it("tells apart the same work item id in different workspaces", () => {
    const { openItem } = panel();
    openItem(workspace("acme"), workItem("#50"));
    openItem(workspace("beta"), workItem("#50"));
    const state = panel();
    expect(state.surfaces).toEqual([item("acme", "#50"), item("beta", "#50")]);
    expect(state.active).toBe(surfaceIdAt(1));
  });

  it("keeps item tabs open until they are closed", () => {
    const { openItem, openTool, setActive, closeSurface } = panel();
    openItem(workspace("acme"), workItem("#50"));
    openTool("attention");
    setActive("attention");
    expect(panel().surfaces).toContainEqual(item("acme", "#50"));
    closeSurface(surfaceIdAt(0));
    expect(panel().surfaces.map((surface) => surface.id)).toEqual(["attention"]);
  });

  it("falls back to the last remaining tab when the active item closes", () => {
    const { openItem, closeSurface } = panel();
    openItem(workspace("acme"), workItem("#50"));
    openItem(workspace("acme"), workItem("#51"));
    closeSurface(surfaceIdAt(1));
    const state = panel();
    expect(state.surfaces).toEqual([item("acme", "#50")]);
    expect(state.active).toBe(surfaceIdAt(0));
  });

  it("keeps the active tab when a different item closes", () => {
    const { openItem, setActive, closeSurface } = panel();
    openItem(workspace("acme"), workItem("#50"));
    openItem(workspace("acme"), workItem("#51"));
    const firstId = surfaceIdAt(0);
    setActive(firstId);
    closeSurface(surfaceIdAt(1));
    expect(panel().active).toBe(firstId);
  });

  it("keeps only the selected tab when closing other tabs", () => {
    const { closeOtherSurfaces, openItem, openTool } = panel();
    openTool("attention");
    openTool("activity");
    openItem(workspace("acme"), workItem("#50"));
    closeOtherSurfaces("activity");

    const state = panel();
    expect(state.surfaces.map((surface) => surface.id)).toEqual(["activity"]);
    expect(state.active).toBe("activity");
  });

  it("empties the panel without closing it when closing all tabs", () => {
    const { closeAllSurfaces, openItem, openTool } = panel();
    openTool("attention");
    openItem(workspace("acme"), workItem("#50"));
    closeAllSurfaces();

    const state = panel();
    expect(state.open).toBe(true);
    expect(state.surfaces).toEqual([]);
    expect(state.active).toBeNull();
  });

  it("toggling the panel clears the maximized state", () => {
    const { toggleMaximized, togglePanel } = panel();
    toggleMaximized();
    expect(panel().maximized).toBe(true);
    togglePanel();
    const state = panel();
    expect(state.open).toBe(true);
    expect(state.maximized).toBe(false);
  });

  it("closing the panel resets open and maximized", () => {
    const { openItem, toggleMaximized, togglePanel } = panel();
    openItem(workspace("acme"), workItem("#50"));
    toggleMaximized();
    togglePanel();
    const state = panel();
    expect(state.open).toBe(false);
    expect(state.maximized).toBe(false);
  });

  it.effect("persists assembled surfaces and active tab without panel state or run pins", () =>
    Effect.gen(function* () {
      const { openItem, openTool } = panel();
      openTool("attention");
      openItem(workspace("acme"), workItem("#50"), runId("run-1"));

      const persisted = yield* decodeJson(storageEntries.get("right-panel") ?? "");

      assert.deepStrictEqual(persisted, {
        state: {
          surfaces: [
            { id: "attention", kind: "attention" },
            {
              id: "item:acme:#50",
              kind: "item",
              workspace: workspace("acme"),
              workItem: workItem("#50"),
            },
          ],
          active: surfaceIdAt(1),
        },
      });

      registry.reset();

      const state = panel();
      assert.strictEqual(state.open, false);
      assert.strictEqual(state.maximized, false);
      assert.deepStrictEqual(state.surfaces, [
        { id: "attention", kind: "attention" },
        { id: "item:acme:#50", kind: "item", workspace: workspace("acme"), workItem: workItem("#50") },
      ]);
      assert.strictEqual(state.active, "item:acme:#50");
    }),
  );
});

describe("restoring persisted surfaces", () => {
  it.effect("keeps the surfaces it recognises", () =>
    Effect.gen(function* () {
      const state = yield* restore({
        surfaces: [
          { id: "terminal", kind: "terminal" },
          {
            id: "file:~/a/SKILL.md",
            kind: "file",
            path: "~/a/SKILL.md",
            title: "SKILL.md",
          },
        ],
        active: "terminal",
      });
      assert.deepStrictEqual(
        state.surfaces.map((surface) => surface.kind),
        ["terminal", "file"],
      );
      assert.strictEqual(state.active, "terminal");
    }),
  );

  it.effect("canonicalizes a legacy file tab before the same path opens again", () =>
    Effect.gen(function* () {
      const path = "~/a/SKILL.md";
      const state = yield* restore({
        surfaces: [
          {
            id: "file:plugin:skill-id",
            kind: "file",
            path,
            title: "SKILL.md",
          },
          { id: "terminal", kind: "terminal" },
        ],
        active: "file:plugin:skill-id",
      });

      assert.deepStrictEqual(
        state.surfaces.map((surface) => surface.id),
        [`file:${path}`, "terminal"],
      );
      assert.strictEqual(state.active, `file:${path}`);

      state.openFile(path, "SKILL.md");
      assert.deepStrictEqual(
        panel().surfaces.map((surface) => surface.id),
        [`file:${path}`, "terminal"],
      );
    }),
  );

  it.effect("drops a surface kind it does not know", () =>
    Effect.gen(function* () {
      const state = yield* restore({ surfaces: [{ id: "wat", kind: "wat" }], active: "wat" });
      assert.deepStrictEqual(state.surfaces, []);
      assert.isNull(state.active);
    }),
  );

  it.effect("drops a file surface missing its fields", () =>
    Effect.gen(function* () {
      const state = yield* restore({ surfaces: [{ id: "file:x", kind: "file" }], active: "file:x" });
      assert.deepStrictEqual(state.surfaces, []);
    }),
  );

  it.effect("survives surfaces that are not an array", () =>
    Effect.gen(function* () {
      const state = yield* restore({ surfaces: "nope", active: 7 });
      assert.deepStrictEqual(state.surfaces, []);
      assert.isNull(state.active);
    }),
  );

  it.effect("falls back to the last surface when the active id is stale", () =>
    Effect.gen(function* () {
      const state = yield* restore({
        surfaces: [{ id: "activity", kind: "activity" }],
        active: "gone",
      });
      assert.strictEqual(state.active, "activity");
    }),
  );
});
