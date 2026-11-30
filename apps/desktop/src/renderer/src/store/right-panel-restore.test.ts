import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import { describe, expect, it, vi } from "vitest";

import { rightPanelAtom } from "./right-panel";

const storageEntries = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => storageEntries.get(key) ?? null,
  setItem: (key: string, value: string) => storageEntries.set(key, value),
  removeItem: (key: string) => storageEntries.delete(key),
});

const restore = (persisted: unknown) => {
  storageEntries.clear();
  storageEntries.set("right-panel", JSON.stringify({ state: persisted, version: 0 }));
  const registry = AtomRegistry.make();
  return { registry, state: registry.get(rightPanelAtom) };
};

describe("restoring persisted surfaces", () => {
  it("keeps the surfaces it recognises", () => {
    const { state } = restore({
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
    expect(state.surfaces.map((surface) => surface.kind)).toEqual(["terminal", "file"]);
    expect(state.active).toBe("terminal");
  });

  it("canonicalizes a legacy file tab before the same path opens again", () => {
    const path = "~/a/SKILL.md";
    const { registry, state } = restore({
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

    expect(state.surfaces.map((surface) => surface.id)).toEqual([`file:${path}`, "terminal"]);
    expect(state.active).toBe(`file:${path}`);

    state.openFile(path, "SKILL.md");
    expect(registry.get(rightPanelAtom).surfaces.map((surface) => surface.id)).toEqual([
      `file:${path}`,
      "terminal",
    ]);
  });

  it("drops a surface kind it does not know", () => {
    const { state } = restore({ surfaces: [{ id: "wat", kind: "wat" }], active: "wat" });
    expect(state.surfaces).toEqual([]);
    expect(state.active).toBeNull();
  });

  it("drops a file surface missing its fields", () => {
    const { state } = restore({ surfaces: [{ id: "file:x", kind: "file" }], active: "file:x" });
    expect(state.surfaces).toEqual([]);
  });

  it("survives surfaces that are not an array", () => {
    const { state } = restore({ surfaces: "nope", active: 7 });
    expect(state.surfaces).toEqual([]);
    expect(state.active).toBeNull();
  });

  it("falls back to the last surface when the active id is stale", () => {
    const { state } = restore({
      surfaces: [{ id: "activity", kind: "activity" }],
      active: "gone",
    });
    expect(state.active).toBe("activity");
  });
});
