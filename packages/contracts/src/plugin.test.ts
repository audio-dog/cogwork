import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { PluginOverview, pluginContributionId, pluginRequiringConnection } from "./plugin";

describe("Plugin contract", () => {
  it.effect("answers the one Plugin requiring a Connection system, or none", () =>
    Effect.gen(function* () {
      const overview = yield* Schema.decodeEffect(PluginOverview)({
        plugins: [
          {
            pluginId: "linear",
            name: "Linear",
            summary: "Linear tools",
            record: null,
            resolvedIdentity: "linear@1",
            requiredConnections: ["linear"],
            contributions: [],
            manifestFailure: null,
          },
        ],
      });

      assert.strictEqual(pluginRequiringConnection(overview, "linear")?.pluginId, "linear");
      assert.strictEqual(pluginRequiringConnection(overview, "github"), null);
    }),
  );

  it("qualifies MCP server identities with the Plugin authority", () => {
    assert.strictEqual(pluginContributionId("linear", "mcp-server", "linear"), "plugin:linear/mcp/linear");
  });
});
