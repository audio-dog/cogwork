import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Metric from "effect/Metric";
import * as MutableRef from "effect/MutableRef";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";
import { afterEach, vi } from "vitest";

import { controlStoreClientLayer, controlStoreWriteGateWaitDuration } from "./control-store";
import {
  controlStoreBackups,
  pokeRenameShapedStore,
  query,
  schemaDiff,
  storeAt,
  temporaryStore,
  withStore,
} from "./control-store-fixtures";

const pushSchemaMock = vi.hoisted(() => vi.fn<typeof import("drizzle-kit/payload/sqlite").pushSchema>());

vi.mock("drizzle-kit/payload/sqlite", () =>
  vi
    .importActual<typeof import("drizzle-kit/payload/sqlite")>("drizzle-kit/payload/sqlite")
    .then((actual) => {
      pushSchemaMock.mockImplementation(actual.pushSchema);
      return { ...actual, pushSchema: pushSchemaMock };
    }),
);

const lockHolderScript = `
const lockfile = require("proper-lockfile");
lockfile.lock(process.argv[1], { realpath: false }).then(() => {
  process.stdout.write("locked\\n");
  process.stdin.resume();
});
`;

const busyTimeoutAt = (storePath: string, busyTimeout: number) =>
  SqlClient.SqlClient.pipe(
    Effect.flatMap((sql) => sql.unsafe<{ readonly timeout: number }>("PRAGMA busy_timeout")),
    Effect.provide(controlStoreClientLayer(storePath, { busyTimeout })),
    Effect.scoped,
  );

afterEach(() => pushSchemaMock.mockClear());

layer(NodeServices.layer)((it) => {
  it.effect("keeps a store valid when two boots race to converge it", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const results = yield* Effect.all([storeAt(storePath), storeAt(storePath)], {
        concurrency: "unbounded",
      });

      assert.isTrue(results.some((store) => store.health === "available"));
      assert.deepStrictEqual(yield* storeAt(storePath), { health: "available" });
      assert.deepStrictEqual(yield* query(storePath, "PRAGMA integrity_check"), [{ integrity_check: "ok" }]);
    }),
  );

  it.effect("serializes racing rename-shaped preflights", () =>
    Effect.gen(function* () {
      const actualPushSchema = pushSchemaMock.getMockImplementation();
      if (!actualPushSchema) return yield* Effect.die("missing pushSchema implementation");
      const concurrency = MutableRef.make({ active: 0, maximum: 0 });
      pushSchemaMock.mockImplementation((...args) => {
        const current = MutableRef.get(concurrency);
        MutableRef.set(concurrency, {
          active: current.active + 1,
          maximum: Math.max(current.maximum, current.active + 1),
        });
        return Promise.resolve()
          .then(() => actualPushSchema(...args))
          .finally(() => MutableRef.update(concurrency, (state) => ({ ...state, active: state.active - 1 })));
      });
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => pushSchemaMock.mockImplementation(actualPushSchema)),
      );
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { dir, storePath } = yield* temporaryStore();
      yield* pokeRenameShapedStore(storePath);

      const results = yield* Effect.all([storeAt(storePath), storeAt(storePath)], {
        concurrency: "unbounded",
      });
      const backups = controlStoreBackups(yield* fs.readDirectory(dir));

      assert.strictEqual(MutableRef.get(concurrency).maximum, 1);
      assert.isTrue(results.some((store) => store.health === "available"));
      assert.strictEqual(backups.length, 1);
      assert.deepStrictEqual(
        yield* query(path.join(dir, backups[0] ?? "missing"), "SELECT id FROM workspaces"),
        [{ id: "workspace-1" }],
      );
    }),
  );

  it.effect(
    "waits for a cross-process schema preflight lock",
    () =>
      Effect.gen(function* () {
        const { storePath } = yield* temporaryStore();
        const child = yield* ChildProcess.make(process.execPath, ["-e", lockHolderScript, storePath]);
        const ready = yield* child.stdout.pipe(
          Stream.decodeText(),
          Stream.runHead,
          Effect.timeout("5 seconds"),
        );
        assert.strictEqual(Option.getOrUndefined(ready)?.trim(), "locked");

        const bootFiber = yield* Effect.forkChild(storeAt(storePath));
        yield* Effect.forEach(Array.from({ length: 20 }), () => Effect.yieldNow, {
          concurrency: 1,
          discard: true,
        });
        assert.isUndefined(bootFiber.pollUnsafe());

        yield* child.kill({ killSignal: "SIGTERM", forceKillAfter: "5 seconds" });
        yield* Effect.ignore(child.exitCode);
        assert.deepStrictEqual(yield* Fiber.join(bootFiber).pipe(Effect.timeout("5 seconds")), {
          health: "available",
        });
      }),
    10_000,
  );

  it.effect("fails closed when the schema preflight lock is compromised", () =>
    Effect.gen(function* () {
      const actualPushSchema = pushSchemaMock.getMockImplementation();
      if (!actualPushSchema) return yield* Effect.die("missing pushSchema implementation");
      const pending = Promise.withResolvers<Awaited<ReturnType<typeof actualPushSchema>>>();
      const started = Deferred.makeUnsafe<void>();
      pushSchemaMock.mockImplementation(() => {
        Deferred.doneUnsafe(started, Effect.void);
        return pending.promise;
      });
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          pending.resolve(schemaDiff([]));
          pushSchemaMock.mockImplementation(actualPushSchema);
        }),
      );
      const fs = yield* FileSystem.FileSystem;
      const { storePath } = yield* temporaryStore();
      const bootFiber = yield* Effect.forkChild(storeAt(storePath));
      yield* Deferred.await(started);

      assert.strictEqual(pushSchemaMock.mock.calls.length, 1);
      assert.isTrue(yield* fs.exists(`${storePath}.lock`));
      yield* fs.remove(`${storePath}.lock`, { recursive: true });

      const store = yield* Fiber.join(bootFiber);
      assert.strictEqual(store.health, "unavailable");
      assert.isTrue(store.health === "unavailable" && store.message.includes("schema lock was compromised"));
    }),
  );

  it.effect("measures time waiting for the write gate", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const before = (yield* Metric.value(controlStoreWriteGateWaitDuration)).count;
      yield* withStore(storePath, (store) => store.withWrite(Effect.void));
      assert.strictEqual((yield* Metric.value(controlStoreWriteGateWaitDuration)).count, before + 1);
    }),
  );

  it.effect("preserves an explicit zero busy timeout", () =>
    Effect.gen(function* () {
      const { storePath } = yield* temporaryStore();
      const settings = yield* busyTimeoutAt(storePath, 0);

      assert.deepStrictEqual(settings, [{ timeout: 0 }]);
    }),
  );
});
