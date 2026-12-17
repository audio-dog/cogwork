// PROTOTYPE for cogwork issue 1744. Make `results/summary.json` from the result files in `out/`.
// The wire logs stay local: they hold paths and account data of the person.
//   node summarize.mjs
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { HERE, OUT } from "./lib.mjs";

const rows = readdirSync(OUT)
  .filter((name) => name.endsWith(".json") && !name.includes(".keep.") && !name.startsWith("smoke."))
  .toSorted()
  .map((name) => {
    const result = JSON.parse(readFileSync(join(OUT, name), "utf8"));
    return {
      script: name.split(".")[0],
      id: result.id ?? name.replace(/\.json$/u, ""),
      pass: result.pass === true,
      ...(result.blocked ? { blockedByTheSpendLimit: true } : {}),
      seconds: result.seconds,
      note: result.note,
      ...(result.thrown ? { thrown: result.thrown } : {}),
    };
  });
mkdirSync(join(HERE, "results"), { recursive: true });
writeFileSync(join(HERE, "results", "summary.json"), `${JSON.stringify(rows, null, 2)}\n`);
for (const row of rows)
  console.log(
    `${row.pass ? "PASS" : "FAIL"}${row.blockedByTheSpendLimit ? " (part blocked)" : ""} ${row.id}: ${row.note ?? ""}`,
  );
