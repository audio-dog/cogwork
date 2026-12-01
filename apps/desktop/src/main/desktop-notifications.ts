import { Effect } from "effect";

import {
  type DesktopNotificationRequest,
  type DesktopNotificationStatus,
  desktopNotificationLimits,
} from "../shared/ipc";

export interface DesktopNotificationHandle {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly close: () => void;
  readonly removeAllListeners: () => unknown;
  readonly show: () => void;
  on(event: "click", listener: () => void): unknown;
  on(event: "failed", listener: (event: unknown, error: string) => void): unknown;
}

interface DesktopNotificationDeps {
  readonly create: (request: DesktopNotificationRequest) => DesktopNotificationHandle;
  readonly getHistory: () => Promise<readonly DesktopNotificationHandle[]>;
  readonly isSupported: () => boolean;
  readonly remove: (id: string) => void;
  readonly registerActivation: (listener: (id: string) => void) => void;
  readonly showWindow: () => void;
  readonly navigate: (id: string) => void;
  readonly publishStatus: (status: DesktopNotificationStatus) => void;
  readonly logFailure: (message: string) => void;
  readonly openSettings: () => Promise<boolean>;
  readonly launchIdentifier: string | null;
}

const inactiveStatus = { _tag: "inactive" } as const satisfies DesktopNotificationStatus;
const readyStatus = { _tag: "ready" } as const satisfies DesktopNotificationStatus;
const validId = (id: string) => id.length > 0 && id.length <= desktopNotificationLimits.id;

const validRequest = ({ id, focus, title, body }: DesktopNotificationRequest) =>
  validId(id) &&
  focus.length > 0 &&
  focus.length <= desktopNotificationLimits.focus &&
  title.length > 0 &&
  title.length <= desktopNotificationLimits.title &&
  body.length > 0 &&
  body.length <= desktopNotificationLimits.body;

const normalizedRequests = (requests: readonly DesktopNotificationRequest[]) => [
  ...new Map(
    requests
      .slice(0, desktopNotificationLimits.requests)
      .filter(validRequest)
      .map((request) => [request.id, request] as const),
  ).values(),
];

export const attentionFocusFromUrl = (value: string) => {
  const url = URL.parse(value);
  if (url?.protocol !== "cogwork:") return null;
  if (url.hostname !== "attention" || (url.pathname !== "" && url.pathname !== "/")) return null;
  if (url.username || url.password || url.port || url.hash) return null;
  if ([...url.searchParams.keys()].length !== 1 || !url.searchParams.has("focus")) return null;
  const focus = url.searchParams.get("focus") ?? "";
  return validId(focus) ? focus : null;
};

export const notificationIdFromActivation = (value: string) => new URLSearchParams(value).get("tag") ?? value;

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const createDesktopNotifications = Effect.fn("DesktopNotifications.make")(function* (
  deps: DesktopNotificationDeps,
) {
  const context = yield* Effect.context();
  const state: {
    enabled: boolean;
    supported: boolean;
    status: DesktopNotificationStatus;
    live: Map<string, DesktopNotificationHandle>;
    knownItems: ReadonlyMap<string, string>;
    hasReadModel: boolean;
    pendingCandidates: readonly string[];
    pendingNavigation: string | null;
  } = {
    enabled: false,
    supported: false,
    status: inactiveStatus,
    live: new Map(),
    knownItems: new Map(),
    hasReadModel: false,
    pendingCandidates: deps.launchIdentifier ? [deps.launchIdentifier] : [],
    pendingNavigation: null,
  };

  const publishStatus = (status: DesktopNotificationStatus) => {
    state.status = status;
    deps.publishStatus(status);
    return status;
  };

  const fail = (message: string) => {
    deps.logFailure(message);
    return publishStatus({ _tag: "failed", message });
  };

  const flushNavigation = () => {
    if (!state.hasReadModel) return;
    const focus = state.pendingCandidates
      .map((candidate) => state.knownItems.get(candidate))
      .filter((candidate): candidate is string => candidate !== undefined)
      .at(-1);
    state.pendingCandidates = [];
    if (!focus) return;
    state.pendingNavigation = focus;
    deps.navigate(focus);
  };

  const requestNavigation = (id: string) => {
    deps.showWindow();
    if (!validId(id)) return;
    state.pendingCandidates = [...state.pendingCandidates, id].slice(-desktopNotificationLimits.requests);
    flushNavigation();
  };

  const attach = (notification: DesktopNotificationHandle) => {
    notification.on("click", () => requestNavigation(notification.id));
    notification.on("failed", (_event, error) => fail(error));
    state.live.set(notification.id, notification);
  };

  const restoreHistory = (history: readonly DesktopNotificationHandle[]) => {
    history.filter(({ id }) => validId(id)).forEach(attach);
    const status = publishStatus(readyStatus);
    flushNavigation();
    return status;
  };

  const enable = yield* Effect.cached(
    Effect.gen(function* () {
      state.enabled = true;
      if (!deps.isSupported()) return fail("OS notifications are not supported on this system");
      state.supported = true;
      return yield* Effect.tryPromise({
        try: () => {
          deps.registerActivation(requestNavigation);
          return deps.getHistory();
        },
        catch: errorMessage,
      }).pipe(
        Effect.flatMap((history) => Effect.try({ try: () => restoreHistory(history), catch: errorMessage })),
        Effect.catch((message) => Effect.sync(() => fail(message))),
      );
    }),
  );

  const sync = Effect.fn("DesktopNotifications.sync")(function* (
    requests: readonly DesktopNotificationRequest[],
  ) {
    const validRequests = normalizedRequests(requests);
    const knownItems = new Map(validRequests.map(({ id, focus }) => [id, focus]));
    state.knownItems = knownItems;
    state.hasReadModel = true;
    flushNavigation();
    if (!state.enabled) return state.status;
    yield* enable;
    if (!state.supported) return state.status;
    [...state.live.entries()]
      .filter(([id]) => !knownItems.has(id))
      .forEach(([id, notification]) => {
        notification.close();
        deps.remove(id);
        notification.removeAllListeners();
        state.live.delete(id);
      });
    validRequests
      .filter(({ id }) => !state.live.has(id))
      .filter(() => state.status._tag !== "failed")
      .forEach((request) => {
        const notification = deps.create(request);
        attach(notification);
        notification.show();
      });
    return state.status;
  });

  const openUrl = (url: string) => {
    deps.showWindow();
    const focus = attentionFocusFromUrl(url);
    if (!focus) return;
    state.pendingCandidates = [...state.pendingCandidates, focus].slice(-desktopNotificationLimits.requests);
    flushNavigation();
  };

  const takeNavigation = () => {
    const pending = state.pendingNavigation;
    state.pendingNavigation = null;
    return pending;
  };

  const closeAll = () => {
    [...state.live.entries()].forEach(([id, notification]) => {
      notification.close();
      deps.remove(id);
      notification.removeAllListeners();
    });
    state.live.clear();
  };

  return {
    enable: () => Effect.runPromiseWith(context)(enable),
    sync: (requests: readonly DesktopNotificationRequest[]) => Effect.runPromiseWith(context)(sync(requests)),
    openUrl,
    takeNavigation,
    getStatus: () => state.status,
    openSettings: deps.openSettings,
    closeAll,
  } as const;
});

export type DesktopNotifications = Effect.Success<ReturnType<typeof createDesktopNotifications>>;
