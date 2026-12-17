// PROTOTYPE of wayfinder ticket #1728

import { useAtom } from "@effect/atom-react";
import * as DateTime from "effect/DateTime";
import type * as Atom from "effect/reactivity/Atom";

import {
  type Citation,
  type ComposerAttachment,
  type ComposerContext,
  type Effort,
  layoutPrototypeChatAtoms as atoms,
  type PermissionMode,
  type ReplyTarget,
} from "../store/layout-prototype-chat";
import type { NoticeKind } from "./layout-prototype-chat-scripts";
import type { Thread } from "./layout-prototype-data";

type KeyedAtom<Value> = Atom.Writable<Readonly<Record<string, Value>>>;

const withoutKey = <Value>(record: Readonly<Record<string, Value>>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([candidate]) => candidate !== key));

function useKeyed<Value>(atom: KeyedAtom<Value>, id: string, fallback: Value) {
  const [record, setRecord] = useAtom(atom);
  const change = (next: (value: Value) => Value) =>
    setRecord((current) => ({ ...current, [id]: next(current[id] ?? fallback) }));
  return { value: record[id] ?? fallback, change, set: (value: Value) => change(() => value) };
}

const noAttachments: ReadonlyArray<ComposerAttachment> = [];
const noContexts: ReadonlyArray<ComposerContext> = [];
const noCitations: ReadonlyArray<Citation> = [];
const noNotices: ReadonlyArray<NoticeKind> = [];

const nowMillis = () => DateTime.nowUnsafe().epochMilliseconds;

const toggled = (list: ReadonlyArray<string>, item: string) =>
  list.includes(item) ? list.filter((candidate) => candidate !== item) : [...list, item];

export function useThreadWindowState(thread: Thread) {
  const { id } = thread;
  const draft = useKeyed(atoms.drafts, id, "");
  const draftChangedAt = useKeyed(atoms.draftChangedAt, id, 0);
  const attachments = useKeyed(atoms.attachments, id, noAttachments);
  const contexts = useKeyed(atoms.contexts, id, noContexts);
  const citations = useKeyed(atoms.citations, id, noCitations);
  const [replyTargets, setReplyTargets] = useAtom(atoms.replyTargets);
  const [followUp, setFollowUp] = useAtom(atoms.followUp);
  const permissionMode = useKeyed<PermissionMode>(atoms.permissionModes, id, "supervised");
  const model = useKeyed(atoms.models, id, thread.model);
  const effort = useKeyed<Effort>(atoms.efforts, id, "medium");
  const compactNext = useKeyed(atoms.compactNext, id, false);
  const freshSession = useKeyed(atoms.freshSession, id, false);
  const stopRequestedAt = useKeyed(atoms.stopRequestedAt, id, 0);
  const dismissedNotices = useKeyed(atoms.dismissedNotices, id, noNotices);
  const [foldsToggled, setFoldsToggled] = useAtom(atoms.foldsToggled);
  const [scrollAnchors, setScrollAnchors] = useAtom(atoms.scrollAnchors);
  const findOpen = useKeyed(atoms.findOpen, id, false);
  const findQuery = useKeyed(atoms.findQuery, id, "");
  const findIndex = useKeyed(atoms.findIndex, id, 0);
  const [renaming, setRenaming] = useAtom(atoms.renaming);
  const title = useKeyed(atoms.titles, id, thread.title);
  const cancelReply = () => setReplyTargets((current) => withoutKey(current, id));

  return {
    stopRequestedAt: stopRequestedAt.value,
    dismissedNotices: dismissedNotices.value,
    requestStop: () => stopRequestedAt.set(nowMillis()),
    clearComposer: () => {
      draft.set("");
      attachments.set(noAttachments);
      contexts.set(noContexts);
      citations.set(noCitations);
      cancelReply();
      freshSession.set(false);
      compactNext.set(false);
      dismissedNotices.set(noNotices);
    },
    state: {
      draft: draft.value,
      draftChangedAt: draftChangedAt.value,
      attachments: attachments.value,
      contexts: contexts.value,
      citations: citations.value,
      replyTarget: replyTargets[id] ?? null,
      followUp,
      permissionMode: permissionMode.value,
      model: model.value,
      effort: effort.value,
      compactNext: compactNext.value,
      freshSession: freshSession.value,
      foldsToggled,
      scrollAnchor: scrollAnchors[id] ?? null,
      findOpen: findOpen.value,
      findQuery: findQuery.value,
      findIndex: findIndex.value,
      renaming,
      title: title.value,
    },
    actions: {
      setDraft: (text: string) => {
        draft.set(text);
        draftChangedAt.set(nowMillis());
      },
      setFollowUp,
      addAttachments: (added: ReadonlyArray<ComposerAttachment>) =>
        attachments.change((current) => [...current, ...added]),
      removeAttachment: (attachmentId: string) =>
        attachments.change((current) => current.filter((attachment) => attachment.id !== attachmentId)),
      addContext: (context: ComposerContext) => contexts.change((current) => [...current, context]),
      removeContext: (contextId: string) =>
        contexts.change((current) => current.filter((context) => context.id !== contextId)),
      cite: (citation: Omit<Citation, "id">) =>
        citations.change((current) => [...current, { ...citation, id: `citation-${nowMillis()}` }]),
      updateCitation: (citationId: string, comment: string) =>
        citations.change((current) =>
          current.map((citation) => (citation.id === citationId ? { ...citation, comment } : citation)),
        ),
      removeCitation: (citationId: string) =>
        citations.change((current) => current.filter((citation) => citation.id !== citationId)),
      replyTo: (target: ReplyTarget) => setReplyTargets((current) => ({ ...current, [id]: target })),
      cancelReply,
      setPermissionMode: permissionMode.set,
      setModel: model.set,
      setEffort: effort.set,
      setCompactNext: compactNext.set,
      setFreshSession: freshSession.set,
      dismissNotice: (kind: NoticeKind) => dismissedNotices.change((current) => [...current, kind]),
      toggleFold: (foldId: string) => setFoldsToggled((current) => toggled(current, foldId)),
      rememberScroll: (messageId: string) => setScrollAnchors((current) => ({ ...current, [id]: messageId })),
      openFind: () => findOpen.set(true),
      closeFind: () => {
        findOpen.set(false);
        findIndex.set(0);
      },
      setFindQuery: (query: string) => {
        findQuery.set(query);
        findIndex.set(0);
      },
      setFindIndex: findIndex.set,
      startRename: () => setRenaming(true),
      finishRename: (next: string | null) => {
        setRenaming(false);
        if (next !== null && next.trim() !== "") title.set(next.trim());
      },
    },
  };
}
