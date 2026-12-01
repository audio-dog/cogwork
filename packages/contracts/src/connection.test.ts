import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import {
  Connection,
  ConnectionEstablishment,
  ConnectionId,
  connectionIdOf,
  connectionSystemOf,
} from "./connection";
import { assertRejected } from "./schema-rejection-fixtures";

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
        source: { _tag: "ApiKey", key: "secret" },
      });

      assert.strictEqual(establishment.source._tag, "ApiKey");
      if (establishment.source._tag !== "ApiKey") return;
      assert.strictEqual(Redacted.value(establishment.source.key), "secret");
    }),
  );

  it.effect("decodes the GitHub CLI marker without a typed account", () =>
    Effect.gen(function* () {
      const establishment = yield* Schema.decodeEffect(ConnectionEstablishment)({
        system: "github",
        source: { _tag: "GitHubCli" },
      });

      assert.deepStrictEqual(establishment, {
        system: "github",
        source: { _tag: "GitHubCli" },
      });
    }),
  );

  it.effect("requires Linear establishments to name an account", () =>
    assertRejected(
      Schema.decodeUnknownEffect(ConnectionEstablishment)({ system: "linear", source: { _tag: "Stored" } }),
      '["account"]',
    ),
  );

  it.effect("accepts Granola establishments with a typed account", () =>
    Effect.gen(function* () {
      const establishment = yield* Schema.decodeEffect(ConnectionEstablishment)({
        system: "granola",
        account: "person@example.com",
        source: { _tag: "ApiKey", key: "grn_secret" },
      });

      if (establishment.system !== "granola") assert.fail("Expected Granola establishment");
      assert.strictEqual(connectionIdOf("granola", establishment.account), "granola/person@example.com");
    }),
  );

  it.effect("accepts Slack only through a saved browser grant", () =>
    Effect.gen(function* () {
      const decode = Schema.decodeUnknownEffect(ConnectionEstablishment);
      const establishment = yield* decode({
        system: "slack",
        account: "T-STUB",
        source: { _tag: "Stored" },
      });

      assert.deepStrictEqual(establishment, {
        system: "slack",
        account: "T-STUB",
        source: { _tag: "Stored" },
      });
      yield* assertRejected(
        decode({ system: "slack", account: "T-STUB", source: { _tag: "ApiKey", key: "secret" } }),
        'Expected "Stored"',
      );
    }),
  );

  it.effect("rejects ids without a known system and account", () =>
    Effect.gen(function* () {
      const decode = Schema.decodeEffect(ConnectionId);
      const knownSystemAndAccount = String.raw`^(github|linear|granola|slack)\/.+$`;
      yield* assertRejected(decode("unbound"), knownSystemAndAccount);
      yield* assertRejected(decode("linear/"), knownSystemAndAccount);
      yield* assertRejected(decode("unknown/acme"), knownSystemAndAccount);
    }),
  );
});
