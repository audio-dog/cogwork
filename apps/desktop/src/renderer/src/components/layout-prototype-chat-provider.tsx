// PROTOTYPE — throwaway. The provider of the open thread of the chat home layout prototype
// (wayfinder ticket #1535). It is the only file that knows that the run is a `useChat` session on a
// scripted connection, and that the other state is in atoms.
// Delete this file with the other layout-prototype files.

import { useAtom, useAtomInitialValues } from "@effect/atom-react";
import type { ConnectConnectionAdapter, UIMessage } from "@tanstack/ai-client";
import { useChat } from "@tanstack/ai-react";
import { useSearch } from "@tanstack/react-router";
import * as DateTime from "effect/DateTime";
import * as Predicate from "effect/Predicate";
import * as Struct from "effect/Struct";
import type { ReactNode } from "react";

import { layoutPrototypeChatAtoms as atoms } from "../store/layout-prototype-chat";
import { ChatSessionContext, type ChatSessionContextValue } from "./layout-prototype-chat-context";
import {
  fallbackTurn,
  type NoticeKind,
  scriptOf,
  type ThreadNotice,
  type ThreadScript,
} from "./layout-prototype-chat-scripts";
import { type ModelSettings, ModelSettingsContext } from "./layout-prototype-composer-model-context";
import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { useWorkflowsTool } from "./workflow-editor-prototype-chat-effects";

const transports = new Map<string, ConnectConnectionAdapter>();

/** One connection for each thread, so that `useChat` keeps the same one across renders. */
function transportOf(thread: Thread, script: ThreadScript) {
  const cached = transports.get(thread.id);
  if (cached) return cached;
  const transport = script.chat.transport({ delayMs: 35, fallback: fallbackTurn });
  transports.set(thread.id, transport);
  return transport;
}

type SampleNotices = {
  readonly [Kind in NoticeKind]: (thread: Thread) => Extract<ThreadNotice, { kind: Kind }>;
};

/** The notice that the prototype bar adds for each kind, when the script of the thread has none. */
const sampleNotices: SampleNotices = {
  error: () => ({
    kind: "error",
    title: "The agent stopped unexpectedly",
    detail: "claude exited with code 1: socket hang up.",
  }),
  "usage-limit": () => ({ kind: "usage-limit", resetsAt: "3:00 PM", fallbackModel: "Sonnet 5.5" }),
  "provider-setup": (thread) => ({ kind: "provider-setup", harness: thread.harness, state: "missing" }),
  "branch-changed": (thread) => ({ kind: "branch-changed", from: thread.worktree ?? "main", to: "main" }),
  goal: () => ({ kind: "goal", objective: "The timeline matches t3code in every state." }),
  snoozed: () => ({ kind: "snoozed", remaining: "2h" }),
  settled: () => ({ kind: "settled", when: "5m ago" }),
  woke: () => ({ kind: "woke" }),
  "held-send": () => ({ kind: "held-send", images: 2 }),
  "fresh-session": () => ({ kind: "fresh-session" }),
  stopping: () => ({ kind: "stopping", unresponsive: true }),
  "child-waiting": () => ({
    kind: "child-waiting",
    childTitle: "Find the right panel tabs in t3code",
    childId: "sa-x",
    relation: "Subagent",
    request: "question",
  }),
  "child-approval": () => ({
    kind: "child-approval",
    childTitle: "Run the Scenario suite",
    childId: "sa-y",
    approval: { kind: "command", detail: "pnpm scenarios --all", reason: "Starts 12 app instances." },
  }),
};

const sampleNotice = (kind: NoticeKind, thread: Thread): ThreadNotice => sampleNotices[kind](thread);

const noticesAtStart = (kinds: string | undefined) => {
  const named = `${kinds ?? ""}`.split(",");
  return Struct.keys(sampleNotices).filter((kind) => named.includes(kind));
};

const textOf = (message: UIMessage) =>
  message.parts.map((part) => (part.type === "text" ? part.content : "")).join("");

const withKey = <Value,>(record: Readonly<Record<string, Value>>, key: string, value: Value) => ({
  ...record,
  [key]: value,
});

