import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");

const missingFiles = (folder, names) =>
  names.map((name) => `${folder}/${name}`).filter((file) => !existsSync(path.join(repoRoot, file)));

test("[RD-937, RD-938, RD-940, RD-941, RD-942] the kept root files of the renderer stay", () => {
  const missing = missingFiles("apps/desktop/src/renderer", [
    "src/app.tsx",
    "src/env.d.ts",
    "src/routeTree.gen.ts",
    "src/router.tsx",
    "index.html",
  ]);

  assert.deepEqual(missing, []);
});

test("[RD-922, RD-924, RD-925, RD-926] the kept files of the daemon client stay", () => {
  const missing = missingFiles("apps/desktop/src/renderer/src/daemon", [
    "atom-registry.ts",
    "electron-bridge.ts",
    "process-health.ts",
    "protocol.ts",
  ]);

  assert.deepEqual(missing, []);
});

test("[RD-930, RD-934] the localStorage runtime and the settle test helper stay", () => {
  const missing = missingFiles("apps/desktop/src/renderer/src", [
    "store/local-storage-runtime.ts",
    "testing/settle.ts",
  ]);

  assert.deepEqual(missing, []);
});

test("[RD-1001, RD-1002, RD-1003, RD-1006, RD-1007, RD-1008, RD-1009, RD-1013, RD-1014, RD-1015, RD-1016, RD-1017, RD-1019] the kept files of the main process stay", () => {
  const missing = missingFiles("apps/desktop/src/main", [
    "daemon-bridge.ts",
    "data-folder.ts",
    "desktop-environment.ts",
    "engine-supervisor-fixtures.ts",
    "engine-supervisor-output.ts",
    "engine-supervisor-profile.ts",
    "engine-supervisor.ts",
    "logger.ts",
    "process-health.ts",
    "quit.ts",
    "socket-fixtures.ts",
    "socket-probe.ts",
    "wait-for-socket.ts",
  ]);

  assert.deepEqual(missing, []);
});

test("[RD-1022, RD-1025] the preload types and the shared health functions stay", () => {
  const missing = missingFiles("apps/desktop/src", ["preload/index.d.ts", "shared/process-health.ts"]);

  assert.deepEqual(missing, []);
});

test("[RD-1030] the 45 kept primitives of packages/ui stay", () => {
  const missing = missingFiles("packages/ui/src/components", [
    "alert-dialog.tsx",
    "alert.tsx",
    "attachment.tsx",
    "badge.tsx",
    "brand-icons.tsx",
    "bubble.tsx",
    "button.tsx",
    "card.tsx",
    "checkbox.tsx",
    "code-block.tsx",
    "collapsible.tsx",
    "combobox.tsx",
    "context-menu.tsx",
    "dialog.tsx",
    "dropdown-menu.tsx",
    "empty.tsx",
    "field.tsx",
    "hover-card.tsx",
    "input-group.tsx",
    "input.tsx",
    "item.tsx",
    "label.tsx",
    "marker.tsx",
    "menubar.tsx",
    "message-scroller.tsx",
    "message.tsx",
    "popover.tsx",
    "progress.tsx",
    "radio-group.tsx",
    "resizable.tsx",
    "scroll-area.tsx",
    "select.tsx",
    "separator.tsx",
    "sheet.tsx",
    "sidebar.tsx",
    "skeleton.tsx",
    "spinner.tsx",
    "switch.tsx",
    "table.tsx",
    "tabs.tsx",
    "textarea.tsx",
    "toggle-group.tsx",
    "toggle.tsx",
    "tooltip.tsx",
    "trace.tsx",
  ]);

  assert.deepEqual(missing, []);
});

test("[RD-1038] the hooks folder of packages/ui stays", () => {
  assert.deepEqual(missingFiles("packages/ui/src/hooks", ["use-mobile.ts", ".gitkeep"]), []);
});

test("[RD-1106] the desktop app depends on electron-window-state, and main/window.ts imports it", () => {
  const { dependencies } = JSON.parse(readText("apps/desktop/package.json"));

  assert.ok(
    dependencies["electron-window-state"],
    "apps/desktop/package.json has no dependency electron-window-state",
  );
  assert.match(
    readText("apps/desktop/src/main/window.ts"),
    /^import .+ from "electron-window-state";$/m,
    "apps/desktop/src/main/window.ts does not import electron-window-state",
  );
});
