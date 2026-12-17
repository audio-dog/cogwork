// PROTOTYPE of wayfinder ticket #1728

import { ThreadId } from "@cogwork/contracts";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type { ReactNode } from "react";

import type { FollowUpBehaviour } from "../store/layout-prototype-chat";
import { threadCommandAtoms } from "../store/layout-prototype-thread-commands";
import {
  readEarlierTurnsAtom,
  threadFollowAtom,
  threadFollowPumpAtom,
  threadMessagesAtom,
} from "../store/layout-prototype-thread-stream";
import { ChatSessionContext, type ChatSessionContextValue } from "./layout-prototype-chat-context";
import type { ThreadNotice } from "./layout-prototype-chat-scripts";
import { usePrototype } from "./layout-prototype-context";
import { useThreadWindowState } from "./layout-prototype-thread-stream-window";
import {
  approvalAnswer,
  isAnswerable,
  isRunning,
  noDetails,
  noScript,
  questionAnswer,
  shownThread,
  steerStateOf,
  unanswerableApproval,
  unanswerableQuestion,
} from "./layout-prototype-thread-view";

interface DaemonCall {
  readonly failedTitle: string;
  readonly result: AsyncResult.AsyncResult<unknown, unknown>;
}

const failureNotice = ({ failedTitle, result }: DaemonCall): ReadonlyArray<ThreadNotice> =>
  AsyncResult.isFailure(result)
    ? [{ kind: "error", title: failedTitle, detail: Cause.pretty(result.cause) }]
    : [];

const noAction = () => undefined;

export function ThreadStreamSessionProvider({ children }: { children: ReactNode }) {
  const { meta: layout } = usePrototype();
  const { thread } = layout;
  const threadId = ThreadId.make(thread.id);
  const local = useThreadWindowState(thread);
  const follow = useAtomValue(threadFollowAtom(threadId));
  const followed = useAtomValue(threadFollowPumpAtom(threadId));
  const storedMessages = useAtomValue(threadMessagesAtom(threadId));
  const commands = threadCommandAtoms(threadId);
  const [sent, send] = useAtom(commands.send);
  const [stopped, stop] = useAtom(commands.stop);
  const [answered, answer] = useAtom(commands.answer);
  const [modelChanged, changeModel] = useAtom(commands.changeModel);
  const readEarlierTurns = useAtomSet(readEarlierTurnsAtom(threadId));

  const { timeline, held } = follow;
  const shown = shownThread(storedMessages, timeline.pendingInputs, held.hasEarlier);
  const running = isRunning(follow.state);
  const lastMessageOfThePerson = timeline.messages.findLast(({ role }) => role === "user");
  const runStartedAt = lastMessageOfThePerson?.createdAt?.getTime() ?? DateTime.nowUnsafe().epochMilliseconds;
  const daemonCalls: ReadonlyArray<DaemonCall> = [
    { failedTitle: "The thread stopped updating", result: followed },
    { failedTitle: "The message was not sent", result: sent },
    { failedTitle: "The turn did not stop", result: stopped },
    { failedTitle: "The answer did not reach the agent", result: answered },
    { failedTitle: "The model did not change", result: modelChanged },
  ];
  const notices = daemonCalls
    .flatMap(failureNotice)
    .slice(0, 1)
    .filter(({ kind }) => !local.dismissedNotices.includes(kind));

  function dispatch(behaviour: FollowUpBehaviour) {
    const text = local.state.draft.trim();
    const { attachments } = local.state;
    if (text === "" && attachments.length === 0) return;
    local.clearComposer();
    send({
      threadId,
      text,
      delivery: running && behaviour === "steer" ? "steer" : "prompt",
      images: attachments.flatMap(({ kind, file }) => (kind === "image" && file ? [file] : [])),
    });
  }

  const stopTurn = () => {
    local.requestStop();
    stop({ payload: { threadId } });
  };

  const value: ChatSessionContextValue = {
    state: {
      ...local.state,
      messages: shown.messages,
      running,
      runStartedAt,
      runDurations: {},
      stopping: running && local.stopRequestedAt > runStartedAt,
      queue: [],
      queuedEdit: null,
      notices,
      interrupted: {},
      stoppedSubagents: [],
      shownTurns: shown.shownTurns,
    },
    actions: {
      ...local.actions,
      send: () => dispatch(local.state.followUp),
      sendAlternate: () => dispatch(local.state.followUp === "steer" ? "queue" : "steer"),
      stop: stopTurn,
      forceStop: stopTurn,
      setModel: (model) => {
        local.actions.setModel(model);
        changeModel({ payload: { threadId, to: model } });
      },
      decideApproval: (toolCallId, decision, feedback) =>
        answer({ threadId, waitId: toolCallId, answer: approvalAnswer(decision, feedback) }),
      answerQuestion: (toolCallId, output) =>
        answer({ threadId, waitId: toolCallId, answer: questionAnswer(output) }),
      loadEarlierTurns: () => readEarlierTurns(),
      editQueued: noAction,
      cancelQueuedEdit: noAction,
      removeQueued: noAction,
      sendQueuedNow: noAction,
      steerNextQueued: noAction,
      editLastQueued: noAction,
      respondToSecret: noAction,
      stopSubagent: noAction,
      signInToMcp: noAction,
      cancelWorktreeSetup: noAction,
      workLocally: noAction,
      retry: noAction,
      playNextTurn: noAction,
    },
    meta: {
      thread,
      script: noScript,
      details: noDetails,
      canPlayNextTurn: false,
      approvalOf: (call) =>
        call.output ?? (isAnswerable(follow.state, call.id) ? undefined : unanswerableApproval),
      questionResponseOf: (call) =>
        call.output ?? (isAnswerable(follow.state, call.id) ? undefined : unanswerableQuestion),
      secretResponseOf: (call) => call.output,
      mcpSignInOf: (call) => call.output,
      worktreeSetupOf: (call) => call.output,
      steerStateOf: (message) => steerStateOf(timeline, message.id),
    },
  };

  return <ChatSessionContext value={value}>{children}</ChatSessionContext>;
}
