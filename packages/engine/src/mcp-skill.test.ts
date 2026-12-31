import { WorkspaceConfig } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import {
  type Credential,
  CredentialError,
  type CredentialStoreService,
} from "./connections/credential-store";
import { credentialAccountFor } from "./linear/account";
import { make } from "./mcp-skill";

const config = (over: Partial<typeof WorkspaceConfig.Encoded>) =>
  Schema.decodeEffect(WorkspaceConfig)({
    id: "lin",
    displayName: "lin",
    checkoutPath: "/repos/lin",
    issueTracker: {
      type: "linear",
      teams: ["ENG"],
    },
    ...over,
  });

const readonlySkill = {
  name: "linear",
  endpoint: "https://mcp.linear.app/mcp/readonly",
  auth: { type: "credential-store" as const },
};

const minted: Credential = {
  source: "client-credentials",
  token: Redacted.make("minted-token"),
  identity: null,
};

const storeStub = (calls: Ref.Ref<ReadonlyArray<string>>): CredentialStoreService => ({
  resolveSource: () => Effect.die("unexpected credential source resolution"),
  bearerToken: (account) => Ref.update(calls, (xs) => [...xs, account.key]).pipe(Effect.as(minted)),
  persist: () => Effect.void,
  invalidate: () => Effect.void,
  providerKey: (account) =>
    Effect.fail(
      new CredentialError({ account: account.provider, message: "unused in this test", retryable: false }),
    ),
  persistProviderKey: (key) =>
    Effect.fail(
      new CredentialError({ account: key.provider, message: "unused in this test", retryable: false }),
    ),
  configureConnection: () => Effect.void,
  removeConnection: () => Effect.void,
});

describe("credentialAccountFor", () => {
  it.effect("derives the Linear account from a Linear workspace, borrowing its client credentials", () =>
    Effect.gen(function* () {
      const account = credentialAccountFor(
        yield* config({ issueTracker: { type: "linear", teams: ["ENG"] } }),
      );
      assert.strictEqual(account?.issueTracker, "linear");
      assert.strictEqual(account?.key, "ENG");
      assert.strictEqual(account?.tokenEnv, "LINEAR_API_KEY");
    }),
  );

  it.effect("keys a multi-team workspace by its name so one token covers every team", () =>
    Effect.gen(function* () {
      const account = credentialAccountFor(
        yield* config({ issueTracker: { type: "linear", teams: ["GRO", "BIL"] } }),
      );
      assert.strictEqual(account?.key, "lin");
    }),
  );

  it.effect("returns null for a non-Linear workspace", () =>
    Effect.gen(function* () {
      const account = credentialAccountFor(yield* config({ issueTracker: { type: "github" } }));
      assert.isNull(account);
    }),
  );
});

describe("McpSkillAssembler.assemble", () => {
  it.effect("leaves a public skill unauthenticated and never touches the credential store", () =>
    Effect.gen(function* () {
      const calls = yield* Ref.make<ReadonlyArray<string>>([]);
      const assembler = make(storeStub(calls), credentialAccountFor);
      const resolved = yield* assembler.assemble(
        yield* config({ mcpSkills: [{ name: "linear", endpoint: "https://mcp.linear.app/mcp" }] }),
      );
      assert.deepStrictEqual(
        [...resolved],
        [
          {
            name: "linear",
            endpoint: "https://mcp.linear.app/mcp",
            bearer: null,
            unavailableReason: null,
          },
        ],
      );
      assert.deepStrictEqual(yield* Ref.get(calls), []);
    }),
  );

  it.effect("resolves a credential-store bearer for an authed skill", () =>
    Effect.gen(function* () {
      const calls = yield* Ref.make<ReadonlyArray<string>>([]);
      const assembler = make(storeStub(calls), credentialAccountFor);
      const [resolved] = yield* assembler.assemble(yield* config({ mcpSkills: [readonlySkill] }));
      assert.strictEqual(resolved?.endpoint, "https://mcp.linear.app/mcp/readonly");
      assert.strictEqual(resolved?.bearer ? Redacted.value(resolved.bearer) : null, "minted-token");
      assert.deepStrictEqual(yield* Ref.get(calls), ["ENG"]);
    }),
  );

  it.effect("records why an authed skill has no credential account", () =>
    Effect.gen(function* () {
      const calls = yield* Ref.make<ReadonlyArray<string>>([]);
      const assembler = make(storeStub(calls), () => null);
      const [resolved] = yield* assembler.assemble(yield* config({ mcpSkills: [readonlySkill] }));
      assert.include(resolved?.unavailableReason ?? "", "no credential account");
      assert.isNull(resolved?.bearer ?? null);
    }),
  );
});
