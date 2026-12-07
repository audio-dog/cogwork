import { CredentialStore } from "@cogwork/engine";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import { runtimeLayer } from "./harness-fixtures";

const credentialStore = (
  providerKey: CredentialStore.CredentialStoreService["providerKey"],
): CredentialStore.CredentialStoreService => ({
  bearerToken: () => Effect.die("unexpected bearer lookup"),
  resolveSource: () => Effect.die("unexpected credential source resolution"),
  persist: () => Effect.die("unexpected credential persistence"),
  invalidate: () => Effect.die("unexpected credential invalidation"),
  providerKey,
  persistProviderKey: () => Effect.die("unexpected provider key persistence"),
  configureConnection: () => Effect.die("unexpected Connection configuration"),
  removeConnection: () => Effect.die("unexpected Connection removal"),
});

const harnessLayerWith = (providerKey: CredentialStore.CredentialStoreService["providerKey"]) =>
  Layer.merge(runtimeLayer, Layer.succeed(CredentialStore.CredentialStore, credentialStore(providerKey)));

const harnessLayer = harnessLayerWith(() => Effect.die("unexpected provider key lookup"));

const byokHarnessLayer = harnessLayerWith(() =>
  Effect.succeed({ source: "stored-key", key: Redacted.make("anthropic-test-key-one") }),
);

const missingByokHarnessLayer = harnessLayerWith(() =>
  Effect.fail(
    new CredentialStore.CredentialError({
      account: "anthropic",
      message: "no api key for anthropic: ANTHROPIC_API_KEY is unset or empty",
      retryable: false,
    }),
  ),
);

const missingProviderKey = (account: CredentialStore.ProviderAccount) =>
  Effect.fail(
    new CredentialStore.CredentialError({
      account: account.provider,
      message: `no api key for ${account.provider}: ${account.envVars.join(", ")} is unset or empty`,
      retryable: false,
    }),
  );

const rampRouterHarnessLayer = harnessLayerWith((account) =>
  account.provider === "ramp-router"
    ? Effect.succeed({ source: "stored-key", key: Redacted.make("ramp-router-test-key") })
    : missingProviderKey(account),
);

const missingRampRouterHarnessLayer = harnessLayerWith(missingProviderKey);

class CredentialVersion extends Context.Service<CredentialVersion, Ref.Ref<"one" | "two">>()(
  "@cogwork/claude-code/harness-credential-fixtures/CredentialVersion",
) {
  static readonly layer = Layer.effect(CredentialVersion, Ref.make<"one" | "two">("one"));
}

const rotatingByokHarnessLayer = Layer.merge(
  runtimeLayer,
  Layer.effect(
    CredentialStore.CredentialStore,
    CredentialVersion.pipe(
      Effect.map((version) =>
        credentialStore(() =>
          Effect.map(Ref.get(version), (current) => ({
            source: "stored-key" as const,
            key: Redacted.make(`anthropic-test-key-${current}`),
          })),
        ),
      ),
    ),
  ).pipe(Layer.provideMerge(CredentialVersion.layer)),
);

export {
  byokHarnessLayer,
  credentialStore,
  CredentialVersion,
  harnessLayer,
  harnessLayerWith,
  missingByokHarnessLayer,
  missingRampRouterHarnessLayer,
  rampRouterHarnessLayer,
  rotatingByokHarnessLayer,
};
