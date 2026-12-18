import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";

import { parseJson } from "./claude-turn";

const readTranscriptLines = Effect.fnUntraced(function* (firstFolder: string, sessionId: string) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const projects = path.join(firstFolder, "projects");
  const slugs = yield* fileSystem.readDirectory(projects).pipe(Effect.orElseSucceed(() => []));
  const candidates = slugs.map((slug) => path.join(projects, slug, `${sessionId}.jsonl`));
  const existing = yield* Effect.filter(candidates, (candidate) =>
    fileSystem.exists(candidate).pipe(Effect.orElseSucceed(() => false)),
  );
  const filePath = existing[0];
  if (filePath === undefined) return undefined;
  return (yield* fileSystem.readFileString(filePath)).split("\n").filter((line) => line.length > 0);
});

const labelByFirstUse = (prefix: string) => {
  const labels = new Map<unknown, string>();
  return (value: unknown) => {
    if (value === undefined) return "none";
    const known = labels.get(value) ?? `${prefix}-${labels.size + 1}`;
    labels.set(value, known);
    return known;
  };
};

export const readTranscriptOwners = Effect.fnUntraced(function* (firstFolder: string, sessionId: string) {
  const lines = (yield* readTranscriptLines(firstFolder, sessionId)) ?? [];
  const account = labelByFirstUse("account");
  const organization = labelByFirstUse("organization");
  return lines
    .map(parseJson)
    .filter(Predicate.isObject)
    .filter((entry) => entry.type === "session-owner" || entry.type === "api-request-route")
    .map((entry) =>
      entry.type === "api-request-route"
        ? `route:${String(entry.credential)}`
        : `owner:${String(entry.via)}:${account(entry.accountUuid)}:${organization(entry.organizationUuid)}`,
    );
});

/**
 * For each request that the CLI recorded in the transcript: does it hold a user message with the
 * word? The transcript keeps each message of a request one time, as an `api-request-blob`, and each
 * `api-request` lists the hashes of its messages in `tail`.
 */
export const readRequestsThatHoldTheWord = Effect.fnUntraced(function* (
  firstFolder: string,
  sessionId: string,
  word: string,
) {
  const lines = (yield* readTranscriptLines(firstFolder, sessionId)) ?? [];
  const entries = lines.map(parseJson).filter(Predicate.isObject);
  const hashesWithTheWord = new Set(
    entries
      .filter((entry) => entry.type === "api-request-blob")
      .filter((entry) => Predicate.isObject(entry.message) && entry.message.role === "user")
      .filter((entry) => JSON.stringify(entry.message).includes(word))
      .map((entry) => entry.hash),
  );
  return entries
    .filter((entry) => entry.type === "api-request")
    .map((entry) => (Array.isArray(entry.tail) ? entry.tail : []))
    .map((tail) => tail.some((hash) => hashesWithTheWord.has(hash)));
});

export const readTranscript = Effect.fnUntraced(function* (firstFolder: string, sessionId: string) {
  const lines = yield* readTranscriptLines(firstFolder, sessionId);
  if (lines === undefined) return { found: false as const };
  const entries = lines.map(parseJson);
  const types = entries.filter(Predicate.isObject).map((entry) => String(entry.type));
  return {
    found: true as const,
    lines: lines.length,
    linesThatAreNotJson: entries.filter((entry) => entry === undefined).length,
    userEntries: types.filter((type) => type === "user").length,
    assistantEntries: types.filter((type) => type === "assistant").length,
  };
});
