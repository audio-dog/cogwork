import { ConnectionSource } from "@cogwork/contracts";
import { assert, describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";

import {
  type EstablishmentFields,
  EstablishmentFieldsValidator,
  emptyEstablishmentFields,
  establishmentFrom,
} from "./connection-form";

const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

const validate = (fields: Partial<EstablishmentFields>) =>
  EstablishmentFieldsValidator["~standard"].validate(
    Struct.assign(emptyEstablishmentFields("github"), fields),
  );

const issuesOf = (result: ReturnType<typeof validate>) => {
  if (result instanceof Promise) throw new Error("validation is synchronous");
  return (result.issues ?? []).map((issue) => ({
    path: [...(issue.path ?? [])],
    message: issue.message,
  }));
};

describe("Connection form", () => {
  it("requires an account only for Linear", () => {
    expect(issuesOf(validate({ account: "   ", apiKey: "secret" }))).toEqual([]);
    expect(issuesOf(validate({ system: "linear", account: "   ", apiKey: "secret" }))).toEqual([
      { path: ["account"], message: "Name the account this Connection signs in as." },
    ]);
  });

  it("requires only the credential the chosen source reads, and says so on that field", () => {
    expect(issuesOf(validate({ account: "acme", source: "ApiKey", apiKey: "" }))).toEqual([
      { path: ["apiKey"], message: "Paste the API key." },
    ]);
    expect(issuesOf(validate({ account: "acme", source: "Env", environment: "" }))).toEqual([
      { path: ["environment"], message: "Name the environment variable to read." },
    ]);
    expect(
      issuesOf(validate({ system: "linear", account: "acme", source: "Stored", environment: "" })),
    ).toEqual([]);
    expect(
      issuesOf(validate({ system: "granola", account: "person@example.com", apiKey: "  grn_secret  " })),
    ).toEqual([]);
  });

  it.effect("builds an Establishment whose key is redacted", () =>
    Effect.gen(function* () {
      const establishment = yield* establishmentFrom(
        Struct.assign(emptyEstablishmentFields("github", "  acme  "), { apiKey: "ghp_secret" }),
      );
      assert.notProperty(establishment, "account");
      assert(ConnectionSource.guards.ApiKey(establishment.source), "expected an API key source");
      assert.notInclude(yield* encodeJson(establishment), "ghp_secret");
      assert.strictEqual(Redacted.value(establishment.source.key), "ghp_secret");
    }),
  );

  it.effect("builds the GitHub CLI marker without an account or token", () =>
    Effect.gen(function* () {
      const establishment = yield* establishmentFrom(
        Struct.assign(emptyEstablishmentFields("github"), { source: "GitHubCli" } as const),
      );
      assert.deepStrictEqual(establishment, {
        system: "github",
        source: ConnectionSource.cases.GitHubCli.make({}),
      });
    }),
  );

  it.effect("carries the environment reference through without copying a value", () =>
    Effect.gen(function* () {
      const establishment = yield* establishmentFrom(
        Struct.assign(emptyEstablishmentFields("linear", "acme"), { source: "Env" } as const),
      );
      assert.deepStrictEqual(
        establishment.source,
        ConnectionSource.cases.Env.make({ name: "LINEAR_API_KEY" }),
      );
    }),
  );
});
