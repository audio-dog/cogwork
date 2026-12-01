import { ContextFs } from "@cogwork/engine";
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodePath from "@effect/platform-node/NodePath";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";

import { contextFsLayer } from "./platform";
import { missing } from "./platform-fixtures";

const contextTestLayer = contextFsLayer.pipe(Layer.provideMerge(NodeServices.layer));

describe("contextFsLayer against a real filesystem", () => {
  it.effect("keeps readable files when a listed child disappears", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const context = yield* ContextFs.ContextFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-context-race-" });
      yield* fs.writeFileString(path.join(root, "keep.md"), "keep");
      yield* fs.writeFileString(path.join(root, "gone.md"), "gone");

      assert.deepStrictEqual(yield* context.readDirectory(root), ["keep.md"]);
    }).pipe(
      Effect.scoped,
      Effect.provide(
        contextFsLayer.pipe(
          Layer.provideMerge(
            Layer.merge(
              Layer.effect(
                FileSystem.FileSystem,
                Effect.map(FileSystem.FileSystem, (fs) =>
                  FileSystem.FileSystem.of({
                    ...fs,
                    stat: (target) =>
                      String(target).endsWith("gone.md")
                        ? Effect.fail(missing("stat", String(target)))
                        : fs.stat(target),
                  }),
                ),
              ).pipe(Layer.provide(NodeFileSystem.layer)),
              NodePath.layer,
            ),
          ),
        ),
      ),
    ),
  );

  it.effect("lists only files from an Authoring tree and treats a missing directory as empty", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const context = yield* ContextFs.ContextFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-context-" });
      const rules = path.join(root, "rules");
      yield* fs.makeDirectory(rules, { recursive: true });
      yield* fs.writeFileString(path.join(rules, "global.md"), "global rules");

      assert.isTrue(yield* context.directoryExists(rules));
      assert.isFalse(yield* context.directoryExists(path.join(root, "missing")));
      assert.deepStrictEqual(yield* context.readDirectory(rules), ["global.md"]);
      assert.deepStrictEqual(yield* context.readDirectory(path.join(root, "missing")), []);

      const nestedRules = path.join(rules, "nested");
      yield* fs.makeDirectory(nestedRules);
      yield* fs.writeFileString(path.join(nestedRules, "local.md"), "local rules");
      assert.deepStrictEqual([...(yield* context.readDirectory(rules, { recursive: true }))].sort(), [
        "global.md",
        path.join("nested", "local.md"),
      ]);

      const file = path.join(root, "not-a-directory");
      yield* fs.writeFileString(file, "not a directory");
      const error = yield* Effect.flip(context.readDirectory(file));
      assert.strictEqual(error._tag, "ContextFsError");
      assert.include(error.operation, "read files");
    }).pipe(Effect.scoped, Effect.provide(contextTestLayer)),
  );

  it.effect("reads a present file and returns null for an absent one", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const context = yield* ContextFs.ContextFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-context-" });
      const agents = path.join(root, "AGENTS.md");
      yield* fs.writeFileString(agents, "repo rules");

      assert.strictEqual(yield* context.readFile(agents), "repo rules");
      assert.isNull(yield* context.readFile(path.join(root, "missing.md")));
    }).pipe(Effect.scoped, Effect.provide(contextTestLayer)),
  );

  it.effect("writes a context file and creates its parent directory", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const context = yield* ContextFs.ContextFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-context-write-" });
      const target = path.join(root, "nested", "INSTRUCTIONS.md");

      yield* context.writeFile(target, "operating instructions");

      assert.strictEqual(yield* fs.readFileString(target), "operating instructions");
    }).pipe(Effect.scoped, Effect.provide(contextTestLayer)),
  );

  it.effect("replaces a context-file symlink without writing through it", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const context = yield* ContextFs.ContextFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-context-symlink-" });
      const victim = path.join(root, "victim.md");
      const target = path.join(root, "run", "INSTRUCTIONS.md");
      yield* fs.makeDirectory(path.dirname(target), { recursive: true });
      yield* fs.writeFileString(victim, "keep me");
      yield* fs.symlink(victim, target);

      yield* context.writeFile(target, "operating instructions");

      assert.strictEqual(yield* fs.readFileString(target), "operating instructions");
      assert.strictEqual(yield* fs.readFileString(victim), "keep me");
    }).pipe(Effect.scoped, Effect.provide(contextTestLayer)),
  );

  it.effect("copies a skill directory with its siblings and replaces any stale destination", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const context = yield* ContextFs.ContextFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-context-" });

      const source = path.join(root, "skills", "implement-agent");
      yield* fs.makeDirectory(path.join(source, "reference"), { recursive: true });
      yield* fs.writeFileString(path.join(source, "SKILL.md"), "skill body");
      yield* fs.writeFileString(path.join(source, "reference", "notes.md"), "sibling notes");

      const dest = path.join(root, "home", "skills", "implement-agent");
      yield* fs.makeDirectory(dest, { recursive: true });
      yield* fs.writeFileString(path.join(dest, "stale.md"), "left over from a prior run");

      yield* context.copyDirectory(source, dest);

      assert.strictEqual(yield* fs.readFileString(path.join(dest, "SKILL.md")), "skill body");
      assert.strictEqual(yield* fs.readFileString(path.join(dest, "reference", "notes.md")), "sibling notes");
      assert.isFalse(yield* fs.exists(path.join(dest, "stale.md")));

      yield* context.removeDirectory(dest);
      assert.isFalse(yield* fs.exists(dest));
    }).pipe(Effect.scoped, Effect.provide(contextTestLayer)),
  );
});
