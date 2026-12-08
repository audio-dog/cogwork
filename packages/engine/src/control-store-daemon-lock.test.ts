import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import { TestClock } from "effect/testing";

import { ControlStoreInUse, daemonLockLayer } from "./control-store-boot";
import { storeAt, temporaryStore } from "./control-store-fixtures";
import { Fixture, fixtureLayer, serverDependencies } from "./daemon-composition-fixtures";

const holdDaemonLock = (storePath: string) => Layer.build(daemonLockLayer(storePath));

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
      yield* Effect.scoped(holdDaemonLock(storePath));

      assert.isFalse(yield* fs.exists(`${storePath}.daemon.lock`));
      yield* holdDaemonLock(storePath);
    }),
  );

  it.effect("keeps the daemon lock through the store boot's schema lock", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { dir } = yield* temporaryStore();
      const storePath = path.join(yield* fs.realPath(dir), "control.db");

      const health = yield* holdDaemonLock(storePath).pipe(Effect.andThen(storeAt(storePath)), Effect.scoped);

      assert.deepStrictEqual(health, { health: "available" });
      assert.isFalse(yield* fs.exists(`${storePath}.daemon.lock`));
    }),
  );

  it.effect("takes over a lock that a dead daemon left past the stale window", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { storePath } = yield* temporaryStore();
      const leftLock = `${storePath}.daemon.lock`;
      yield* fs.makeDirectory(leftLock);
      const madeAt = Option.getOrThrow((yield* fs.stat(leftLock)).mtime).getTime() / 1000;
      yield* fs.utimes(leftLock, madeAt - 30, madeAt - 30);

      const start = yield* holdDaemonLock(storePath).pipe(Effect.forkChild);
      yield* awaitAcrossTestClock(start);

      assert.isTrue(Exit.isSuccess(yield* Fiber.await(start)));
    }),
  );
});

layer(Layer.provideMerge(fixtureLayer(), NodeServices.layer))((it) => {
  it.effect("refuses a second daemon server before it boots the store", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { controlStorePath, fetchStub, serverLayer } = yield* Fixture;
      yield* holdDaemonLock(controlStorePath);

      const second = yield* Layer.build(Layer.provide(serverLayer, serverDependencies(fetchStub))).pipe(
        Effect.scoped,
        Effect.forkChild,
      );
      yield* awaitAcrossTestClock(second);

      assert.instanceOf(yield* Effect.flip(Fiber.join(second)), ControlStoreInUse);
      assert.isFalse(yield* fs.exists(controlStorePath));
    }),
  );
});
