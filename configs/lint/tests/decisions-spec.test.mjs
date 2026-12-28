import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");
const recordsOf = (folder) =>
  globSync(`${folder}/*.json`, { cwd: repoRoot }).flatMap((file) => JSON.parse(readText(file)));
const isInCheckout = (file) => existsSync(path.join(repoRoot, file));

const isDeletionRow = ({ id }) => id.startsWith("RD-");
const deletionRows = recordsOf("docs/decisions/rows").filter(isDeletionRow);

const areaFaults = (areas, exists) =>
  areas.length === 0
    ? ["docs/decisions/areas has no record"]
    : areas.map(({ spec, slug }) => `docs/spec/${spec}/${slug}.md`).filter((file) => !exists(file));

test("[DC-05] each area of a spec has its file in the folder of the spec", () => {
  assert.deepEqual(areaFaults(recordsOf("docs/decisions/areas"), isInCheckout), []);
});

test("an area with no file, and a folder with no area, are faults", () => {
  const areas = [
    { spec: "chat", slug: "threads" },
    { spec: "workflows", slug: "editor" },
  ];

  assert.deepEqual(
    areaFaults(areas, (file) => file === "docs/spec/chat/threads.md"),
    ["docs/spec/workflows/editor.md"],
  );
  assert.deepEqual(
    areaFaults([], () => true),
    ["docs/decisions/areas has no record"],
  );
});

const routesWithNoDeletionRow = (files, rows) =>
  files
    .map((file) => `routes/${path.basename(file)}`)
    .filter((route) => !rows.some(({ words }) => words.includes(`\`${route}\``)));

test("[DC-16] a deletion row names each prototype route", () => {
  const files = globSync("apps/desktop/src/renderer/src/routes/*-prototype.tsx", { cwd: repoRoot });

  assert.deepEqual(routesWithNoDeletionRow(files, deletionRows), []);
});

test("a prototype route that no deletion row names is a fault", () => {
  const rows = [{ words: "`routes/layout-prototype.tsx` | 64 | `/layout-prototype`" }];

  assert.deepEqual(
    routesWithNoDeletionRow(["src/routes/layout-prototype.tsx", "src/routes/new-prototype.tsx"], rows),
    ["routes/new-prototype.tsx"],
  );
});

const structureCheckPlace =
  /kind: "structure-check",\s*pathspecs: \[":\(glob\)configs\/lint\/tests\/\*\.test\.mjs"\]/;

const hasDeletionProof = ({ proof }) => proof === "structure-check" || Boolean(proof?.none?.trim());

const deletionProofFaults = (rows, proofNames) => [
  ...(rows.length === 0 ? ["docs/decisions/rows has no deletion row"] : []),
  ...rows.filter((row) => !hasDeletionProof(row)).map(({ id }) => `${id} has no structure check`),
  ...(structureCheckPlace.test(proofNames)
    ? []
    : ["the place of a structure check is not configs/lint/tests/*.test.mjs"]),
];

test("[MA-820] the proof of each deletion row is a structure check, or none with a reason", () => {
  const proofNames = readText("packages/decisions/src/proof-names.ts");

  assert.deepEqual(deletionProofFaults(deletionRows, proofNames), []);
});

test("a deletion row with a different proof, no deletion row, and a different place are faults", () => {
  const place = 'kind: "structure-check",\n    pathspecs: [":(glob)configs/lint/tests/*.test.mjs"],';
  const rows = [
    { id: "RD-01", proof: "structure-check" },
    { id: "RD-02", proof: { none: "a finding" } },
    { id: "RD-03", proof: "module-test" },
    { id: "RD-04", proof: { none: " " } },
  ];

  assert.deepEqual(deletionProofFaults(rows, place), [
    "RD-03 has no structure check",
    "RD-04 has no structure check",
  ]);
  assert.deepEqual(deletionProofFaults([], place.replace("lint/tests", "lint/checks")), [
    "docs/decisions/rows has no deletion row",
    "the place of a structure check is not configs/lint/tests/*.test.mjs",
  ]);
});
