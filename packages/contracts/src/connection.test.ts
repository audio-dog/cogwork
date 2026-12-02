import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import {
  Connection,
  ConnectionEstablishment,
  ConnectionId,
  connectionIdOf,
  ConnectionSource,
  connectionSystemOf,
} from "./connection";
import { assertRejected } from "./schema-rejection-fixtures";

const SourceInput = Data.taggedEnum<typeof ConnectionSource.Encoded>();

describe("Connection", () => {
  it.effect("identifies one system account binding", () =>
    Effect.gen(function* () {
      const id = connectionIdOf("linear", "acme");
      const connection = yield* Schema.decodeEffect(Connection)({
        id,
        system: "linear",
        account: "acme",
        status: "established",
      });

      assert.strictEqual(connection.id, "linear/acme");
      assert.strictEqual(connectionSystemOf(connection.id), "linear");
    }),
  );

  it.effect("decodes API keys as redacted establishment input", () =>
    Effect.gen(function* () {
      const establishment = yield* Schema.decodeEffect(ConnectionEstablishment)({
        system: "github",
        source: SourceInput.ApiKey({ key: "secret" }),
      });

      assert.strictEqual(establishment.source._tag, "ApiKey");
      if (!ConnectionSource.guards.ApiKey(establishment.source)) return;
      assert.strictEqual(Redacted.value(establishment.source.key), "secret");
    }),
  );

  it.effect("decodes the GitHub CLI marker without a typed account", () =>
    Effect.gen(function* () {
      const establishment = yield* Schema.decodeEffect(ConnectionEstablishment)({
        system: "github",
        source: SourceInput.GitHubCli(),
      });

      assert.deepStrictEqual(establishment, {
        system: "github",
        source: ConnectionSource.cases.GitHubCli.make({}),
      });
    }),
  );

  it.effect("requires Linear establishments to name an account", () =>
    assertRejected(
      Schema.decodeUnknownEffect(ConnectionEstablishment)({ system: "linear", source: SourceInput.Stored() }),
      '["account"]',
    ),
  );

  it.effect("accepts Granola establishments with a typed account", () =>
    Effect.gen(function* () {
      const establishment = yield* Schema.decodeEffect(ConnectionEstablishment)({
        system: "granola",
        account: "person@example.com",
        source: SourceInput.ApiKey({ key: "grn_secret" }),
      });

      if (establishment.system !== "granola") assert.fail("Expected Granola establishment");
      assert.strictEqual(connectionIdOf("granola", establishment.account), "granola/person@example.com");
    }),
  );

  it.effect.each(["slack", "notion", "magic-patterns"] as const)(
    "accepts %s only through a saved browser grant",
    (system) =>
      Effect.gen(function* () {
        const decode = Schema.decodeUnknownEffect(ConnectionEstablishment);
        const establishment = yield* decode({
          system,
          account: "T-STUB",
          source: SourceInput.Stored(),
        });

        assert.deepStrictEqual(establishment, {
          system,
          account: "T-STUB",
          source: ConnectionSource.cases.Stored.make({}),
        });
        yield* assertRejected(
          decode({ system, account: "T-STUB", source: SourceInput.ApiKey({ key: "secret" }) }),
          'Expected "Stored"',
        );
      }),
  );

  it.effect("rejects ids without a known system and account", () =>
    Effect.gen(function* () {
      const decode = Schema.decodeEffect(ConnectionId);
      const knownSystemAndAccount = String.raw`^(github|linear|granola|slack|notion|magic-patterns)\/.+$`;
      yield* assertRejected(decode("unbound"), knownSystemAndAccount);
      yield* assertRejected(decode("linear/"), knownSystemAndAccount);
      yield* assertRejected(decode("unknown/acme"), knownSystemAndAccount);
    }),
  );
});
