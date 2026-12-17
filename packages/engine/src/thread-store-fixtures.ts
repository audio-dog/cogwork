import * as NodeServices from "@effect/platform-node/NodeServices";
import type { LogStore } from "@tanstack/ai-persistence";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { bootControlStoreLayer } from "./control-store";
import { temporaryStore } from "./control-store-fixtures";
import * as ThreadIndexStore from "./thread-index-store";
import * as ThreadLogStore from "./thread-log-store";

export class TwinThreadLogStore extends Context.Service<TwinThreadLogStore, LogStore>()(
  "@cogwork/engine/thread-store-fixtures/TwinThreadLogStore",
) {}

export const threadStoreLayer = (storePath: string) =>
  Layer.mergeAll(
    ThreadLogStore.layer,
    ThreadIndexStore.layer,
    Layer.effect(TwinThreadLogStore, ThreadLogStore.make),
  ).pipe(
    Layer.provide(ThreadLogStore.listenersLayer),
    Layer.provide(bootControlStoreLayer(storePath, { backupDirectory: `${storePath}.backups` })),
    Layer.provide(NodeServices.layer),
  );

export const onTemporaryStore = <A, E, R>(layerAt: (storePath: string) => Layer.Layer<A, E, R>) =>
  Layer.unwrap(Effect.map(temporaryStore(), ({ storePath }) => layerAt(storePath))).pipe(
    Layer.provide(NodeServices.layer),
  );

export const threadStoreTestLayer = onTemporaryStore(threadStoreLayer);
