import { ConnectionId } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as MutableRef from "effect/MutableRef";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as References from "effect/References";
import * as Schema from "effect/Schema";

import type { StoredCredential, StoredToken } from "./credential-store";

export const account = {
  key: "AUD",
  issueTracker: "linear",
  organization: null,
  tokenEnv: "LINEAR_API_KEY",
  clientCredentials: null,
  oauthClientId: null,
} as const;
export const connectionId = (id: string) => ConnectionId.make(id);
const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

interface CapturedLog {
  readonly annotations: ReturnType<typeof References.CurrentLogAnnotations.defaultValue>;
  readonly message: unknown;
}

const capturedLog = (
  message: CapturedLog["message"],
  annotations: CapturedLog["annotations"],
): CapturedLog => ({
  message,
  annotations: { ...annotations },
});

export class CredentialLogProbe extends Context.Service<
  CredentialLogProbe,
  MutableRef.MutableRef<ReadonlyArray<CapturedLog>>
>()("@cogwork/engine/connections/credential-store-fixtures/CredentialLogProbe") {
  static readonly layer = Layer.sync(CredentialLogProbe, () =>
    MutableRef.make<ReadonlyArray<CapturedLog>>([]),
  );
  static readonly captureLayer = Logger.layer([
    Effect.map(CredentialLogProbe, (logs) =>
      Logger.make<unknown, void>(({ fiber, message }) =>
        MutableRef.update(logs, (current) => [
          ...current,
          capturedLog(message, fiber.getRef(References.CurrentLogAnnotations)),
        ]),
      ),
    ),
  ]).pipe(
    Layer.provideMerge(CredentialLogProbe.layer),
    Layer.provideMerge(Layer.succeed(References.MinimumLogLevel)("Debug")),
  );
}

export const logMessageIncludes = ({ message }: CapturedLog, text: string) =>
  Option.exists(encodeJson(message), (json) => json.includes(text));

export const capturingLogs = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const logs = yield* CredentialLogProbe;
    yield* effect;
    return MutableRef.get(logs);
  });

export const storedToken = (expiresAtMillis: number, accessToken = "oauth-token"): StoredToken => ({
  accessToken: Redacted.make(accessToken),
  refreshToken: null,
  expiresAtMillis,
  scopes: ["read", "write"],
});

export const stored = (organization: string, token: StoredToken): StoredCredential => ({
  issueTracker: "linear",
  organization,
  actorUserId: `bot-${organization}`,
  token,
});

export const far = 4_000_000_000_000;

export const oauthAccount = { ...account, oauthClientId: "client-1" };

export const expiredWithRefresh = (refreshToken = "refresh-1"): StoredToken => ({
  accessToken: Redacted.make("oauth-token"),
  refreshToken: Redacted.make(refreshToken),
  expiresAtMillis: 0,
  scopes: ["read", "write"],
});

export const rotatedToken = (refreshToken: string | null = "refresh-2"): StoredToken => ({
  accessToken: Redacted.make("rotated-token"),
  refreshToken: refreshToken === null ? null : Redacted.make(refreshToken),
  expiresAtMillis: far,
  scopes: ["read", "write"],
});
