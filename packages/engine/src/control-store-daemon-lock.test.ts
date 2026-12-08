import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Scope from "effect/Scope";
import { TestClock } from "effect/testing";

import { ControlStoreInUse, daemonLockLayer } from "./control-store-boot";
import { temporaryStore } from "./control-store-fixtures";

const holdDaemonLock = (storePath: string) =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    yield* Layer.buildWithScope(daemonLockLayer(storePath), scope);
    return scope;
  });

const awaitAcrossTestClock = <A, E>(fiber: Fiber.Fiber<A, E>) =>
  TestClock.adjust("500 millis").pipe(
    Effect.andThen(Effect.yieldNow),
    Effect.repeat({ until: () => fiber.pollUnsafe() !== undefined }),
  );

layer(NodeServices.layer)((it) => {
  it.effect("refuses a second daemon while the first one holds the store", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      yield* holdDaemonLock(storePath);

      const second = yield* holdDaemonLock(storePath).pipe(Effect.scoped, Effect.forkChild);
      yield* awaitAcrossTestClock(second);
      const error = yield* Effect.flip(Fiber.join(second));

      assert.instanceOf(error, ControlStoreInUse);
      assert.include(error.message, storePath);
    }),
  );

  it.effect("lets a new daemon start after the first one stops", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { storePath } = yield* temporaryStore();
      const first = yield* holdDaemonLock(storePath);
      yield* Scope.close(first, Exit.void);

      assert.isFalse(yield* fs.exists(`${storePath}.daemon.lock`));
      yield* holdDaemonLock(storePath);
      assert.isTrue(yield* fs.exists(`${storePath}.daemon.lock`));
    }),
  );

  it.effect("takes over a lock that a dead daemon left past the stale window", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { storePath } = yield* temporaryStore();
      const leftLock = `${storePath}.daemon.lock`;
      yield* fs.makeDirectory(leftLock);
      yield* fs.utimes(leftLock, 0, 0);

      const start = yield* holdDaemonLock(storePath).pipe(Effect.forkChild);
      yield* awaitAcrossTestClock(start);

      assert.isTrue(Exit.isSuccess(yield* Fiber.await(start)));
    }),
  );
});
