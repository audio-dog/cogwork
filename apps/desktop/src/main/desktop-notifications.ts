import { Data, Effect, Option, Predicate } from "effect";
import type { Event } from "electron";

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
  readonly removeAllListeners: () => void;
  readonly show: () => void;
  on(event: "click", listener: () => void): void;
  on(event: "failed", listener: (event: Event, error: string) => void): void;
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

interface DesktopNotificationState {
  enabled: boolean;
  supported: boolean;
  status: DesktopNotificationStatus;
  live: Map<string, DesktopNotificationHandle>;
  knownItems: ReadonlyMap<string, string>;
  hasReadModel: boolean;
  pendingCandidates: readonly string[];
  pendingNavigation: string | null;
}

export const NotificationStatus = Data.taggedEnum<DesktopNotificationStatus>();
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
      .flatMap((request) => (validRequest(request) ? [[request.id, request] as const] : [])),
  ).values(),
];

export const attentionFocusFromUrl = (value: string) => {
  const url = URL.parse(value);
  if (url?.protocol !== "cogwork:") return Option.none();
  if (url.hostname !== "attention" || (url.pathname !== "" && url.pathname !== "/")) return Option.none();
  if (url.username || url.password || url.port || url.hash) return Option.none();
  if ([...url.searchParams.keys()].length !== 1 || !url.searchParams.has("focus")) return Option.none();
  const focus = url.searchParams.get("focus") ?? "";
  return validId(focus) ? Option.some(focus) : Option.none();
};

export const notificationIdFromActivation = (value: string) => new URLSearchParams(value).get("tag") ?? value;

const errorMessage = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));

export const createDesktopNotifications = Effect.fn("DesktopNotifications.make")(function* (
  deps: DesktopNotificationDeps,
) {
  const context = yield* Effect.context();
  const state: DesktopNotificationState = {
    enabled: false,
    supported: false,
    status: NotificationStatus.inactive(),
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
    return publishStatus(NotificationStatus.failed({ message }));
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
    const status = publishStatus(NotificationStatus.ready());
    flushNavigation();
    return status;
  };

  const enable = yield* Effect.gen(function* () {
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
      Effect.match({ onFailure: fail, onSuccess: (status) => status }),
    );
  }).pipe(Effect.cached);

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
      .filter(() => !Predicate.isTagged(state.status, "failed"))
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
    if (Option.isNone(focus)) return;
    state.pendingCandidates = [...state.pendingCandidates, focus.value].slice(
      -desktopNotificationLimits.requests,
    );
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
