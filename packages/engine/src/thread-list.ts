// PROTOTYPE of wayfinder ticket #1728: the list of threads (SS-51). A snapshot of the thread index
// of `@tanstack/ai-harness`, then each row that changes.

import { ThreadFailure, ThreadId, type ThreadListItem, ThreadState, ThreadSummary } from "@cogwork/contracts";
import type { createHarnessHost } from "@tanstack/ai-harness";
import type { SessionIndexStore } from "@tanstack/ai-persistence";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { bounded, failed, noThread, untilAborted } from "./thread-host-boundary";

type Host = ReturnType<typeof createHarnessHost>;

const decodeSummary = Schema.decodeUnknownEffect(ThreadSummary);

const HostEvent = Schema.Union([
  Schema.Struct({ type: Schema.tag("session"), threadId: ThreadId, entry: Schema.Unknown }),
  Schema.Struct({ type: Schema.tag("status"), threadId: ThreadId, status: ThreadState.fields.status }),
  Schema.Struct({ type: Schema.tag("session-deleted"), threadId: ThreadId }),
]).pipe(Schema.toTaggedUnion("type"));
const decodeHostEvent = Schema.decodeUnknownOption(HostEvent);

const IndexEntry = Schema.Struct({
  threadId: ThreadId,
  parentThreadId: Schema.optional(Schema.String),
  harness: Schema.optional(Schema.String),
  title: Schema.optional(Schema.String),
  pinned: Schema.optional(Schema.Boolean),
  archived: Schema.optional(Schema.Boolean),
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
  usage: Schema.optional(Schema.Struct({ turns: Schema.Finite, totalTokens: Schema.Finite })),
  metadata: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
});
type IndexEntry = typeof IndexEntry.Type;
const decodeIndexEntry = Schema.decodeUnknownOption(IndexEntry);

const summaryOf = (entry: IndexEntry, status: ThreadState["status"]) =>
  decodeSummary({
    threadId: entry.threadId,
    harness: entry.harness ?? "",
    title: entry.title,
    pinned: entry.pinned ?? false,
    archived: entry.archived ?? false,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    turns: entry.usage?.turns ?? 0,
    totalTokens: entry.usage?.totalTokens ?? 0,
    status,
    metadata: entry.metadata ?? {},
  });

interface ThreadList {
  readonly entries: ReadonlyMap<ThreadId, IndexEntry>;
  readonly statuses: ReadonlyMap<ThreadId, ThreadState["status"]>;
}

const listChange = Effect.fn("ThreadList.listChange")(function* (
  list: ThreadList,
  event: typeof HostEvent.Type,
) {
  return yield* HostEvent.match(event, {
    session: ({ threadId, entry }) =>
      Effect.gen(function* () {
        const decoded = decodeIndexEntry(entry);
        if (Option.isNone(decoded) || decoded.value.parentThreadId !== undefined) {
          return [list, Array.of<ThreadListItem>()] as const;
        }
        const thread = yield* summaryOf(decoded.value, list.statuses.get(threadId) ?? "idle");
        const entries = new Map(list.entries).set(threadId, decoded.value);
        return [{ ...list, entries }, [{ _tag: "Changed", thread } satisfies ThreadListItem]] as const;
      }),
    status: ({ threadId, status }) =>
      Effect.gen(function* () {
        const statuses = new Map(list.statuses).set(threadId, status);
        const known = list.entries.get(threadId);
        if (known === undefined) return [{ ...list, statuses }, Array.of<ThreadListItem>()] as const;
        const thread = yield* summaryOf(known, status);
        return [{ ...list, statuses }, [{ _tag: "Changed", thread } satisfies ThreadListItem]] as const;
      }),
    "session-deleted": ({ threadId }) =>
      Effect.succeed([list, [{ _tag: "Removed", threadId } satisfies ThreadListItem]] as const),
  });
});

const isThreadFailure = Predicate.isTagged("ThreadFailure");

const threadList = Effect.fn("ThreadList.watch")(function* (host: Host, index: SessionIndexStore) {
  const { entries } = yield* bounded("store", noThread, "list the threads", () => index.list({}));
  const roots = entries.flatMap((entry) => Option.toArray(decodeIndexEntry(entry)));
  const threads = yield* Effect.forEach(
    roots.filter((entry) => entry.parentThreadId === undefined),
    (entry) => summaryOf(entry, "idle"),
    { concurrency: 1 },
  );
  const known: ThreadList = {
    entries: new Map(roots.map((entry) => [entry.threadId, entry])),
    statuses: new Map(),
  };
  return Stream.make<ReadonlyArray<ThreadListItem>>({ _tag: "Snapshot", threads }).pipe(
    Stream.concat(
      untilAborted((signal) => host.events({ signal }), noThread).pipe(
        Stream.flatMap((event) => Stream.fromIterable(Option.toArray(decodeHostEvent(event)))),
        Stream.mapAccumEffect(() => known, listChange),
      ),
    ),
  );
});

export const watchThreadList = (host: Host, index: SessionIndexStore) =>
  Stream.unwrap(threadList(host, index)).pipe(
    Stream.mapError((error) => (isThreadFailure(error) ? error : failed("store", noThread)(error))),
  );
