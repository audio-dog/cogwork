import {
  Connection,
  ConnectionReadiness,
  connectionIdOf,
  ParkReason,
  type ParkRecord,
  WorkflowCatalogKey,
  WorkflowId,
  WorkflowNodeId,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";

import type { ConnectionStoreService } from "../connections/connection";
import type { Credential } from "../connections/credential-store";
import { CoordinationError, type CoordinationService, fold } from "../coordination";
import type { TriggerSubscription } from "../triggers/trigger-source";
import {
  type GranolaNoteSnapshot,
  type GranolaSourceAdapter,
  granolaSourceAdaptersOf,
} from "./granola-source-adapters";

export const connectionId = connectionIdOf("granola", "person@example.com");
const connection = Connection.make({
  id: connectionId,
  system: "granola",
  account: "person@example.com",
  status: "established",
});
export const generated = WorkflowCatalogKey.make("granola.note-generated");
export const edited = WorkflowCatalogKey.make("granola.note-edited");
export const subscription: TriggerSubscription = {
  workflow: WorkflowId.make("granola-to-issue"),
  trigger: WorkflowNodeId.make("note"),
  operation: WorkflowNodeId.make("extract"),
  entry: generated,
  parameters: [],
  filters: [],
  workspaces: [],
  catchUp: { since: Date.parse("2026-10-28T00:00:00.000Z") },
};
export const note: GranolaNoteSnapshot = {
  connection: connectionId,
  noteId: "note-1",
  updatedAt: "2026-10-29T15:00:00.000Z",
  updatedAtMillis: Date.parse("2026-10-29T15:00:00.000Z"),
  title: "Weekly product sync",
  attendees: ["Taylor <taylor@example.com>", "Ari <ari@example.com>"],
  calendarEvent: "Weekly product sync · 2026-10-29 09:00 MDT",
  summary: "Decided to ship the smaller change.",
  transcript: "Taylor: Ship the smaller change.\nAri: Agreed.",
};

const coordinationView = (revision: string | null, parks: ReadonlyArray<ParkRecord>) =>
  fold(
    {
      claim: null,
      attempts: [],
      handbacks: [],
      parks,
      revision: revision === null ? null : { observed: revision, processed: {} },
    },
    "cogwork",
    0,
  );

export const coordinationService = (
  revisionOf: (noteId: string) => string | null = () => null,
  planRejected: (noteId: string) => boolean = () => false,
): CoordinationService => ({
  fold,
  stackedOnIn: () => Effect.die("unused"),
  activeClaimsByUs: Effect.die("unused"),
  read: (ref) => {
    const noteId = Predicate.isTagged(ref, "GranolaNote") ? ref.noteId : null;
    const revision = noteId === null ? null : revisionOf(noteId);
    const parks = (
      noteId !== null && planRejected(noteId)
        ? [
            {
              reason: ParkReason.cases.PlanRejected.make({
                reason: "Granola note has no transcript",
                entry: generated,
              }),
              atMillis: 1,
            },
          ]
        : []
    ) satisfies ReadonlyArray<ParkRecord>;
    return Effect.succeed(coordinationView(revision, parks));
  },
  claim: () => Effect.die("unused"),
  release: () => Effect.die("unused"),
  recordAttempt: () => Effect.die("unused"),
  park: (ref, reason) => {
    const noteId = Predicate.isTagged(ref, "GranolaNote") ? ref.noteId : null;
    const revision = noteId === null ? null : revisionOf(noteId);
    if (revision === null) {
      return Effect.fail(
        new CoordinationError({
          reason: "refused",
          retryable: false,
          message: "source revision must be observed first",
        }),
      );
    }
    return Effect.succeed(coordinationView(revision, [{ reason, atMillis: 1 }]));
  },
  handBack: () => Effect.die("unused"),
  observe: () => Effect.die("unused"),
  startOver: () => Effect.die("unused"),
  recordStackedOnClosed: () => Effect.die("unused"),
  clearStackedOnClosed: () => Effect.die("unused"),
  recordStackedOnMerged: () => Effect.die("unused"),
});

export const credential = (source: Credential["source"]): Credential => ({
  source,
  token: Redacted.make("secret"),
  identity: null,
});

export const connectionStore = (
  selected: Credential,
  readiness: ConnectionReadiness = ConnectionReadiness.cases.Ready.make({}),
): ConnectionStoreService => ({
  overview: Effect.succeed({ connections: [{ system: "granola", connection, readiness }] }),
  find: () => Exit.succeed(connection),
  findSystem: () => Exit.succeed(connection),
  bearer: () => Exit.succeed(selected),
  readiness: () => Exit.succeed(readiness),
  requireReady: () => Effect.void,
  requireSystemReady: () => Effect.void,
  establish: () => Effect.die("unused"),
  revoke: () => Effect.die("unused"),
  remove: () => Effect.die("unused"),
});

export const adapter = (
  calls: Ref.Ref<number>,
  result: ReadonlyArray<GranolaNoteSnapshot>,
): GranolaSourceAdapter => ({
  read: () => Ref.update(calls, (count) => count + 1).pipe(Effect.map(() => result)),
});

const urlOf = (input: RequestInfo | URL) => (input instanceof Request ? input.url : String(input));

export const httpAdapters = (
  responses: ReadonlyArray<unknown>,
  urls: Ref.Ref<ReadonlyArray<string>>,
  bodies: Ref.Ref<ReadonlyArray<string>>,
) =>
  Effect.gen(function* () {
    const index = yield* Ref.make(0);
    const context = yield* Effect.context<never>();
    const fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init);
      return Effect.all(
        {
          body: Effect.promise(() => request.clone().text()),
          response: Ref.modify(index, (current) => [responses[current], current + 1]),
        },
        { concurrency: 1 },
      ).pipe(
        Effect.tap(({ body }) =>
          Effect.all(
            [
              Ref.update(urls, (current) => [...current, urlOf(input)]),
              Ref.update(bodies, (current) => [...current, body]),
            ],
            { concurrency: 1, discard: true },
          ),
        ),
        Effect.map(({ response }) => Response.json(response, { status: 200 })),
        Effect.runPromiseWith(context),
      );
    };
    const clientContext = yield* Layer.build(
      FetchHttpClient.layer.pipe(Layer.provide(Layer.succeed(FetchHttpClient.Fetch, fetch))),
    );
    return granolaSourceAdaptersOf(Context.get(clientContext, HttpClient.HttpClient));
  });
