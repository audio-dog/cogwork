import type {
  ConnectionEstablishment,
  ConnectionId,
  ConnectionLoginResult,
  ConnectionOverview,
  PluginOverview,
} from "@cogwork/contracts";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { createContext, type ReactNode, use } from "react";

import {
  connectionsAtom,
  establishConnectionAtom,
  loginGranolaAtom,
  loginMagicPatternsAtom,
  loginNotionAtom,
  loginSlackAtom,
  pluginsAtom,
  reconnectConnectionAtom,
  removeConnectionAtom,
} from "../daemon/atoms";
import { BoardResult, useBoard } from "../features/activity-session";
import { daemonFailureMessage } from "../features/daemon-failure";
import { type PluginLoadState, pluginSurfaceOf } from "../features/plugin-configuration";

export interface ConnectionsValue {
  readonly state: {
    readonly overview: ConnectionOverview | null;
    readonly plugins: PluginOverview;
    readonly pluginsLoad: PluginLoadState;
    readonly notionLogin: ConnectionLoginResult | null;
  };
  readonly actions: {
    // Answer null on success, or the daemon's message when it refused — the establish dialog shows
    // that inline and stays open, so a rejected credential can be corrected without re-typing.
    readonly establish: (establishment: ConnectionEstablishment) => Promise<string | null>;
    readonly reconnect: (establishment: ConnectionEstablishment) => Promise<string | null>;
    readonly loginGranola: (account: string) => Promise<string | null>;
    readonly loginSlack: () => Promise<string | null>;
    readonly loginNotion: () => Promise<string | null>;
    readonly loginMagicPatterns: () => Promise<string | null>;
    readonly remove: (connectionId: ConnectionId) => void;
  };
  readonly meta: { readonly failure: string | null; readonly danglingWorkspaces: readonly string[] };
}

const ConnectionsContext = createContext<ConnectionsValue | null>(null);

export const useConnections = () => {
  const value = use(ConnectionsContext);
  if (!value) throw new Error("Connections readers must render inside Connections.Provider");
  return value;
};

const failureOf = (...results: ReadonlyArray<AsyncResult.AsyncResult<unknown, unknown>>) => {
  const failure = results.find(AsyncResult.isFailure);
  return failure ? daemonFailureMessage(failure.cause) : null;
};

// Establishment is the one mutation whose failure belongs to a form rather than to the page: the
// person is looking at the field that caused it, so it never reaches the surface-level Alert.
const rejectionOf = (pending: Promise<Exit.Exit<unknown, unknown>>) =>
  Effect.runPromise(
    Effect.promise(() => pending).pipe(
      Effect.map((exit) => (Exit.isSuccess(exit) ? null : daemonFailureMessage(exit.cause))),
    ),
  );

export function ConnectionsProvider({
  value,
  children,
}: {
  readonly value: ConnectionsValue;
  readonly children: ReactNode;
}) {
  return <ConnectionsContext value={value}>{children}</ConnectionsContext>;
}

export function ConnectionsLiveProvider({ children }: { readonly children: ReactNode }) {
  const boardResult = useBoard();
  const queried = useAtomValue(connectionsAtom);
  const queriedPlugins = useAtomValue(pluginsAtom);
  const establish = useAtomSet(establishConnectionAtom, { mode: "promiseExit" });
  const reconnect = useAtomSet(reconnectConnectionAtom, { mode: "promiseExit" });
  const loginGranola = useAtomSet(loginGranolaAtom, { mode: "promiseExit" });
  const loginSlack = useAtomSet(loginSlackAtom, { mode: "promiseExit" });
  const [notionLogin, loginNotion] = useAtom(loginNotionAtom, { mode: "promiseExit" });
  const loginMagicPatterns = useAtomSet(loginMagicPatternsAtom, { mode: "promiseExit" });
  const [removeResult, remove] = useAtom(removeConnectionAtom);
  const board = BoardResult.$is("Success")(boardResult) ? boardResult.board : null;
  const overview = board?.connections ?? (AsyncResult.isSuccess(queried) ? queried.value : null);
  // The Board carries Connections and Plugins on separate events, and the Connection overview has a
  // query fallback the Plugin overview did not. Without the same fallback a card reached that way
  // shows live Connection state under a Plugin line that never resolves.
  const pluginSurface = pluginSurfaceOf(board, queriedPlugins);
  const value: ConnectionsValue = {
    state: {
      overview,
      plugins: pluginSurface.overview,
      pluginsLoad: pluginSurface.loadState,
      notionLogin: Option.getOrNull(AsyncResult.value(notionLogin)),
    },
    actions: {
      establish: (establishment) => rejectionOf(establish({ payload: { establishment } })),
      reconnect: (establishment) => rejectionOf(reconnect({ payload: { establishment } })),
      loginGranola: (account) => rejectionOf(loginGranola({ payload: { account } })),
      loginSlack: () => rejectionOf(loginSlack({ payload: undefined })),
      loginNotion: () => rejectionOf(loginNotion({ payload: undefined })),
      loginMagicPatterns: () => rejectionOf(loginMagicPatterns({ payload: undefined })),
      remove: (connectionId) => remove({ payload: { connectionId } }),
    },
    meta: {
      failure: failureOf(removeResult, queried),
      danglingWorkspaces: board?.connectionNotices ?? [],
    },
  };
  return <ConnectionsProvider value={value}>{children}</ConnectionsProvider>;
}
