import { WorkItemRef } from "@cogwork/contracts";
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Schema from "effect/Schema";

import { Attention } from "../../components/attention-board";
import { AttentionLayout } from "../../components/attention-board-context";
import {
  approveWorkflowPlanAtom,
  chooseWorkflowAnswerAtom,
  dismissWorkflowNotificationAtom,
  handBackAtom,
  rejectWorkflowPlanAtom,
  workflowAttentionAtom,
  workflowNotificationsAtom,
} from "../../daemon/atoms";
import { AttentionClientProvider } from "../../features/attention-session";
import { useDesktopNotificationStatus } from "../../features/desktop-notifications";
import { useWorkflowSession } from "../../features/workflow-session";
import { useRightPanelStore } from "../../store/right-panel";

const AttentionSearch = Schema.Struct({
  layout: AttentionLayout.pipe(
    Schema.catchDecoding(() => Effect.succeedSome("board" as const)),
    Schema.withDecodingDefaultKey(Effect.succeed("board" as const)),
  ),
  focus: Schema.optionalKey(Schema.String.pipe(Schema.catchDecoding(() => Effect.succeedNone))),
});
type AttentionSearch = typeof AttentionSearch.Type;

export const Route = createFileRoute("/_app/attention")({
  validateSearch: Schema.toStandardSchemaV1(AttentionSearch),
  component: AttentionRoute,
});

function AttentionRoute() {
  const { layout, focus } = Route.useSearch();
  const navigate = useNavigate({ from: "/attention" });
  const attentionResult = useAtomValue(workflowAttentionAtom);
  const notificationsResult = useAtomValue(workflowNotificationsAtom);
  const refreshAttention = useAtomRefresh(workflowAttentionAtom);
  const refreshNotifications = useAtomRefresh(workflowNotificationsAtom);
  const approve = useAtomSet(approveWorkflowPlanAtom, { mode: "promise" });
  const reject = useAtomSet(rejectWorkflowPlanAtom, { mode: "promise" });
  const handBack = useAtomSet(handBackAtom, { mode: "promise" });
  const chooseAnswer = useAtomSet(chooseWorkflowAnswerAtom, { mode: "promise" });
  const dismiss = useAtomSet(dismissWorkflowNotificationAtom, { mode: "promise" });
  const { state } = useWorkflowSession();
  const notificationStatus = useDesktopNotificationStatus();
  const openItem = useRightPanelStore((panel) => panel.openItem);
  const attention = AsyncResult.isSuccess(attentionResult) ? attentionResult.value : null;
  const notifications = AsyncResult.isSuccess(notificationsResult) ? notificationsResult.value : [];
  if (!attention || !state.catalog) return null;
  const updateSearch = (next: Partial<AttentionSearch>) =>
    navigate({ search: (current) => ({ ...current, ...next }), replace: true });
  const refresh = () => {
    refreshAttention();
    refreshNotifications();
  };

  return (
    <AttentionClientProvider
      snapshot={{ attention, notifications, workflows: state.workflows, catalog: state.catalog }}
      client={{
        approve: (payload) => approve({ payload }),
        reject: (payload) => reject({ payload }),
        handBack: (payload) => handBack({ payload }),
        chooseAnswer: (payload) => chooseAnswer({ payload }),
        dismiss: (payload) => dismiss({ payload }),
      }}
      layout={layout}
      focus={focus ?? null}
      onFocusChange={(id) => {
        void updateSearch({ focus: id ?? undefined });
      }}
      onLayoutChange={(next) => {
        void updateSearch({ layout: next });
      }}
      onOpenItem={(item) => {
        if (WorkItemRef.guards.Issue(item)) openItem(item.workspace, item.id);
      }}
      onRefresh={refresh}
      notificationFailure={
        Predicate.isTagged(notificationStatus, "failed") ? notificationStatus.message : null
      }
      onOpenNotificationSettings={() => {
        void window.cogwork.notifications.openSettings();
      }}
    >
      <Attention.Frame>
        <Attention.Lanes />
      </Attention.Frame>
    </AttentionClientProvider>
  );
}
