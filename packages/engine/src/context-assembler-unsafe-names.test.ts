import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { make } from "./context-assembler";
import { config, type CopyCall, request, stubFs } from "./context-assembler-fixtures";

describe("ContextAssembler.assemble", () => {
  it.effect("rejects an Operating Instructions name that would escape its base", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const files = { "/engine/operating-instructions/../../etc/INSTRUCTIONS.md": "somebody else's file" };
      const assembler = make(config, stubFs(files, copies));

      const error = yield* Effect.flip(
        assembler.assemble({ ...request, operatingInstructions: "../../etc" }),
      );

      assert.strictEqual(error._tag, "ContextAssemblerError");
      assert.include(error.message, "single path segment");
      assert.deepStrictEqual(yield* Ref.get(copies), []);
    }),
  );

  it.effect("rejects an Operating Instructions name containing a path separator", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const assembler = make(config, stubFs({}, copies));

      const error = yield* Effect.flip(
        assembler.assemble({ ...request, operatingInstructions: "nested/package" }),
      );

      assert.strictEqual(error._tag, "ContextAssemblerError");
      assert.include(error.message, "single path segment");
      assert.deepStrictEqual(yield* Ref.get(copies), []);
    }),
  );
});
