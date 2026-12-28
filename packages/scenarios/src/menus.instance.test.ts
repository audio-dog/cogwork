import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { ClipboardVerbs } from "./abilities/clipboard.mjs";
import type { MenuVerbs, WindowState } from "./abilities/menus.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { addProbe, hashOfMachineClipboard, readFields, selectField } from "./clipboard-probe.mjs";
import { isMac, openMenu, readMenuEvents, setWindowSize, viewMenu } from "./menus-probe.mjs";
import { rejectionOf } from "./rejection-of.ts";
import { applicationOf, type Cogwork } from "./start-cogwork.mjs";
import { waitUntil } from "./wait-until.mjs";

type MenuCogwork = Cogwork & ClipboardVerbs & MenuVerbs;

const click = (cogwork: MenuCogwork, ...path: ReadonlyArray<string>) =>
  Effect.promise(() => cogwork.clickMenuItem(path));

const windowReaches = (cogwork: MenuCogwork, name: keyof WindowState, value: boolean | number) =>
  Effect.promise(() =>
    waitUntil(
      () => cogwork.windowState().then((state) => state[name] === value),
      "15 seconds",
      `\`${name}\` did not become ${value}`,
    ),
  );

const checkMenuBar = Effect.fn("checkMenuBar")(function* (cogwork: MenuCogwork) {
  const menus = yield* Effect.promise(() => cogwork.menu());
  assert.deepStrictEqual<object | undefined>(
    menus.find(({ label }) => label === "View"),
    viewMenu,
  );
});

const checkRightClickMenu = Effect.fn("checkRightClickMenu")(function* (cogwork: MenuCogwork) {
  const app = applicationOf(cogwork);
  assert.isUndefined(yield* Effect.promise(() => cogwork.contextMenu()));

  const items = [
    { label: "First" },
    { label: "Second" },
    { label: "Not there", visible: false },
    { label: "Not enabled", enabled: false },
  ];
  yield* Effect.all(
    [click(cogwork, "First"), Effect.promise(() => openMenu(app, items)).pipe(Effect.delay("300 millis"))],
    { concurrency: "unbounded" },
  );
  assert.deepStrictEqual(yield* Effect.promise(() => readMenuEvents(app)), ["click First", "closed"]);
  const entry = { key: undefined, role: undefined, enabled: true, items: [] };
  assert.deepStrictEqual<object | undefined>(yield* Effect.promise(() => cogwork.contextMenu()), [
    { ...entry, label: "First" },
    { ...entry, label: "Second" },
    { ...entry, label: "Not enabled", enabled: false },
  ]);
  assert.propertyVal(
    yield* rejectionOf(() => cogwork.clickMenuItem(["Second"])),
    "message",
    '`clickMenuItem` waited 5 seconds for the item ["Second"]. The menu bar does not have this path, and no open right-click menu has it.',
  );

  yield* Effect.promise(() => openMenu(app, items));
  assert.propertyVal(
    yield* rejectionOf(() => cogwork.clickMenuItem(["Not enabled"])),
    "message",
    '`clickMenuItem` waited 5 seconds for the item ["Not enabled"]. The item is not enabled.',
  );
  assert.deepStrictEqual(yield* Effect.promise(() => readMenuEvents(app)), ["click First", "closed"]);
});

const checkClipboardRoles = Effect.fn("checkClipboardRoles")(function* (cogwork: MenuCogwork) {
  const { window } = cogwork;
  const app = applicationOf(cogwork);
  const items = [{ role: "cut" }, { role: "copy" }, { role: "paste" }];
  yield* Effect.promise(() => addProbe(window));
  yield* Effect.promise(() => selectField(window, "probe-field", "a line"));

  yield* Effect.promise(() => openMenu(app, items));
  const entries = yield* Effect.promise(() => cogwork.contextMenu());
  assert.deepStrictEqual(
    entries?.map(({ role }) => role),
    ["cut", "copy", "paste"],
  );
  yield* click(cogwork, "Copy");
  const calls = yield* Effect.promise(() => cogwork.systemCalls());
  assert.deepStrictEqual(calls.at(-1), { kind: "clipboard", text: "a line" });

  yield* Effect.promise(() => openMenu(app, items));
  yield* click(cogwork, "Cut");
  assert.propertyVal(yield* Effect.promise(() => readFields(window)), "field", "");

  yield* Effect.promise(() => openMenu(app, items));
  yield* click(cogwork, "Paste");
  assert.propertyVal(yield* Effect.promise(() => readFields(window)), "field", "a line");
  assert.deepStrictEqual(yield* Effect.promise(() => readMenuEvents(app)), [
    "click First",
    ...Array.from({ length: 5 }, () => "closed"),
  ]);
});

const checkRoleOfSystem = Effect.fn("checkRoleOfSystem")(function* (cogwork: MenuCogwork) {
  const rejection = yield* rejectionOf(() => cogwork.clickMenuItem(["Window", "Zoom"]));
  assert.include(String(rejection), "On macOS only the system does the role `zoom`");
});

const checkWindow = Effect.fn("checkWindow")(function* (cogwork: MenuCogwork) {
  yield* Effect.promise(() => setWindowSize(applicationOf(cogwork), { width: 900, height: 700 }));
  yield* windowReaches(cogwork, "width", 900);
  assert.deepStrictEqual(yield* Effect.promise(() => cogwork.windowState()), {
    width: 900,
    height: 700,
    devToolsOpen: false,
    fullScreen: false,
    minimized: false,
  });

  yield* click(cogwork, "View", "Toggle Developer Tools");
  yield* windowReaches(cogwork, "devToolsOpen", true);

  yield* click(cogwork, "View", "Zoom In");
  assert.isAbove(yield* Effect.promise(() => cogwork.zoom()), 1);
  yield* click(cogwork, "View", "Actual Size");
  assert.strictEqual(yield* Effect.promise(() => cogwork.zoom()), 1);

  yield* click(cogwork, "View", "Toggle Full Screen");
  yield* windowReaches(cogwork, "fullScreen", true);
  yield* click(cogwork, "View", "Toggle Full Screen");
  yield* windowReaches(cogwork, "fullScreen", false);

  yield* click(cogwork, "View", "Toggle Developer Tools");
  yield* windowReaches(cogwork, "devToolsOpen", false);

  yield* click(cogwork, "Window", "Minimize");
  yield* windowReaches(cogwork, "minimized", true);
});

const checkStoppedApp = Effect.fn("checkStoppedApp")(function* (cogwork: MenuCogwork) {
  yield* Effect.promise(() => cogwork.quit());
  const verbs = [
    cogwork.menu,
    cogwork.contextMenu,
    () => cogwork.clickMenuItem(["View", "Zoom In"]),
    cogwork.zoom,
    cogwork.windowState,
  ];
  for (const verb of verbs) {
    assert.propertyVal(yield* rejectionOf<unknown>(verb), "message", "The app of the instance does not run.");
  }
});

describe("the menus of an instance", () => {
  it.live("[AS-2333] gives the menu bar and the right-click menu, and a click does the act of an item", () =>
    Effect.gen(function* () {
      const machine = hashOfMachineClipboard();
      const cogwork = yield* acquireCogwork<ClipboardVerbs & MenuVerbs>();
      yield* checkMenuBar(cogwork);
      yield* checkRightClickMenu(cogwork);
      yield* checkClipboardRoles(cogwork);
      if (isMac) yield* checkRoleOfSystem(cogwork);
      yield* checkWindow(cogwork);
      yield* checkStoppedApp(cogwork);
      assert.isTrue(hashOfMachineClipboard() === machine, "the clipboard of the machine changed");
    }),
  );
});
