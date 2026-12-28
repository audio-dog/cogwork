import { evaluateWhen, parseKeybindingWhenExpression } from "@cogwork/contracts";
import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";

import { contextKeysAtom } from "./context-keys";

const platforms = {
  macOS: { platform: "MacIntel", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
  Windows: { platform: "Win32", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
};

const openWindow = (platform: keyof typeof platforms) => {
  vi.stubGlobal("navigator", platforms[platform]);
  return AtomRegistry.make();
};

const valueOf = (registry: AtomRegistry.AtomRegistry, when: string) => {
  const tree = parseKeybindingWhenExpression(when);
  assert.isNotNull(tree);
  return evaluateWhen(tree, registry.get(contextKeysAtom));
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the context keys of the window", () => {
  it.each<{ when: string; platform: keyof typeof platforms; value: boolean }>([
    { when: "isMac && isDesktop && true", platform: "macOS", value: true },
    { when: "isMac && isDesktop && true", platform: "Windows", value: false },
    { when: "isDesktop && !false", platform: "Windows", value: true },
    { when: "isMac || isDesktop", platform: "Windows", value: true },
    { when: "false || !isDesktop", platform: "macOS", value: false },
    { when: "sidebarOpen", platform: "macOS", value: false },
    { when: "!sidebarOpen", platform: "macOS", value: true },
    { when: "constructor", platform: "macOS", value: false },
  ])("[SP-KB-226, SP-KB-227] gives $value for $when on $platform", ({ when, platform, value }) => {
    assert.strictEqual(valueOf(openWindow(platform), when), value);
  });

  it("[SP-KB-Q6] tells a reader of the table when a value changes, and only then", () => {
    const registry = openWindow("macOS");
    const seen: Array<boolean> = [];
    registry.subscribe(contextKeysAtom, () => seen.push(valueOf(registry, "sidebarOpen && isMac")));

    registry.set(contextKeysAtom, { name: "sidebarOpen", value: true });
    registry.set(contextKeysAtom, { name: "sidebarOpen", value: true });
    registry.set(contextKeysAtom, { name: "sidebarOpen", value: false });

    assert.deepStrictEqual(seen, [true, false]);
  });

  it("[SP-KB-227] keeps the value of a constant when a caller sets it", () => {
    const registry = openWindow("macOS");
    registry.set(contextKeysAtom, { name: "true", value: false });
    assert.isTrue(valueOf(registry, "true"));
  });

  it.effect("[SP-KB-Q6] keeps a value while the table has no reader", () =>
    Effect.gen(function* () {
      const registry = openWindow("macOS");
      registry.set(contextKeysAtom, { name: "sidebarOpen", value: true });
      yield* Effect.yieldNow;
      assert.isTrue(valueOf(registry, "sidebarOpen"));
    }),
  );
});
