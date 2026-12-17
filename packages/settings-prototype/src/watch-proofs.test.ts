import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { runWatchProof, watchProofs } from "./watch-proofs";

describe("the daemon sees a change of a settings file on the disk", () => {
  for (const proof of watchProofs) {
    it.live(proof.name, () =>
      Effect.map(runWatchProof(proof), (result) => assert.include(["proved", "skipped"], result)),
    );
  }
});
