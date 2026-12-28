import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Path from "effect/Path";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { namesInText, textProofPlaces } from "./proof-names.ts";
import { runCommandWith } from "./subprocess.ts";

const placesOf = (kind: string) => textProofPlaces.filter((place) => place.kind === kind);

const idsIn = (kind: string, text: string) =>
  placesOf(kind)
    .flatMap((place) => namesInText(place, "file", text))
    .map(({ id }) => id);

// The script reads this file: an ID in brackets in a line of it would be a proof of that row.
const inBrackets = (ids: string) => `[${ids}]`;

const one = inBrackets("CM-12");
const two = inBrackets("CM-12, CM-13");

describe("the place in which a proof names its rows", () => {
  it.each([
    { name: "a title with one ID", kind: "module-test", text: `it("keeps ${one}", f);`, ids: ["CM-12"] },
    {
      name: "a title with two IDs",
      kind: "module-test",
      text: `it("keeps ${two}", f);`,
      ids: ["CM-12", "CM-13"],
    },
    { name: "a title with `.skip`", kind: "module-test", text: `it.skip("keeps ${one}", f);`, ids: [] },
    { name: "a title with `.todo`", kind: "module-test", text: `it.todo("keeps ${one}");`, ids: [] },
    { name: "a title with `.fixme`", kind: "module-test", text: `test.fixme("keeps ${one}", f);`, ids: [] },
    { name: "a title in a comment", kind: "module-test", text: `// it("keeps ${one}", f);`, ids: [] },
    { name: "a `Proves:` line", kind: "document", text: "Proves: SP-01, SP-08\n", ids: ["SP-01", "SP-08"] },
    {
      name: "a `Proves:` line in a code fence",
      kind: "document",
      text: "```md\nProves: SP-01\n```\n",
      ids: [],
    },
  ])("gives the IDs of $name [MA-813]", ({ kind, text, ids }) => {
    expect(idsIn(kind, text)).toEqual(ids);
  });

  it.effect("is each test file of this package but the two with IDs as test data [MA-813]", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const root = path.resolve(import.meta.dirname, "../../..");
      const run = runCommandWith(yield* ChildProcessSpawner.ChildProcessSpawner);
      const filesOf = (pathspecs: ReadonlyArray<string>) =>
        run("git ls-files", "git", ["ls-files", "--", ...pathspecs], root).pipe(
          Effect.map((listed) =>
            listed.split("\n").filter((file) => /^packages\/decisions\/.*\.test\.ts$/.test(file)),
          ),
        );

      const all = yield* filesOf(["packages/decisions"]);
      const read = yield* filesOf(placesOf("module-test").flatMap(({ pathspecs }) => pathspecs));

      assert.include(read, "packages/decisions/src/report.test.ts");
      assert.deepStrictEqual(
        all.filter((file) => !read.includes(file)),
        ["packages/decisions/src/area-check.test.ts", "packages/decisions/src/proof-names.test.ts"],
      );
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
