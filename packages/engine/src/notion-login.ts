import { ConnectionFailure, type ConnectionPerson } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";

import type { StoredCredential } from "./connections/credential-store";

export interface NotionGrant {
  readonly credential: StoredCredential;
  readonly person: ConnectionPerson;
}

export interface NotionLoginService {
  readonly login: Effect.Effect<NotionGrant, ConnectionFailure>;
}

const unavailable: NotionLoginService = {
  login: Effect.fail(
    new ConnectionFailure({
      operation: "login Notion",
      connectionId: null,
      message: "Notion browser login is unavailable in this host",
    }),
  ),
};

export const NotionLogin = Context.Reference<NotionLoginService>("@cogwork/engine/notion-login/NotionLogin", {
  defaultValue: () => unavailable,
});
