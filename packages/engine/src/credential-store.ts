import {
  ConnectionId,
  ConnectionSource,
  connectionAccountOf,
  connectionSystemOf,
  TrimmedNonEmptyString,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";

import {
  annotateAccount,
  connectionCredentialPriority,
  firstEnvKey,
  grantedCredential,
  matchStored,
  missingProviderKeyMessage,
  redactedEnv,
  rotate,
  storedCredential,
  tokenEnvs,
} from "./credential-store-resolution";

// Naming the secret's env var is how an operator asks for the client-credentials source at all: an
// OAuth app configured for browser login alone leaves it unset and keeps the legacy env-key floor.
export interface ClientCredentialsRef {
  readonly clientId: string;
  readonly secretEnv: string;
}

export interface CredentialAccount {
  readonly connectionId?: ConnectionId;
  readonly key: string;
  readonly issueTracker: string;
  readonly organization: string | null;
  readonly tokenEnv: string;
  readonly clientCredentials: ClientCredentialsRef | null;
  readonly oauthClientId: string | null;
}

export class CredentialError extends Schema.TaggedError<CredentialError, { readonly brand: unique symbol }>()(
  "CredentialError",
  {
    account: Schema.String,
    message: Schema.String,
    retryable: Schema.Boolean,
  },
) {}

export const StoredToken = Schema.Struct({
  accessToken: Schema.RedactedFromValue(TrimmedNonEmptyString),
  refreshToken: Schema.NullOr(Schema.RedactedFromValue(TrimmedNonEmptyString)),
  expiresAtMillis: Schema.Finite,
  scopes: Schema.Array(TrimmedNonEmptyString),
});
export type StoredToken = typeof StoredToken.Type;

export const StoredCredential = Schema.Struct({
  issueTracker: TrimmedNonEmptyString,
  organization: TrimmedNonEmptyString,
  actorUserId: TrimmedNonEmptyString,
  oauthClientId: Schema.optional(TrimmedNonEmptyString),
  oauthTokenEndpoint: Schema.optional(TrimmedNonEmptyString),
  oauthResource: Schema.optional(TrimmedNonEmptyString),
  token: StoredToken,
});
export type StoredCredential = typeof StoredCredential.Type;

export const StoredProviderKey = Schema.Struct({
  provider: TrimmedNonEmptyString,
  key: Schema.RedactedFromValue(TrimmedNonEmptyString),
});
export type StoredProviderKey = typeof StoredProviderKey.Type;

export const StoredConnectionCredential = Schema.TaggedUnion({
  Stored: {
    connectionId: ConnectionId,
  },
  Env: {
    connectionId: ConnectionId,
    name: TrimmedNonEmptyString,
  },
  ApiKey: {
    connectionId: ConnectionId,
    key: Schema.RedactedFromValue(TrimmedNonEmptyString),
  },
  GitHubCli: {
    connectionId: ConnectionId,
  },
});
export type StoredConnectionCredential = typeof StoredConnectionCredential.Type;

const CredentialFileV1 = Schema.Struct({
  version: Schema.Literal(1),
  credentials: Schema.Array(StoredCredential),
});

const CredentialFileV2 = Schema.Struct({
  version: Schema.Literal(2),
  credentials: Schema.Array(StoredCredential),
  providerKeys: Schema.Array(StoredProviderKey),
});

export const CredentialFile = Schema.Struct({
  version: Schema.Literal(3),
  credentials: Schema.Array(StoredCredential),
  providerKeys: Schema.Array(StoredProviderKey),
  connectionCredentials: Schema.Array(StoredConnectionCredential),
});
export type CredentialFile = typeof CredentialFile.Type;

export const CredentialFileWire = Schema.Union([CredentialFile, CredentialFileV2, CredentialFileV1]);
export type CredentialFileWire = typeof CredentialFileWire.Type;

export interface CredentialFileContents {
  readonly credentials: ReadonlyArray<StoredCredential>;
  readonly providerKeys: ReadonlyArray<StoredProviderKey>;
  readonly connectionCredentials: ReadonlyArray<StoredConnectionCredential>;
}

export const contentsOf = (file: CredentialFileWire): CredentialFileContents => ({
  credentials: file.credentials,
  providerKeys: file.version === 1 ? [] : file.providerKeys,
  connectionCredentials: file.version === 3 ? file.connectionCredentials : [],
});

export interface CredentialIdentity {
  readonly organization: string;
  readonly actorUserId: string;
}

export type CredentialSource = "env" | "stored-key" | "stored-oauth" | "client-credentials" | "github-cli";

export interface Credential {
  readonly source: CredentialSource;
  readonly token: Redacted.Redacted<string>;
  readonly identity: CredentialIdentity | null;
}

export interface StoredCredentials {
  readonly load: Effect.Effect<ReadonlyArray<StoredCredential>>;
  readonly save: (credential: StoredCredential) => Effect.Effect<void, CredentialError>;
  readonly loadProviderKeys?: Effect.Effect<ReadonlyArray<StoredProviderKey>>;
  readonly saveProviderKey?: (key: StoredProviderKey) => Effect.Effect<void, CredentialError>;
  readonly loadConnectionCredentials?: Effect.Effect<ReadonlyArray<StoredConnectionCredential>>;
  readonly saveConnectionCredential?: (
    credential: StoredConnectionCredential,
  ) => Effect.Effect<void, CredentialError>;
  readonly removeConnectionCredential?: (connectionId: ConnectionId) => Effect.Effect<void, CredentialError>;
  readonly removeCredential?: (
    issueTracker: string,
    organization: string,
  ) => Effect.Effect<void, CredentialError>;
  readonly removeConnection?: (connectionId: ConnectionId) => Effect.Effect<void, CredentialError>;
}

export interface ProviderAccount {
  readonly provider: string;
  readonly envVars: ReadonlyArray<string>;
}

export type ProviderKeySource = "stored-key" | "env";

export interface ProviderCredential {
  readonly source: ProviderKeySource;
  readonly key: Redacted.Redacted<string>;
}

export interface TokenRefreshRequest {
  readonly account: string;
  readonly issueTracker: string;
  readonly clientId: string;
  readonly tokenEndpoint?: string;
  readonly resource?: string;
  readonly refreshToken: Redacted.Redacted<string>;
}

export type TokenRefresh = (request: TokenRefreshRequest) => Effect.Effect<StoredToken, CredentialError>;

const refreshUnavailable: TokenRefresh = (request) =>
  Effect.fail(
    new CredentialError({
      account: request.account,
      message: `cannot refresh the stored token for ${request.account}: this credential store has no token refresh wired`,
      retryable: false,
    }),
  );

// `token` answers `null` for an account that never asked for client credentials, never an error.
export interface ClientCredentialsGrant {
  readonly token: (
    account: CredentialAccount,
  ) => Effect.Effect<Redacted.Redacted<string> | null, CredentialError>;
  readonly forget: (account: CredentialAccount) => Effect.Effect<void>;
}

export interface CredentialSources {
  readonly stored: StoredCredentials;
  readonly clientCredentials?: ClientCredentialsGrant;
  readonly githubCli?: {
    readonly discover: Effect.Effect<Redacted.Redacted<string>, CredentialError>;
    readonly acquire: (account: string) => Effect.Effect<Redacted.Redacted<string>, CredentialError>;
    readonly forget: (account: string) => Effect.Effect<void>;
  };
  readonly refresh?: TokenRefresh;
}

export interface CredentialStoreService {
  readonly bearerToken: (account: CredentialAccount) => Effect.Effect<Credential, CredentialError>;
  // Resolves a source that has not been persisted yet, so a proposed credential can be checked
  // before it replaces the one already on disk.
  readonly resolveSource: (
    account: CredentialAccount,
    source: ConnectionSource,
  ) => Effect.Effect<Credential, CredentialError>;
  readonly persist: (credential: StoredCredential) => Effect.Effect<void, CredentialError>;
  readonly withStoredCredential?: <A, E, R>(
    credential: StoredCredential,
    effect: Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E | CredentialError, R>;
  readonly invalidate: (account: CredentialAccount) => Effect.Effect<void>;
  readonly providerKey: (account: ProviderAccount) => Effect.Effect<ProviderCredential, CredentialError>;
  readonly persistProviderKey: (key: StoredProviderKey) => Effect.Effect<void, CredentialError>;
  readonly configureConnection: (
    connectionId: ConnectionId,
    source: ConnectionSource,
  ) => Effect.Effect<void, CredentialError>;
  readonly removeConnection: (connectionId: ConnectionId) => Effect.Effect<void, CredentialError>;
}

export class CredentialStore extends Context.Service<CredentialStore, CredentialStoreService>()(
  "@cogwork/engine/credential-store/CredentialStore",
) {}

export const accountOf = (credential: StoredCredential) =>
  `${credential.issueTracker}/${credential.organization}`;

const envCredential = Effect.fn("CredentialStore.env")(function* (account: CredentialAccount) {
  const configured = yield* redactedEnv(account.tokenEnv);
  const token = Redacted.value(configured).trim();
  if (token === "") {
    return yield* new CredentialError({
      account: account.key,
      message: `no credential for ${account.key}: ${account.tokenEnv} is unset or empty`,
      retryable: false,
    });
  }
  return { source: "env", token: Redacted.make(token), identity: null } satisfies Credential;
});

export const make = (sources: CredentialSources): CredentialStoreService => {
  const refresh = sources.refresh ?? refreshUnavailable;
  const gates = new Map<string, Semaphore.Semaphore>();
  const gateFor = (key: string) => {
    const existing = gates.get(key);
    if (existing) return existing;
    const gate = Semaphore.makeUnsafe(1);
    gates.set(key, gate);
    return gate;
  };

  const resolveStored = Effect.fn("CredentialStore.resolveStored")(function* (account: CredentialAccount) {
    const match = yield* matchStored(sources.stored, account);
    if (!match) return Option.none<StoredCredential>();
    if (match.live) return Option.some(match.credential);
    const clientId = account.oauthClientId ?? match.credential.oauthClientId;
    const refreshToken = match.credential.token.refreshToken;
    if (!clientId || !refreshToken) {
      yield* Effect.logInfo("stored credential expired and cannot be refreshed; falling through", {
        organization: match.credential.organization,
      });
      return Option.none<StoredCredential>();
    }
    return yield* gateFor(accountOf(match.credential))
      .withPermit(rotate(sources.stored, refresh, account, match.credential, clientId, refreshToken))
      .pipe(Effect.asSome);
  });

  const resolveStoredGrant = Effect.fn("CredentialStore.resolveStoredGrant")(function* (
    account: CredentialAccount,
  ) {
    const candidate = yield* resolveStored(account);
    if (Option.isSome(candidate)) return storedCredential(candidate.value);
    return yield* new CredentialError({
      account: account.key,
      message: `no saved browser login for ${account.key}`,
      retryable: false,
    });
  });

  const resolveGitHubCli = Effect.fn("CredentialStore.resolveGitHubCli")(function* (
    account: CredentialAccount,
  ) {
    if (account.issueTracker !== "github") {
      return yield* new CredentialError({
        account: account.key,
        message: "GitHub CLI credentials are available only for GitHub Connections",
        retryable: false,
      });
    }
    const source = sources.githubCli;
    if (!source) {
      return yield* new CredentialError({
        account: account.key,
        message: "GitHub CLI (`gh`) not found",
        retryable: false,
      });
    }
    const token = account.organization ? yield* source.acquire(account.organization) : yield* source.discover;
    return { source: "github-cli", token, identity: null } satisfies Credential;
  });

  const resolveSource = (
    account: CredentialAccount,
    source: ConnectionSource,
  ): Effect.Effect<Credential, CredentialError> =>
    ConnectionSource.match(source, {
      ApiKey: ({ key }): Effect.Effect<Credential, CredentialError> =>
        Effect.succeed({ source: "stored-key", token: key, identity: null }),
      Env: ({ name }): Effect.Effect<Credential, CredentialError> =>
        envCredential({ ...account, tokenEnv: name }),
      GitHubCli: (): Effect.Effect<Credential, CredentialError> => resolveGitHubCli(account),
      Stored: (): Effect.Effect<Credential, CredentialError> => resolveStoredGrant(account),
    });

  const resolve = Effect.fn("CredentialStore.resolve")(function* (account: CredentialAccount) {
    const connectionCredentials = yield* sources.stored.loadConnectionCredentials ?? Effect.succeed([]);
    const configured = connectionCredentials
      .filter((entry) => entry.connectionId === account.connectionId)
      .toSorted(
        (left, right) => connectionCredentialPriority[left._tag] - connectionCredentialPriority[right._tag],
      );
    if (configured.length > 0) {
      return yield* Effect.firstSuccessOf(configured.map((entry) => resolveSource(account, entry)));
    }
    const candidate = yield* resolveStored(account);
    if (Option.isSome(candidate)) return storedCredential(candidate.value);
    const granted = yield* grantedCredential(sources.clientCredentials, account);
    return granted ?? (yield* envCredential(account));
  });

  const validateStoredConnection = Effect.fn("CredentialStore.validateStoredConnection")(function* (
    connectionId: ConnectionId,
  ) {
    const system = connectionSystemOf(connectionId);
    if (!system) {
      return yield* new CredentialError({
        account: connectionId,
        message: `invalid Connection id: ${connectionId}`,
        retryable: false,
      });
    }
    const account = connectionAccountOf(connectionId);
    const credential = yield* resolveStored({
      connectionId,
      key: connectionId,
      issueTracker: system,
      organization: account === "default" ? null : account,
      tokenEnv: tokenEnvs[system],
      clientCredentials: null,
      oauthClientId: null,
    });
    if (Option.isSome(credential)) return;
    return yield* new CredentialError({
      account: connectionId,
      message: `no saved browser login for ${connectionId}`,
      retryable: false,
    });
  });

  const loadProviderKeys = sources.stored.loadProviderKeys ?? Effect.succeed([]);

  const forgetGitHubCliToken = (connectionId: ConnectionId, source: ConnectionSource) => {
    if (!Predicate.isTagged(source, "GitHubCli")) return Effect.void;
    return sources.githubCli?.forget(connectionAccountOf(connectionId)) ?? Effect.void;
  };

  const configureConnection = Effect.fn("CredentialStore.configureConnection")(function* (
    connectionId: ConnectionId,
    source: ConnectionSource,
  ) {
    if (Predicate.isTagged(source, "Env")) {
      const configured = yield* redactedEnv(source.name);
      if (Redacted.value(configured).trim() === "") {
        return yield* new CredentialError({
          account: connectionId,
          message: `${source.name} is unset or empty`,
          retryable: false,
        });
      }
    }
    if (Predicate.isTagged(source, "Stored")) yield* validateStoredConnection(connectionId);
    const save = sources.stored.saveConnectionCredential;
    if (!save) {
      return yield* new CredentialError({
        account: connectionId,
        message: "this credential store cannot persist Connection credentials",
        retryable: false,
      });
    }
    yield* save({ ...source, connectionId });
    yield* forgetGitHubCliToken(connectionId, source);
  });

  const providerKey = Effect.fn("CredentialStore.providerKey")(function* (account: ProviderAccount) {
    const stored = (yield* loadProviderKeys).find((entry) => entry.provider === account.provider);
    if (stored) {
      yield* Effect.logDebug("provider key resolved", { provider: account.provider, source: "stored-key" });
      return { source: "stored-key", key: stored.key } satisfies ProviderCredential;
    }
    const fromEnv = yield* firstEnvKey(account.envVars);
    if (fromEnv !== "") {
      yield* Effect.logDebug("provider key resolved", { provider: account.provider, source: "env" });
      return { source: "env", key: Redacted.make(fromEnv) } satisfies ProviderCredential;
    }
    return yield* new CredentialError({
      account: account.provider,
      message: missingProviderKeyMessage(account),
      retryable: false,
    });
  });

  const bearerToken = Effect.fn("CredentialStore.bearerToken")(function* (account: CredentialAccount) {
    const credential = yield* resolve(account);
    yield* Effect.logDebug("credential resolved", { source: credential.source });
    return credential;
  });

  const withStoredCredential: NonNullable<CredentialStoreService["withStoredCredential"]> = (
    credential,
    effect,
  ) =>
    Effect.uninterruptibleMask((restore) =>
      Effect.gen(function* () {
        const account = accountOf(credential);
        const remove = sources.stored.removeCredential;
        const previous = yield* gateFor(account).withPermit(
          sources.stored.load.pipe(
            Effect.map((entries) => entries.find((entry) => accountOf(entry) === account)),
            Effect.filterOrFail(
              (previous) => previous !== undefined || remove !== undefined,
              () =>
                new CredentialError({
                  account,
                  message: "this credential store cannot stage a browser login",
                  retryable: false,
                }),
            ),
            Effect.tap(() => sources.stored.save(credential)),
          ),
        );
        const rollback = previous
          ? sources.stored.save(previous)
          : remove?.(credential.issueTracker, credential.organization);
        return yield* restore(effect).pipe(
          Effect.onError(() =>
            rollback ? Effect.ignore(gateFor(account).withPermit(rollback)) : Effect.void,
          ),
        );
      }),
    );

  return {
    bearerToken: (account) => bearerToken(account).pipe(annotateAccount(account.key)),
    resolveSource: (account, source) => resolveSource(account, source).pipe(annotateAccount(account.key)),
    persist: sources.stored.save,
    withStoredCredential,
    invalidate: (account) => sources.clientCredentials?.forget(account) ?? Effect.void,
    providerKey,
    persistProviderKey: (key) =>
      sources.stored.saveProviderKey?.(key) ??
      Effect.fail(
        new CredentialError({
          account: key.provider,
          message: "this credential store cannot persist provider keys",
          retryable: false,
        }),
      ),
    configureConnection: (connectionId, source) =>
      configureConnection(connectionId, source).pipe(annotateAccount(connectionId)),
    removeConnection: (connectionId) => {
      const system = connectionSystemOf(connectionId);
      const account = connectionAccountOf(connectionId);
      const removeConnectionCredential =
        sources.stored.removeConnectionCredential?.(connectionId) ?? Effect.void;
      const removeCredential =
        system === null ? Effect.void : (sources.stored.removeCredential?.(system, account) ?? Effect.void);
      const remove =
        sources.stored.removeConnection?.(connectionId) ??
        Effect.all([removeConnectionCredential, removeCredential], { concurrency: 1, discard: true });
      return gateFor(connectionId).withPermit(remove);
    },
  };
};

export const envOnly: StoredCredentials = {
  load: Effect.succeed([]),
  save: (credential) =>
    Effect.fail(
      new CredentialError({
        account: accountOf(credential),
        message: "the environment credential store cannot persist tokens",
        retryable: false,
      }),
    ),
};

export const layerEnv = Layer.succeed(CredentialStore, make({ stored: envOnly }));