const withoutKey = <Value,>(record: Readonly<Record<string, Value>>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([candidate]) => candidate !== key));

const nowMillis = () => DateTime.nowUnsafe().epochMilliseconds;

const localId = (prefix: string) => `${prefix}-${nowMillis()}`;

export function ChatSessionProvider({ children }: { children: ReactNode }) {
  const { meta: layout } = usePrototype();
  const { thread } = layout;
  const script = scriptOf(thread);
  const id = thread.id;
  const workflowsTool = useWorkflowsTool(thread, script);

  const chat = useChat({
    threadId: id,
    initialMessages: script.chat.get(workflowsTool.openWith),
    connection: transportOf(thread, script),
    onChunk: workflowsTool.onChunk,
    onFinish: (message) => {
      const finishedAt = nowMillis();
      const startedAt = runStartedAt[id];
      if (startedAt !== undefined) setRunDurations(withKey(runDurations, message.id, finishedAt - startedAt));
      // A queued message starts its run as this one ends.
      setRunStartedAt(withKey(runStartedAt, id, finishedAt));
    },
  });

  const [drafts, setDrafts] = useAtom(atoms.drafts);
  const [draftChangedAt, setDraftChangedAt] = useAtom(atoms.draftChangedAt);
  const [attachments, setAttachments] = useAtom(atoms.attachments);
  const [contexts, setContexts] = useAtom(atoms.contexts);
  const [citations, setCitations] = useAtom(atoms.citations);
  const [replyTargets, setReplyTargets] = useAtom(atoms.replyTargets);
  const [queuedEdits, setQueuedEdits] = useAtom(atoms.queuedEdits);
  const [followUp, setFollowUp] = useAtom(atoms.followUp);
  const [permissionModes, setPermissionModes] = useAtom(atoms.permissionModes);
  const [models, setModels] = useAtom(atoms.models);
  const [efforts, setEfforts] = useAtom(atoms.efforts);
  const [compactNext, setCompactNext] = useAtom(atoms.compactNext);
  const [freshSession, setFreshSession] = useAtom(atoms.freshSession);
  const [runStartedAt, setRunStartedAt] = useAtom(atoms.runStartedAt);
  const [runDurations, setRunDurations] = useAtom(atoms.runDurations);
  const [stopRequestedAt, setStopRequestedAt] = useAtom(atoms.stopRequestedAt);
  const [interrupted, setInterrupted] = useAtom(atoms.interrupted);
  const [steerTexts, setSteerTexts] = useAtom(atoms.steerTexts);
  const [approvalDecisions, setApprovalDecisions] = useAtom(atoms.approvalDecisions);
  const [questionResponses, setQuestionResponses] = useAtom(atoms.questionResponses);
  const [secretResponses, setSecretResponses] = useAtom(atoms.secretResponses);
  const [mcpSignIns, setMcpSignIns] = useAtom(atoms.mcpSignIns);
  const [worktreeSetups, setWorktreeSetups] = useAtom(atoms.worktreeSetups);
  const [stoppedSubagents, setStoppedSubagents] = useAtom(atoms.stoppedSubagents);
  useAtomInitialValues([
    [atoms.addedNotices, noticesAtStart(useSearch({ from: "/layout-prototype" }).notices)],
  ]);
  const [addedNotices, setAddedNotices] = useAtom(atoms.addedNotices);
  const [dismissedNotices, setDismissedNotices] = useAtom(atoms.dismissedNotices);
  const [shownTurns, setShownTurns] = useAtom(atoms.shownTurns);
  const [foldsToggled, setFoldsToggled] = useAtom(atoms.foldsToggled);
  const [scrollAnchors, setScrollAnchors] = useAtom(atoms.scrollAnchors);
  const [findOpen, setFindOpen] = useAtom(atoms.findOpen);
  const [findQuery, setFindQuery] = useAtom(atoms.findQuery);
  const [findIndex, setFindIndex] = useAtom(atoms.findIndex);
  const [renaming, setRenaming] = useAtom(atoms.renaming);
  const [titles, setTitles] = useAtom(atoms.titles);

  const messages = chat.messages;
  const running = chat.isLoading;
  const draft = drafts[id] ?? "";
  const queuedEdit = queuedEdits[id] ?? null;
  const nextScripted = script.chat.next(messages);
  const nextIsHidden = nextScripted !== null && script.annotations[nextScripted.id]?.hidden === true;
  const lastAssistant = messages.findLast((message) => message.role === "assistant");
  const dismissed = dismissedNotices[id] ?? [];
  const scriptKinds = new Set(script.notices.map((notice) => notice.kind));
  const notices = [
    ...script.notices,
    ...addedNotices.filter((kind) => !scriptKinds.has(kind)).map((kind) => sampleNotice(kind, thread)),
  ].filter((notice) => !dismissed.includes(notice.kind));

  const clearComposer = () => {
    setDrafts(withKey(drafts, id, ""));
    setAttachments(withKey(attachments, id, []));
    setContexts(withKey(contexts, id, []));
    setCitations(withKey(citations, id, []));
    setReplyTargets(withoutKey(replyTargets, id));
    setQueuedEdits(withoutKey(queuedEdits, id));
    setFreshSession(withKey(freshSession, id, false));
    setCompactNext(withKey(compactNext, id, false));
  };

  const markRunStart = () => {
    setRunStartedAt(withKey(runStartedAt, id, nowMillis()));
    setStopRequestedAt(withoutKey(stopRequestedAt, id));
  };

  function steer(text: string) {
    markRunStart();
    setSteerTexts([...steerTexts, text]);
    if (lastAssistant) setInterrupted(withKey(interrupted, lastAssistant.id, "steered"));
    chat.sendMessage(text, { whenBusy: "interrupt" }).catch(() => undefined);
  }

  function queue(text: string) {
    chat.sendMessage(text, { whenBusy: "queue" }).catch(() => undefined);
  }

  function dispatch(behaviour: "steer" | "queue") {
    const text = draft.trim();
    if (text === "" && (attachments[id] ?? []).length === 0) return;
    clearComposer();
    if (!running) {
      markRunStart();
      chat.sendMessage(text).catch(() => undefined);
      return;
    }
    if (behaviour === "steer" && !queuedEdit) {
      steer(text);
      return;
    }
    queue(text);
  }

  const queuedText = (queuedId: string) => {
    const item = chat.queue.find((candidate) => candidate.id === queuedId);
    return Predicate.isString(item?.content) ? item.content : "";
  };

  function continueScript() {
    if (!nextScripted || !nextIsHidden) return;
    markRunStart();
    chat.append(nextScripted).catch(() => undefined);
  }

  const value: ChatSessionContextValue = {
    state: {
      messages,
      running,
      runStartedAt: runStartedAt[id] ?? nowMillis(),
      runDurations,
      stopping: running && stopRequestedAt[id] !== undefined,
      queue: chat.queue,
      queuedEdit,
      draft,
      draftChangedAt: draftChangedAt[id] ?? 0,
      attachments: attachments[id] ?? [],
      contexts: contexts[id] ?? [],
      citations: citations[id] ?? [],
      replyTarget: replyTargets[id] ?? null,
      followUp,
      permissionMode: permissionModes[id] ?? "supervised",
      model: models[id] ?? thread.model,
      effort: efforts[id] ?? "medium",
      compactNext: compactNext[id] ?? false,
      freshSession: freshSession[id] ?? false,
      notices,
      interrupted,
      stoppedSubagents,
      shownTurns: shownTurns[id] ?? script.shownTurns,
      foldsToggled,
      scrollAnchor: scrollAnchors[id] ?? null,
      findOpen: findOpen[id] ?? false,
      findQuery: findQuery[id] ?? "",
      findIndex: findIndex[id] ?? 0,
      renaming,
      title: titles[id] ?? thread.title,
    },
    actions: {
      setDraft: (text) => {
        setDrafts(withKey(drafts, id, text));
        setDraftChangedAt(withKey(draftChangedAt, id, nowMillis()));
      },
      send: () => dispatch(followUp),
      sendAlternate: () => dispatch(followUp === "steer" ? "queue" : "steer"),
      stop: () => {
        setStopRequestedAt(withKey(stopRequestedAt, id, nowMillis()));
        if (lastAssistant) {
          setInterrupted(withKey(interrupted, lastAssistant.id, "stopped"));
          const startedAt = runStartedAt[id];
          if (startedAt !== undefined)
            setRunDurations(withKey(runDurations, lastAssistant.id, nowMillis() - startedAt));
        }
        chat.stop();
      },
      forceStop: () => {
        chat.stop();
        setStopRequestedAt(withoutKey(stopRequestedAt, id));
        setDismissedNotices(withKey(dismissedNotices, id, [...dismissed, "stopping"]));
      },
      setFollowUp,
      editQueued: (queuedId) => {
        const text = queuedText(queuedId);
        chat.cancelQueued(queuedId);
        setQueuedEdits(withKey(queuedEdits, id, { id: queuedId, text }));
        setDrafts(withKey(drafts, id, text));
      },
      cancelQueuedEdit: () => {
        if (queuedEdit) queue(queuedEdit.text);
        setQueuedEdits(withoutKey(queuedEdits, id));
        setDrafts(withKey(drafts, id, ""));
      },
      removeQueued: (queuedId) => chat.cancelQueued(queuedId),
      sendQueuedNow: (queuedId) => {
        const text = queuedText(queuedId);
        chat.cancelQueued(queuedId);
        steer(text);
      },
      steerNextQueued: () => {
        const first = chat.queue[0];
        if (!first) return;
        const text = queuedText(first.id);
        chat.cancelQueued(first.id);
        steer(text);
      },
      editLastQueued: () => {
        const last = chat.queue.at(-1);
        if (!last) return;
        const text = queuedText(last.id);
        chat.cancelQueued(last.id);
        setQueuedEdits(withKey(queuedEdits, id, { id: last.id, text }));
        setDrafts(withKey(drafts, id, text));
      },
      addAttachments: (added) =>
        setAttachments(withKey(attachments, id, [...(attachments[id] ?? []), ...added])),
      removeAttachment: (attachmentId) =>
        setAttachments(
          withKey(
            attachments,
            id,
            (attachments[id] ?? []).filter((attachment) => attachment.id !== attachmentId),
          ),
        ),
      addContext: (context) => setContexts(withKey(contexts, id, [...(contexts[id] ?? []), context])),
      removeContext: (contextId) =>
        setContexts(
          withKey(
            contexts,
            id,
            (contexts[id] ?? []).filter((context) => context.id !== contextId),
          ),
        ),
      cite: (citation) =>
        setCitations(
          withKey(citations, id, [...(citations[id] ?? []), { ...citation, id: localId("citation") }]),
        ),
      updateCitation: (citationId, comment) =>
        setCitations(
          withKey(
            citations,
            id,
            (citations[id] ?? []).map((citation) =>
              citation.id === citationId ? { ...citation, comment } : citation,
            ),
          ),
        ),
      removeCitation: (citationId) =>
        setCitations(
          withKey(
            citations,
            id,
            (citations[id] ?? []).filter((citation) => citation.id !== citationId),
          ),
        ),
      replyTo: (target) => setReplyTargets(withKey(replyTargets, id, target)),
      cancelReply: () => setReplyTargets(withoutKey(replyTargets, id)),
      setPermissionMode: (mode) => setPermissionModes(withKey(permissionModes, id, mode)),
      setModel: (model) => setModels(withKey(models, id, model)),
      setEffort: (effort) => setEfforts(withKey(efforts, id, effort)),
      setCompactNext: (compact) => setCompactNext(withKey(compactNext, id, compact)),
      setFreshSession: (fresh) => setFreshSession(withKey(freshSession, id, fresh)),
      decideApproval: (toolCallId, decision, feedback) => {
        setApprovalDecisions(withKey(approvalDecisions, toolCallId, { decision, feedback }));
        if (decision === "approved" || decision === "approved-for-session") continueScript();
      },
      answerQuestion: (toolCallId, output) => {
        setQuestionResponses(withKey(questionResponses, toolCallId, output));
        continueScript();
      },
      respondToSecret: (toolCallId, output) => {
        setSecretResponses(withKey(secretResponses, toolCallId, output));
        continueScript();
      },
      stopSubagent: (subagentId) => setStoppedSubagents([...stoppedSubagents, subagentId]),
      signInToMcp: (toolCallId) => setMcpSignIns(withKey(mcpSignIns, toolCallId, { signedIn: true })),
      cancelWorktreeSetup: (toolCallId) =>
        setWorktreeSetups(withKey(worktreeSetups, toolCallId, { outcome: "cancelled" })),
      workLocally: (toolCallId) =>
        setWorktreeSetups(withKey(worktreeSetups, toolCallId, { outcome: "cancelled" })),
      dismissNotice: (kind) => {
        setDismissedNotices(withKey(dismissedNotices, id, [...dismissed, kind]));
        setAddedNotices(addedNotices.filter((candidate) => candidate !== kind));
      },
      retry: () => {
        markRunStart();
        chat.reload().catch(() => undefined);
      },
      loadEarlierTurns: () =>
        setShownTurns(withKey(shownTurns, id, (shownTurns[id] ?? script.shownTurns) + 4)),
      toggleFold: (foldId) =>
        setFoldsToggled(
          foldsToggled.includes(foldId)
            ? foldsToggled.filter((candidate) => candidate !== foldId)
            : [...foldsToggled, foldId],
        ),
      rememberScroll: (messageId) => setScrollAnchors(withKey(scrollAnchors, id, messageId)),
      openFind: () => setFindOpen(withKey(findOpen, id, true)),
      closeFind: () => {
        setFindOpen(withKey(findOpen, id, false));
        setFindIndex(withKey(findIndex, id, 0));
      },
      setFindQuery: (query) => {
        setFindQuery(withKey(findQuery, id, query));
        setFindIndex(withKey(findIndex, id, 0));
      },
      setFindIndex: (index) => setFindIndex(withKey(findIndex, id, index)),
      startRename: () => setRenaming(true),
      finishRename: (title) => {
        setRenaming(false);
        if (title !== null && title.trim() !== "") setTitles(withKey(titles, id, title.trim()));
      },
      playNextTurn: () => {
        if (!nextScripted || nextIsHidden) return;
        markRunStart();
        chat.append(nextScripted).catch(() => undefined);
      },
    },
    meta: {
      thread,
      script,
      details: script.details,
      canPlayNextTurn: nextScripted !== null && !nextIsHidden && !running,
      approvalOf: (call) => approvalDecisions[call.id] ?? call.output,
      questionResponseOf: (call) => questionResponses[call.id] ?? call.output,
      secretResponseOf: (call) => secretResponses[call.id] ?? call.output,
      mcpSignInOf: (call) => mcpSignIns[call.id] ?? call.output,
      worktreeSetupOf: (call) => worktreeSetups[call.id] ?? call.output,
      steerStateOf: (message) => {
        const steered =
          script.annotations[message.id]?.steer === true || steerTexts.includes(textOf(message));
        if (!steered) return "none";
        return messages.at(-1)?.id === message.id ? "waiting" : "read";
      },
    },
  };

  const modelSettings: ModelSettings = {
    state: {
      model: value.state.model,
      effort: value.state.effort,
      permissionMode: value.state.permissionMode,
    },
    actions: {
      setModel: value.actions.setModel,
      setEffort: value.actions.setEffort,
      setPermissionMode: value.actions.setPermissionMode,
    },
    meta: { harness: thread.harness },
  };

  return (
    <ChatSessionContext value={value}>
      <ModelSettingsContext value={modelSettings}>{children}</ModelSettingsContext>
    </ChatSessionContext>
  );
}

/** The prototype bar: the notices that a person can add to the open thread. */
export function useAddedNotices() {
  const [addedNotices, setAddedNotices] = useAtom(atoms.addedNotices);
  return {
    addedNotices,
    toggleNotice: (kind: NoticeKind) =>
      setAddedNotices(
        addedNotices.includes(kind)
          ? addedNotices.filter((candidate) => candidate !== kind)
          : [...addedNotices, kind],
      ),
  };
}
