import * as Clock from "effect/Clock";
import * as Config from "effect/Config";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Redacted from "effect/Redacted";

import type {
  ClientCredentialsGrant,
  Credential,
  CredentialAccount,
  ProviderAccount,
  StoredConnectionCredential,
  StoredCredential,
  StoredCredentials,
  TokenRefresh,
} from "./credential-store";

export const annotateAccount =
  (account: string) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    effect.pipe(Effect.annotateLogs({ account }), Effect.annotateSpans({ account }));

export const redactedEnv = (name: string) =>
  Config.Redacted(name).pipe(Effect.orElseSucceed(() => Redacted.make("")));

const matching = (account: CredentialAccount) => (credential: StoredCredential) =>
  credential.issueTracker === account.issueTracker &&
  (account.organization === null || credential.organization === account.organization);

export const connectionCredentialPriority: Record<StoredConnectionCredential["_tag"], number> = {
  ApiKey: 0,
  Stored: 1,
  Env: 2,
  GitHubCli: 3,
};

export const tokenEnvs = {
  github: "GITHUB_TOKEN",
  linear: "LINEAR_API_KEY",
  granola: "GRANOLA_API_KEY",
  slack: "SLACK_TOKEN",
  notion: "NOTION_TOKEN",
  "magic-patterns": "MAGIC_PATTERNS_TOKEN",
} as const;

export const expiryMargin = Duration.minutes(1);

interface StoredMatch {
  readonly credential: StoredCredential;
  readonly live: boolean;
}

const storedMatchOf = (credential: StoredCredential) =>
  Effect.map(
    Clock.currentTimeMillis,
    (now) =>
      ({
        credential,
        live: credential.token.expiresAtMillis > now + Duration.toMillis(expiryMargin),
      }) satisfies StoredMatch,
  );

export const matchStored = Effect.fn("CredentialStore.matchStored")(function* (
  stored: StoredCredentials,
  account: CredentialAccount,
) {
  const candidates = (yield* stored.load).filter(matching(account));
  if (candidates.length > 1) {
    yield* Effect.logWarning("multiple stored credentials match; set issueTracker.organization", {
      matches: candidates.length,
    });
  }
  const credential = candidates.length === 1 ? candidates[0] : undefined;
  return credential ? yield* storedMatchOf(credential) : null;
});

export const storedCredential = (credential: StoredCredential) =>
  ({
    source: "stored-oauth",
    token: credential.token.accessToken,
    identity: { organization: credential.organization, actorUserId: credential.actorUserId },
  }) satisfies Credential;

export const missingProviderKeyMessage = (account: ProviderAccount) =>
  account.envVars.length > 0
    ? `no api key for ${account.provider}: log in or set ${account.envVars.join(" or ")}`
    : `no api key for ${account.provider}: log in to store one`;

// Run only under the account's gate in `make`: two unguarded rotations spend one refresh token twice.
export const rotate = Effect.fn("CredentialStore.rotate")(function* (
  stored: StoredCredentials,
  refresh: TokenRefresh,
  account: CredentialAccount,
  stale: StoredCredential,
  clientId: string,
  fallbackRefreshToken: Redacted.Redacted<string>,
) {
  // Not a redundant load: whoever held the gate first rewrote the file, and reading it again is
  // what stops the fibers queued behind them spending the same refresh token over again.
  const match = yield* matchStored(stored, account);
  if (match?.live) return match.credential;
  const credential = match?.credential ?? stale;
  const presented = credential.token.refreshToken ?? fallbackRefreshToken;
  const rotated = yield* Effect.uninterruptibleMask((restore) =>
    restore(
      refresh({
        account: account.key,
        issueTracker: credential.issueTracker,
        clientId,
        tokenEndpoint: credential.oauthTokenEndpoint,
        resource: credential.oauthResource,
        refreshToken: presented,
      }),
    ).pipe(
      Effect.map(
        (token) =>
          ({
            ...credential,
            token: { ...token, refreshToken: token.refreshToken ?? presented },
          }) satisfies StoredCredential,
      ),
      Effect.tap(stored.save),
    ),
  );
  yield* Effect.logInfo("refreshed the stored credential", {
    organization: rotated.organization,
  });
  return rotated;
});

export const grantedCredential = Effect.fn("CredentialStore.clientCredentials")(function* (
  grant: ClientCredentialsGrant | undefined,
  account: CredentialAccount,
) {
  const token = grant ? yield* grant.token(account) : null;
  return token ? ({ source: "client-credentials", token, identity: null } satisfies Credential) : null;
});

export const firstEnvKey = (envVars: ReadonlyArray<string>) =>
  Effect.reduce(
    envVars,
    () => "",
    (found, name) =>
      found !== ""
        ? Exit.succeed(found)
        : Effect.map(redactedEnv(name), (value) => Redacted.value(value).trim()),
  );
