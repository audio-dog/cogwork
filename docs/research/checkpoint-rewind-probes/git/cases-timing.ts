import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";

import {
  check,
  checkpointRef,
  emptyFolder,
  fact,
  git,
  probeCase,
  probeRoot,
  run,
  timed,
  write,
} from "./case-kit.ts";
import { capture, deleteRefs, diff, restore } from "./checkpoint.ts";
import { touchManyFiles, writeManyFiles } from "./node-fs.ts";

const firstCaptureLimitMillis = 5000;
const largeFileCount = 100_000;
const filesInFolder = 100;
const cogworkWorktree = import.meta.dirname.replace(/\/docs\/research\/checkpoint-rewind-probes\/git$/, "");

const trackedFileCount = (repository: string) =>
  git(repository, "ls-files").pipe(Effect.map((names) => names.split("\n").length));

/** The times of each call in one Repository. It changes files, so it runs only in a test folder. */
const measure = Effect.fnUntraced(function* (repository: string, thread: string) {
  const ref = (name: string | number) => checkpointRef(thread, name);
  yield* git(repository, "status", "--porcelain");
  const tracked = yield* trackedFileCount(repository);
  const firstFromHead = yield* timed(capture({ repository, ref: ref("seed-head"), seed: "head" }));
  const first = yield* timed(capture({ repository, ref: ref(0), seed: "person-index" }));

  const names = (yield* git(repository, "ls-files"))
    .split("\n")
    .filter((name) => /\.(txt|ts|md)$/.test(name));
  yield* Effect.forEach(
    names.slice(0, 10),
    (name) => write(repository, name, `changed by the timing case\n`),
    {
      discard: true,
    },
  );
  yield* Effect.forEach(
    [1, 2, 3, 4, 5],
    (index) => write(repository, `timing-new-${index}.txt`, `new ${index}\n`),
    {
      discard: true,
    },
  );
  const later = yield* timed(capture({ repository, ref: ref(1) }));
  const turnDiff = yield* timed(diff({ repository, from: ref(0), to: ref(1) }));
  const restored = yield* timed(restore({ repository, ref: ref(0) }));
  const afterRestore = yield* timed(capture({ repository, ref: ref(2) }));

  return {
    tracked,
    firstFromHeadMillis: firstFromHead.millis,
    firstFromPersonIndexMillis: first.millis,
    laterFromKeptIndexMillis: later.millis,
    diffMillis: turnDiff.millis,
    diffFiles: turnDiff.value.files.length,
    restoreMillis: restored.millis,
    captureAfterRestoreMillis: afterRestore.millis,
  };
});

const largeRepository = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const repository = `${probeRoot}/case-2-large`;
  const ready = yield* fs.exists(`${repository}/.git/probe-ready`);
  if (ready) {
    yield* git(repository, "reset", "--quiet", "--hard");
    yield* git(repository, "clean", "--quiet", "-fd");
    yield* deleteRefs({ repository, prefix: "refs/cogwork/" });
    yield* fs.remove(`${repository}/.git/cogwork-kept-capture-index`, { force: true });
    return yield* fs.realPath(repository);
  }
  const folder = yield* emptyFolder("case-2-large");
  yield* git(folder, "init", "--quiet", "--initial-branch=main");
  yield* git(folder, "config", "user.name", "Probe Person");
  yield* git(folder, "config", "user.email", "person@example.invalid");
  yield* Effect.sync(() => writeManyFiles(folder, largeFileCount, filesInFolder));
  // The commit starts `git gc --auto` in the background for 100,000 loose objects. That work
  // must end before the measurement, so the case packs the objects itself, as a Repository of
  // this size is packed.
  yield* git(folder, "config", "gc.auto", "0");
  yield* git(folder, "add", "-A");
  yield* git(folder, "commit", "--quiet", "-m", "100,000 files");
  yield* git(folder, "gc", "--quiet");
  yield* git(folder, "config", "--unset", "gc.auto");
  yield* write(folder, ".git/probe-ready", "");
  return folder;
});

