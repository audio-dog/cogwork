import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const composerSurface = "packages/ui/src/components/composer-surface.tsx";
const composerFolder = "apps/desktop/src/renderer/src/features/composer";

const importsInputGroup = (source) => /["'][^"']*\/input-group["']/.test(source);

const composerSurfaceFaults = (sources) => [
  ...(composerSurface in sources ? [] : [`${composerSurface} does not exist`]),
  ...Object.entries(sources)
    .filter(([file, source]) => file.startsWith(`${composerFolder}/`) && importsInputGroup(source))
    .map(([file]) => `${file} imports input-group`),
];

test("[RD-1036] the package has a composer surface, and the composer does not use the input group", () => {
  const files = globSync([composerSurface, `${composerFolder}/**/*.{ts,tsx}`], { cwd: repoRoot });
  const sources = Object.fromEntries(
    files.map((file) => [file, readFileSync(path.join(repoRoot, file), "utf8")]),
  );

  assert.deepEqual(composerSurfaceFaults(sources), []);
});

test("a missing composer surface and an import of the input group in the composer are faults", () => {
  const importOfInputGroup = 'import { InputGroupTextarea } from "@cogwork/ui/components/input-group";';

  assert.deepEqual(
    composerSurfaceFaults({
      [`${composerFolder}/parts/text-field.tsx`]: importOfInputGroup,
      [`${composerFolder}/composer-card.tsx`]:
        'import { ComposerSurface } from "@cogwork/ui/components/composer-surface";',
      "apps/desktop/src/renderer/src/components/open-item-field.tsx": importOfInputGroup,
    }),
    [`${composerSurface} does not exist`, `${composerFolder}/parts/text-field.tsx imports input-group`],
  );
});
