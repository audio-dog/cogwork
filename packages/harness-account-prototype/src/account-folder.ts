import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as Schema from "effect/Schema";

export class AccountFolderError extends Schema.TaggedError<AccountFolderError>()("AccountFolderError", {
  reason: Schema.Literals(["same-folder", "entry-is-not-a-link", "private-entry-is-a-link", "filesystem"]),
  path: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {}

export interface AccountFolderLayout {
  readonly firstFolder: string;
  readonly accountFolder: string;
  /** An entry that holds the sign-in. The account folder keeps its own file, and never a link. */
  readonly isPrivate: (entryName: string) => boolean;
  /** An entry that holds no sign-in, and that each folder keeps for itself. */
  readonly isLocal: (entryName: string) => boolean;
  /** Directories that the two accounts must share before the Harness makes them in one folder only. */
  readonly sharedDirectories: ReadonlyArray<string>;
  /** Entries of the account folder that link to a path outside the first folder. */
  readonly outsideLinks: ReadonlyArray<{ readonly entryName: string; readonly target: string }>;
  /**
   * Entries that the Harness can make as a file or a directory in the account folder before the link
   * exists. The function replaces such an entry with the link, and its content is lost.
   */
  readonly replaceableEntries: ReadonlyArray<string>;
}

export type EntryState =
  | { readonly kind: "missing" }
  | { readonly kind: "link"; readonly target: string }
  | { readonly kind: "not-a-link" };

const filesystemError = (path: string) => (cause: PlatformError.PlatformError) =>
  new AccountFolderError({ reason: "filesystem", path, cause });

/** `readlink` on a path that is not a link fails with EINVAL, which Effect reports as an unknown reason. */
const isNotALink = (error: PlatformError.PlatformError) => {
  const cause = error.reason.cause;
  return (
    error.reason._tag === "Unknown" &&
    typeof cause === "object" &&
    cause !== null &&
    "code" in cause &&
    cause.code === "EINVAL"
  );
};

export const readEntryState = Effect.fn("AccountFolder.readEntryState")(function* (entryPath: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  return yield* fileSystem.readLink(entryPath).pipe(
    Effect.map((target): EntryState => ({ kind: "link", target })),
    Effect.catchTag("PlatformError", (error) => {
      if (error.reason._tag === "NotFound") return Effect.succeed<EntryState>({ kind: "missing" });
      if (isNotALink(error)) return Effect.succeed<EntryState>({ kind: "not-a-link" });
      return Effect.fail(filesystemError(entryPath)(error));
    }),
  );
});

const ensureLink = Effect.fn("AccountFolder.ensureLink")(function* (input: {
  readonly linkPath: string;
  readonly target: string;
  readonly replaceable: boolean;
}) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const state = yield* readEntryState(input.linkPath);
  const createLink = fileSystem
    .symlink(input.target, input.linkPath)
    .pipe(Effect.mapError(filesystemError(input.linkPath)));
  const removeEntry = fileSystem
    .remove(input.linkPath, { recursive: true })
    .pipe(Effect.mapError(filesystemError(input.linkPath)));

  if (state.kind === "missing") return yield* createLink;
  if (state.kind === "not-a-link") {
    if (!input.replaceable) {
      return yield* new AccountFolderError({ reason: "entry-is-not-a-link", path: input.linkPath });
    }
    yield* removeEntry;
    return yield* createLink;
  }
  if (path.resolve(path.dirname(input.linkPath), state.target) === input.target) return;
  yield* removeEntry;
  yield* createLink;
});

/**
 * Makes the folder of an account that is not the first account of its Harness (HA-07): a folder that
 * holds only the sign-in, with a link to each other entry of the first folder. A second call brings
 * the folder up to date with entries that the first folder got later.
 */
export const makeAccountFolder = Effect.fn("makeAccountFolder")(function* (layout: AccountFolderLayout) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const firstFolder = path.resolve(layout.firstFolder);
  const accountFolder = path.resolve(layout.accountFolder);
  if (firstFolder === accountFolder) {
    return yield* new AccountFolderError({ reason: "same-folder", path: accountFolder });
  }

  yield* fileSystem
    .makeDirectory(accountFolder, { recursive: true, mode: 0o700 })
    .pipe(Effect.mapError(filesystemError(accountFolder)));
  yield* Effect.forEach(
    layout.sharedDirectories,
    (directory) =>
      fileSystem
        .makeDirectory(path.join(firstFolder, directory), { recursive: true })
        .pipe(Effect.mapError(filesystemError(path.join(firstFolder, directory)))),
    { discard: true },
  );

  const firstEntries = yield* fileSystem
    .readDirectory(firstFolder)
    .pipe(Effect.mapError(filesystemError(firstFolder)));
  const sharedEntries = firstEntries.filter(
    (entryName) => !layout.isPrivate(entryName) && !layout.isLocal(entryName),
  );
  const links = [
    ...sharedEntries.map((entryName) => ({ entryName, target: path.join(firstFolder, entryName) })),
    ...layout.outsideLinks,
  ];
  yield* Effect.forEach(
    links,
    (link) =>
      ensureLink({
        linkPath: path.join(accountFolder, link.entryName),
        target: link.target,
        replaceable: layout.replaceableEntries.includes(link.entryName),
      }),
    { discard: true },
  );

  const accountEntries = yield* fileSystem
    .readDirectory(accountFolder)
    .pipe(Effect.mapError(filesystemError(accountFolder)));
  yield* Effect.forEach(
    accountEntries.filter(layout.isPrivate),
    Effect.fnUntraced(function* (entryName) {
      const entryPath = path.join(accountFolder, entryName);
      const state = yield* readEntryState(entryPath);
      if (state.kind === "link") {
        return yield* new AccountFolderError({ reason: "private-entry-is-a-link", path: entryPath });
      }
    }),
    { discard: true },
  );
  return { accountFolder, linked: links.map((link) => link.entryName).toSorted() };
});

