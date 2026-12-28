import { keyOf, type WorkflowPark, type WorkflowRecord } from "@cogwork/contracts";
import { useAtom, useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { useUpdateEffect } from "@react-hookz/web";
import { useRouter } from "@tanstack/react-router";
import * as Data from "effect/Data";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { useRef } from "react";

import {
  type DesktopNotificationRequest,
  type DesktopNotificationStatus,
  desktopNotificationIdOf,
  desktopNotificationLimits,
} from "../../../../shared/ipc";
import { workflowAttentionAtom } from "../../daemon/atoms";
import { reportRendererError } from "../report-error";

type NotificationPark = Pick<WorkflowPark, "item" | "summary">;

const parkRequest = (park: NotificationPark) => {
  const focus = keyOf(park.item);
  const id = desktopNotificationIdOf(focus);
  return {
    id,
    focus,
    title: "Cogwork needs you",
    body: `${focus}: ${park.summary}`.slice(0, desktopNotificationLimits.body),
  } satisfies DesktopNotificationRequest;
};

const parkRequests = (parks: readonly NotificationPark[]) => parks.map(parkRequest);

export const notificationChanges = (previous: ReadonlySet<string>, parks: readonly NotificationPark[]) => {
  const current = parkRequests(parks);
  const next = new Set<string>(current.map(({ id }) => id));
  return {
    next,
    current,
    changed: current.some(({ id }) => !previous.has(id)) || [...previous].some((id) => !next.has(id)),
  };
};

const NotificationStatus = Data.taggedEnum<DesktopNotificationStatus>();

const watchNotificationStatus = (get: Atom.AtomContext): DesktopNotificationStatus => {
  const report = (status: DesktopNotificationStatus) => get.setSelf(status);
  window.cogwork.notifications
    .getStatus()
    .then(report)
    .catch((error) => reportRendererError(error, "desktop notifications"));
  get.addFinalizer(window.cogwork.notifications.onStatus(report));
  return NotificationStatus.inactive();
};

const notificationStatusAtom = Atom.make(watchNotificationStatus);

const watchNotificationNavigation = (get: Atom.AtomContext): Option.Option<string> => {
  const takeNavigation = () =>
    window.cogwork.notifications
      .takeNavigation()
      .then((navigation) => {
        if (navigation) get.setSelf(Option.some(navigation));
      })
      .catch((error) => reportRendererError(error, "desktop notifications"));
  get.addFinalizer(window.cogwork.notifications.onNavigation(takeNavigation));
  void takeNavigation();
  return Option.none();
};

const notificationNavigationAtom = Atom.writable(
  watchNotificationNavigation,
  (ctx, navigation: Option.Option<string>) => ctx.setSelf(navigation),
);

export const useDesktopNotificationStatus = () => useAtomValue(notificationStatusAtom);

export function DesktopNotificationCoordinator({
  workflows,
  activityOrdinal,
}: {
  readonly workflows: readonly WorkflowRecord[];
  readonly activityOrdinal: number;
}) {
  const router = useRouter();
  const attention = useAtomValue(workflowAttentionAtom);
  const refreshAttention = useAtomRefresh(workflowAttentionAtom);
  const [navigation, setNavigation] = useAtom(notificationNavigationAtom);
  const previous = useRef<ReadonlySet<string>>(new Set());
  const hasSynced = useRef(false);
  const notificationSync = useRef(Promise.resolve());
  const hasEnabledWorkflow = workflows.some(({ enabled }) => enabled);
  const parks = AsyncResult.isSuccess(attention) ? attention.value.parks : null;

  const syncNotifications = () => {
    if (!parks) return;
    const changes = notificationChanges(previous.current, parks);
    const shouldSync = hasEnabledWorkflow || previous.current.size > 0 || changes.current.length > 0;
    if (!shouldSync) return;
    if (hasSynced.current && !changes.changed) return;
    const reconcile = () =>
      window.cogwork.notifications
        .enable()
        .then(() => window.cogwork.notifications.sync(changes.current))
        .then(() => undefined);
    notificationSync.current = notificationSync.current
      .then(() => reconcile().catch(reconcile))
      .then(() => {
        previous.current = changes.next;
        hasSynced.current = true;
      })
      .catch((error) => reportRendererError(error, "desktop notifications"));
  };
  const openNotifiedItem = () => {
    if (Option.isNone(navigation) || !parks) return;
    const focus = navigation.value;
    const known = parks.some((park) => keyOf(park.item) === focus);
    setNavigation(Option.none());
    if (!known) return;
    router
      .navigate({ to: "/attention", search: { layout: "board", focus } })
      .catch((error) => reportRendererError(error, "desktop notification navigation"));
  };

  useUpdateEffect(refreshAttention, [refreshAttention, activityOrdinal]);
  useUpdateEffect(syncNotifications, [parks, hasEnabledWorkflow]);
  useUpdateEffect(openNotifiedItem, [parks, navigation, router]);

  return undefined;
}
