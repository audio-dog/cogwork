import { ThreadStream } from "@cogwork/engine";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";

import {
  answeredTurn,
  isFirstTextOf,
  isSettled,
  onNewDaemon,
  rolesAndPartsOf,
  send,
  temporaryFolder,
  thread,
  timelineUntil,
  turn,
} from "./thread-stream-fixtures";

// PROTOTYPE of wayfinder ticket #1728. This file runs the real `claude` CLI, so it makes model calls
// on the account of the person. It runs only with COGWORK_LIVE_CLAUDE_PROBE=1, and it writes what it
// saw into the file that COGWORK_THREAD_PROBE_RESULT names.

const realClaude = "claude";

const turnRows = () => Effect.flatMap(ThreadStream.ThreadStream, (stream) => stream.turnsOf(thread));

const textAndApprovedCommand = Effect.fn("test.textAndApprovedCommand")(function* () {
  const text = yield* turn("in-1", "Reply with exactly the two words: thread stream");
  const command = yield* answeredTurn(
    "in-2",
    "Use the Write tool to make the file probe.txt with the content cogwork-probe. Then reply with the word done.",
    1,
    { approved: true },
  );
  yield* send("in-3", "Count from 1 to 60. Write each number on its own line, and no other text.");
  yield* timelineUntil(isFirstTextOf("in-3"));
  return { text, command };
});

const encodeResult = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

describe("the thread stream on the real Claude Code CLI", { timeout: 600_000 }, () => {
  it.live("folds a text turn, a command that a person approved, and a turn that a host stop cut", () =>
    Effect.gen(function* () {
      const enabled = yield* Config.String("COGWORK_LIVE_CLAUDE_PROBE").pipe(Config.withDefault("0"));
      if (enabled !== "1") return;
      const resultPath = yield* Config.String("COGWORK_THREAD_PROBE_RESULT");
      const fs = yield* FileSystem.FileSystem;
      const folder = yield* temporaryFolder;
      const { text, command } = yield* onNewDaemon(folder, realClaude, textAndApprovedCommand());
      const { end, rows } = yield* onNewDaemon(
        folder,
        realClaude,
        Effect.all({ end: timelineUntil(isSettled("in-3")), rows: turnRows() }, { concurrency: 1 }),
      );
      const result = {
        afterTextTurn: rolesAndPartsOf(text.timeline.messages),
        requestWhileItWaited: {
          requests: command.asked.timeline.requests,
          state: command.asked.state,
          messages: rolesAndPartsOf(command.asked.timeline.messages),
        },
        afterApprovedCommand: rolesAndPartsOf(command.answered.timeline.messages),
        afterHostStop: rolesAndPartsOf(end.timeline.messages),
        facts: end.timeline.facts.map(({ source, name }) => `${source}:${name}`),
        turnRows: rows,
      };
      yield* fs.writeFileString(resultPath, yield* encodeResult(result));

      assert.lengthOf(rows, 3);
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );
});