/** The state of each entry of an account folder, for the report of a case. */
export const readAccountFolder = Effect.fn("readAccountFolder")(function* (accountFolder: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const entryNames = yield* fileSystem
    .readDirectory(accountFolder)
    .pipe(Effect.mapError(filesystemError(accountFolder)));
  const states = yield* Effect.forEach(entryNames.toSorted(), (entryName) =>
    readEntryState(path.join(accountFolder, entryName)).pipe(Effect.map((state) => ({ entryName, state }))),
  );
  return {
    links: states.filter(({ state }) => state.kind === "link").map(({ entryName }) => entryName),
    notLinks: states.filter(({ state }) => state.kind === "not-a-link").map(({ entryName }) => entryName),
  };
});

const codexPrivateEntries = new Set(["auth.json", "auth.lock", "auth.json.lock", "models_cache.json"]);
const codexPartitionedModelsCache = /^models_cache\.[^.]+\.json$/;

/** The layout of `CodexHomeLayout.ts` of t3code at `61ee644f`. */
export const codexAccountFolderLayout = (input: {
  readonly firstFolder: string;
  readonly accountFolder: string;
}): AccountFolderLayout => ({
  ...input,
  isPrivate: (entryName) => codexPrivateEntries.has(entryName) || codexPartitionedModelsCache.test(entryName),
  isLocal: (entryName) => ["log", "memories", "tmp", ".DS_Store"].includes(entryName),
  sharedDirectories: [
    "sessions",
    "archived_sessions",
    "sqlite",
    "shell_snapshots",
    "worktrees",
    "skills",
    "plugins",
    "cache",
    "logs",
    "mcp-oauth-locks",
    "thread-writer-locks",
  ],
  outsideLinks: [],
  replaceableEntries: ["mcp-oauth-locks", "thread-writer-locks", ".sqlite-maintenance.lock"],
});

// Claude Code makes `backups` at its first command in a folder. `mcp-needs-auth-cache.json` lists the
// claude.ai connectors of the account.
const claudeLocalEntries = new Set([".DS_Store", "backups", "mcp-needs-auth-cache.json"]);
// The policy of the organization of the sign-in. A sign-in deletes these entries from its folder and
// writes them again, so a link to the first folder does not stay a link.
const claudeOrganizationFiles = ["policy-limits.json", "remote-settings.json"];

/**
 * Claude Code keeps `.claude.json` in the folder only when `CLAUDE_CONFIG_DIR` is set. The first
 * account uses Host login with no `CLAUDE_CONFIG_DIR`, so its file is `~/.claude.json`, outside the
 * folder: pass it as `firstAccountStateFile`.
 */
export const claudeAccountFolderLayout = (input: {
  readonly firstFolder: string;
  readonly accountFolder: string;
  readonly firstAccountStateFile: string | undefined;
  /** `own`: `.claude.json` holds the details of the account, so the account folder keeps its own file. */
  readonly stateFile: "link" | "own";
}): AccountFolderLayout => ({
  firstFolder: input.firstFolder,
  accountFolder: input.accountFolder,
  isPrivate: (entryName) =>
    entryName.startsWith(".credentials.json") ||
    entryName === ".oauth_refresh.lock" ||
    (input.stateFile === "own" && entryName === ".claude.json"),
  isLocal: (entryName) =>
    claudeLocalEntries.has(entryName) || claudeOrganizationFiles.some((name) => entryName.startsWith(name)),
  sharedDirectories: ["projects"],
  outsideLinks:
    input.firstAccountStateFile === undefined || input.stateFile === "own"
      ? []
      : [{ entryName: ".claude.json", target: input.firstAccountStateFile }],
  replaceableEntries: [],
});
