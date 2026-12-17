// PROTOTYPE of wayfinder ticket #1728

import { ThreadId, type ThreadMessageDelivery, type ThreadRequestAnswer } from "@cogwork/contracts";
import { useAtom, useAtomValue } from "@effect/atom-react";
import * as Cause from "effect/Cause";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";

import { startedThread } from "../components/layout-prototype-thread-list";
import { DaemonAtomRpc } from "../daemon/atoms";
import { layoutPrototypeAtoms, noProject } from "./layout-prototype";
import { startedThreadsAtom } from "./layout-prototype-thread-stream";

class AttachmentNotReadable extends Data.TaggedError("AttachmentNotReadable")<{
  readonly fileName: string;
  readonly cause: unknown;
}> {}

export interface ThreadMessageDraft {
  readonly threadId: ThreadId;
  readonly text: string;
  readonly delivery: ThreadMessageDelivery;
  readonly images: ReadonlyArray<File>;
}

const sendMessage = Effect.fn("ThreadStream.sendMessage")(function* (draft: ThreadMessageDraft) {
  const client = yield* DaemonAtomRpc;
  const { threadId, text, delivery } = draft;
  const media = yield* Effect.forEach(
    draft.images,
    (image) =>
      Effect.tryPromise({
        try: () => image.arrayBuffer(),
        catch: (cause) => new AttachmentNotReadable({ fileName: image.name, cause }),
      }).pipe(
        Effect.flatMap((buffer) =>
          client("PutThreadMedia", {
            threadId,
            name: image.name,
            mimeType: image.type,
            bytes: new Uint8Array(buffer),
          }),
        ),
      ),
    { concurrency: 1 },
  );
  const inputId = SecureRandom.uuidV4Unsafe();
  return yield* client("SendThreadMessage", { threadId, inputId, text, delivery, media });
});

export interface ThreadAnswer {
  readonly threadId: ThreadId;
  readonly waitId: string;
  readonly answer: ThreadRequestAnswer;
}

const answerRequest = (answer: ThreadAnswer) =>
  Effect.flatMap(DaemonAtomRpc, (client) => client("AnswerThreadRequest", answer));

export const threadCommandAtoms = Atom.family((_threadId: ThreadId) => ({
  send: DaemonAtomRpc.runtime.fn<ThreadMessageDraft>()(sendMessage, { concurrent: true }),
  stop: DaemonAtomRpc.mutation("StopThreadTurn"),
  answer: DaemonAtomRpc.runtime.fn<ThreadAnswer>()(answerRequest, { concurrent: true }),
  changeModel: DaemonAtomRpc.mutation("ChangeThreadModel"),
}));

const homeDraftAtom = Atom.make("");

interface NewThreadDraft {
  readonly text: string;
  readonly project: string | undefined;
}

const titleLength = 60;

const startThread = Effect.fn("ThreadStream.startThread")(function* (
  { text, project }: NewThreadDraft,
  get: Atom.FnContext,
) {
  const client = yield* DaemonAtomRpc;
  const threadId = ThreadId.make(SecureRandom.uuidV4Unsafe());
  const title = text.slice(0, titleLength).trim();
  yield* client("StartThread", { threadId, origin: { title, project } });
  yield* sendMessage({ threadId, text, delivery: "prompt", images: [] });
  get.set(startedThreadsAtom, [startedThread(threadId, title, project ?? null), ...get(startedThreadsAtom)]);
  get.set(layoutPrototypeAtoms.threadId, threadId);
  get.set(layoutPrototypeAtoms.home, false);
  get.set(homeDraftAtom, "");
});

const startThreadAtom = DaemonAtomRpc.runtime.fn<NewThreadDraft>()(startThread);

export function useNewThread() {
  const draftProject = useAtomValue(layoutPrototypeAtoms.draftProject);
  const [draft, setDraft] = useAtom(homeDraftAtom);
  const [started, start] = useAtom(startThreadAtom);
  const text = draft.trim();
  const sendable = text !== "" && !started.waiting;
  return {
    draft,
    setDraft,
    sendable,
    failure: Option.getOrUndefined(Option.map(AsyncResult.cause(started), Cause.pretty)),
    send: () => {
      if (sendable) start({ text, project: draftProject === noProject ? undefined : draftProject });
    },
  };
}
