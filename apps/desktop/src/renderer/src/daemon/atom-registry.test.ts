import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Atom from "effect/reactivity/Atom";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as Ref from "effect/Ref";

import { primeRootAtoms } from "./atom-registry";
import { harnessCatalogsAtom, harnessReadinessAtom } from "./atoms";

describe("primeRootAtoms", () => {
  it.effect("awaits the blocking atom without awaiting the background atom", () =>
    Effect.gen(function* () {
      const registry = AtomRegistry.make();
      const started = yield* Ref.make<ReadonlyArray<string>>([]);
      const neverReleased = yield* Deferred.make<void>();
      const blocking = Atom.make(Effect.succeed("catalogs"));
      const background = Atom.make(
        Ref.update(started, (current) => [...current, "readiness"]).pipe(
          Effect.andThen(Deferred.await(neverReleased)),
        ),
      );

      assert.strictEqual(
        yield* Effect.promise(() => primeRootAtoms(registry, blocking, background)),
        "catalogs",
      );
      assert.deepStrictEqual(yield* Ref.get(started), ["readiness"]);
      assert.isTrue(registry.get(background).waiting);
      assert.isTrue(harnessCatalogsAtom.keepAlive);
      assert.isTrue(harnessReadinessAtom.keepAlive);
      registry.dispose();
    }),
  );
});
