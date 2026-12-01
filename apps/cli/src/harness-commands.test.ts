import {
  defaultControlStore,
  HarnessEnablement,
  HarnessName,
  HarnessReadiness,
  HarnessReadinessItem,
  HarnessState,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";

import { formatHarnesses, formatOfflineHarnesses } from "./harness-commands";

const item = (name: string, enabled: boolean) =>
  HarnessReadinessItem.make({
    harness: HarnessName.make(name),
    enabled,
    version: null,
    state: HarnessState.cases.Ready.make({}),
  });

describe("Harness commands", () => {
  it("preserves Harness registry order", () => {
    const readiness = HarnessReadiness.make({
      harnesses: [item("codex", true), item("cursor", false)],
      checkedAtMillis: 0,
    });

    assert.strictEqual(formatHarnesses(readiness), "codex\tenabled\tReady\ncursor\tdisabled\tReady");
  });

  it("labels daemon-only readiness when the daemon is offline", () => {
    const controlStore = {
      ...defaultControlStore,
      harnessSettings: [HarnessEnablement.make({ harness: HarnessName.make("cursor"), enabled: false })],
    };

    assert.strictEqual(
      formatOfflineHarnesses(controlStore),
      "readiness\tneeds a daemon\nunlisted Harnesses\tenabled\ncursor\tdisabled\tneeds a daemon",
    );
  });
});
