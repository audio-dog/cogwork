import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Stream from "effect/Stream";

/**
 * One tick for each time that the entry `name` of `folder` can have changed, and one tick when the
 * watch is in place. The watch is on the folder, not on the entry: a watch on a file follows the
 * inode of that file, and it sees nothing after an editor saves with a rename. The kind of an event
 * has no meaning: Node reports a save in place as a rename also. A folder that does not exist
 * gives no tick.
 */
const watchName = (folder: string, name: string) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const inPlace = yield* Deferred.make<void>();
      const events = fs.watch(folder, { onReady: () => Deferred.doneUnsafe(inPlace, Exit.void) }).pipe(
        Stream.filter((event) => event.path === name),
        Stream.as(undefined),
        Stream.catchCause((cause) =>
          Stream.fromEffect(Effect.logDebug("A watch on a settings folder stopped", { folder, cause })).pipe(
            Stream.drain,
          ),
        ),
      );
      return Stream.merge(Stream.fromEffect(Deferred.await(inPlace)), events);
    }),
  );

/**
 * A person can keep a Settings file in another folder and put a symbolic link in its place. A save
 * then changes the folder of the target, and the folder of the link has no event.
 */
const watchLinkTarget = (path: Path.Path, file: string) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const target = yield* fs.realPath(file).pipe(Effect.orElseSucceed(() => file));
      if (target === file) return Stream.empty;
      return watchName(path.dirname(target), path.basename(target));
    }),
  );

const watchLevels = (
  path: Path.Path,
  folder: string,
  name: string,
  below: ReadonlyArray<string>,
): Stream.Stream<void, never, FileSystem.FileSystem> => {
  const [next, ...rest] = below;
  const entry = path.join(folder, name);
  const belowEntry = next === undefined ? watchLinkTarget(path, entry) : watchLevels(path, entry, next, rest);
  return watchName(folder, name).pipe(
    Stream.switchMap(() => Stream.merge(Stream.make(undefined), belowEntry)),
  );
};

/**
 * One tick for each time that the file `anchor/segments` can have changed. A tick is a reason to
 * read the file again, and it is not a description of the change. The anchor must exist. Each
 * folder between the anchor and the file can be absent, appear, and go: a tick of one level puts
 * the watch of the level below in place again. Thus the watch does not depend on a watcher that
 * follows a path through a removed folder, which FSEvents does and inotify does not.
 */
export const watchFileBelow = (
  anchor: string,
  segments: readonly [string, ...Array<string>],
): Stream.Stream<void, never, FileSystem.FileSystem | Path.Path> =>
  Stream.unwrap(
    Effect.map(Path.Path, (path) => {
      const [first, ...below] = segments;
      return watchLevels(path, anchor, first, below);
    }),
  );
