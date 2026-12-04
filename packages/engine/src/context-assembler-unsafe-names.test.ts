import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { make } from "./context-assembler";
import { config, type CopyCall, request, stubFs } from "./context-assembler-fixtures";

describe("ContextAssembler.assemble", () => {
  it.effect.each<{ readonly operatingInstructions: string; readonly files: Record<string, string> }>([
    {
      operatingInstructions: "../../etc",
      files: { "/engine/operating-instructions/../../etc/INSTRUCTIONS.md": "somebody else's file" },
    },
    { operatingInstructions: "nested/package", files: {} },
  ])(
    "rejects the Operating Instructions name $operatingInstructions as more than a single path segment",
    ({ operatingInstructions, files }) =>
      Effect.gen(function* () {
        const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
        const assembler = make(config, stubFs(files, copies));

        const error = yield* Effect.flip(assembler.assemble({ ...request, operatingInstructions }));

        assert.strictEqual(error._tag, "ContextAssemblerError");
        assert.include(error.message, "single path segment");
        assert.deepStrictEqual(yield* Ref.get(copies), []);
      }),
  );
});
