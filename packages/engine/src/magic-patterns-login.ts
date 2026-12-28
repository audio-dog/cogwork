import { ConnectionFailure } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

import type { StoredCredential } from "./connections/credential-store";

export interface MagicPatternsLoginService {
  readonly login: Effect.Effect<StoredCredential, ConnectionFailure>;
}

const unavailable: MagicPatternsLoginService = {
  login: Effect.fail(
    new ConnectionFailure({
      operation: "login Magic Patterns",
      connectionId: null,
      message: "Magic Patterns browser login is unavailable in this host",
    }),
  ),
};

export const MagicPatternsLogin = Context.Reference<MagicPatternsLoginService>(
  "@cogwork/engine/magic-patterns-login/MagicPatternsLogin",
  { defaultValue: () => unavailable },
);
