import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const features = path.join(repoRoot, "apps/desktop/src/renderer/src/features");
const existing = (files) => files.filter((file) => existsSync(path.join(features, file)));

test("[RD-815] the notification part of the window is in features/app-shell", () => {
  const files = [
    "desktop-notifications.tsx",
    "desktop-notifications.test.ts",
    "app-shell/desktop-notifications.tsx",
  ];

  assert.deepEqual(existing(files), ["app-shell/desktop-notifications.tsx"]);
});