const case2 = probeCase(
  "2",
  "The time of the first capture and of a later capture, in this repository and in a large Repository (GC-42)",
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const gitVersion = yield* git(probeRoot, "--version");
    const loadAtStart = yield* run(probeRoot, "uptime", []);

    const cogworkCopy = `${probeRoot}/case-2-cogwork`;
    yield* run(cogworkWorktree, "git", ["worktree", "remove", "--force", cogworkCopy]);
    yield* git(cogworkWorktree, "worktree", "add", "--quiet", "--detach", cogworkCopy, "HEAD");
    const cogwork = yield* measure(cogworkCopy, "timing-1741-copy").pipe(
      Effect.ensuring(
        Effect.all([
          Effect.ignore(
            deleteRefs({ repository: cogworkWorktree, prefix: "refs/cogwork/checkpoints/timing-1741-copy/" }),
          ),
          run(cogworkWorktree, "git", ["worktree", "remove", "--force", cogworkCopy]),
        ]),
      ),
    );

    const liveRef = (turn: number) => checkpointRef("timing-1741-live", turn);
    const liveGitDir = yield* git(cogworkWorktree, "rev-parse", "--absolute-git-dir");
    const live = yield* Effect.gen(function* () {
      const first = yield* timed(
        capture({ repository: cogworkWorktree, ref: liveRef(0), seed: "person-index" }),
      );
      const later = yield* timed(capture({ repository: cogworkWorktree, ref: liveRef(1) }));
      return { firstFromPersonIndexMillis: first.millis, laterFromKeptIndexMillis: later.millis };
    }).pipe(
      Effect.ensuring(
        Effect.all([
          Effect.ignore(
            deleteRefs({ repository: cogworkWorktree, prefix: "refs/cogwork/checkpoints/timing-1741-live/" }),
          ),
          Effect.ignore(fs.remove(`${liveGitDir}/cogwork-kept-capture-index`, { force: true })),
        ]),
      ),
    );

    const large = yield* largeRepository;
    const largeTimes = yield* measure(large, "timing-large");
    const largeRef = (name: string) => checkpointRef("timing-large", name);
    const fromPersonIndex = (name: string) =>
      timed(capture({ repository: large, ref: largeRef(name), seed: "person-index" }));
    const fromKeptIndex = (name: string) => timed(capture({ repository: large, ref: largeRef(name) }));

    yield* Effect.sync(() =>
      touchManyFiles(large, largeFileCount, filesInFolder, new Date(Date.now() - 120_000)),
    );
    const touchedPersonFirst = yield* fromPersonIndex("touched-person-1");
    const touchedPersonNext = yield* fromPersonIndex("touched-person-2");
    yield* Effect.sync(() =>
      touchManyFiles(large, largeFileCount, filesInFolder, new Date(Date.now() - 60_000)),
    );
    const touchedKeptFirst = yield* fromKeptIndex("touched-kept-1");
    const touchedKeptNext = yield* fromKeptIndex("touched-kept-2");
    yield* git(large, "status", "--porcelain");
    const touchedPersonAfterStatus = yield* fromPersonIndex("touched-person-3");

    yield* Effect.sync(() =>
      writeManyFiles(`${large}/not-tracked`, 20_000, filesInFolder, crypto.randomUUID()),
    );
    const newFolderPersonFirst = yield* fromPersonIndex("new-folder-person-1");
    const newFolderPersonNext = yield* fromPersonIndex("new-folder-person-2");
    const newFolderKept = yield* fromKeptIndex("new-folder-kept");
    yield* fs.remove(`${large}/not-tracked`, { recursive: true });

    const loadAtEnd = yield* run(probeRoot, "uptime", []);

    return [
      fact("the Git version", gitVersion),
      fact("the load of the machine at the start", loadAtStart.stdout.trim()),
      fact("the load of the machine at the end", loadAtEnd.stdout.trim()),
      fact("this repository, a new worktree in a temporary folder (milliseconds)", cogwork),
      fact("this repository, the worktree of this session with `node_modules` (milliseconds)", live),
      fact("a Repository with 100,000 files (milliseconds)", largeTimes),
      fact(
        "100,000 files, after the time of each file changed: the capture starts from the index of the person",
        {
          firstMillis: touchedPersonFirst.millis,
          nextMillis: touchedPersonNext.millis,
          afterGitStatusOfThePersonMillis: touchedPersonAfterStatus.millis,
        },
      ),
      fact("100,000 files, after the time of each file changed: the capture starts from the kept index", {
        firstMillis: touchedKeptFirst.millis,
        nextMillis: touchedKeptNext.millis,
      }),
      fact("100,000 files and a new folder of 20,000 files that are not tracked", {
        fromPersonIndexFirstMillis: newFolderPersonFirst.millis,
        fromPersonIndexNextMillis: newFolderPersonNext.millis,
        fromKeptIndexMillis: newFolderKept.millis,
      }),
      check(
        "this repository: the first capture is in the limit of 5 seconds",
        cogwork.firstFromPersonIndexMillis < firstCaptureLimitMillis,
        `${cogwork.firstFromPersonIndexMillis} ms`,
      ),
      check(
        "100,000 files: the first capture is in the limit of 5 seconds",
        largeTimes.firstFromPersonIndexMillis < firstCaptureLimitMillis,
        `${largeTimes.firstFromPersonIndexMillis} ms`,
      ),
      check(
        "100,000 files: a later capture is in the limit of 5 seconds",
        largeTimes.laterFromKeptIndexMillis < firstCaptureLimitMillis,
        `${largeTimes.laterFromKeptIndexMillis} ms`,
      ),
      check(
        "with the kept index, the capture after a slow capture is in the limit again",
        touchedKeptNext.millis < firstCaptureLimitMillis && newFolderKept.millis < firstCaptureLimitMillis,
        { afterTheTimeChange: touchedKeptNext.millis, withTheNewFolder: newFolderKept.millis },
      ),
    ];
  }),
);

export const timingCases = [case2];
