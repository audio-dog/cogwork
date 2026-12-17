// PROTOTYPE, not for a pull request. Case 12 of #1741 on Claude Code: the
// rewind of the conversation (GC-52), with `resume` and `resumeSessionAt` of
// the Claude Agent SDK.
//
// - `rewind`: three turns in one `@tanstack/ai-harness` session and one
//   process, then a rewind to the end of turn 1 through the rewind seam of
//   the probe adapter, then a later plain `resume` in a new process.
// - `rewind-points`: the other rewind points, with NO session (one process
//   for each turn): a point in the middle of a turn that had a tool call,
//   the first message, an unknown uuid, `forkSession`, `resumeDropsTurn`, and
//   a process that starts at the rewind point and ends with no turn.
import {
  FACT_A,
  FACT_B,
  ASK_B,
  ASK_A,
  ASK_BOTH,
  repositoryFiles,
  knowsB,
  knowsA,
} from "./claude-case-rewind-fixtures.mjs";
import { rewindPointCases } from "./claude-case-rewind-points.mjs";
import {
  check,
  git,
  id8,
  log,
  makeRepository,
  printSessionFile,
  chainTo,
  sessionFilesOf,
  short,
} from "./claude-probe-setup.mjs";
import { openThread } from "./claude-probe-thread.mjs";

export const rewindCases = {
  // Case 12, through one `@tanstack/ai-harness` session.
  async rewind() {
    const repository = makeRepository("project", repositoryFiles);
    const thread = await openThread({ cwd: repository });

    const one = await thread.send(FACT_A);
    const two = await thread.send(FACT_B);
    const three = await thread.send("Reply with exactly one word: OK.");
    check(
      "three turns ran in one process",
      thread.spawns.length === 1 && [one, two, three].every((turn) => turn.text),
      {
        spawns: thread.spawns.length,
      },
    );
    const sessionId = one.cursor.sessionId;
    const [file] = sessionFilesOf(sessionId);
    log(`THE SESSION: id=${sessionId}, the session file is ${file}`);
    const before = printSessionFile(file);

    // Where the rewind point comes from: the stream of each turn.
    for (const [index, turn] of [one, two, three].entries()) {
      log(
        `TURN ${index + 1} cursor: prompt uuid (the adapter made it)=${id8(turn.cursor.promptUuid)}, last assistant frame uuid=${id8(turn.cursor.lastAssistantUuid)}, entries of the stream: ${turn.record.entries.map((entry) => `${entry.kind} ${id8(entry.uuid)}`).join("; ")}`,
      );
    }
    const entryOf = (uuid) => before.entries.find((entry) => entry.uuid === uuid);
    check(
      "the session file has the prompt uuid that the adapter gave each user message",
      [one, two, three].every((turn) => entryOf(turn.cursor.promptUuid)?.type === "user"),
    );
    check(
      "the uuid of the last assistant frame of each turn is an entry of the session file",
      [one, two, three].every((turn) => entryOf(turn.cursor.lastAssistantUuid)?.type === "assistant"),
    );
    const parentOfTwo = chainTo(before.entries, two.cursor.promptUuid).findLast(
      (entry) =>
        (entry.type === "user" || entry.type === "assistant") && entry.uuid !== two.cursor.promptUuid,
    );
    check(
      "the last assistant frame of turn 1 is the last message entry before the prompt of turn 2",
      parentOfTwo?.uuid === one.cursor.lastAssistantUuid,
      { parent: id8(parentOfTwo?.uuid), cursor: id8(one.cursor.lastAssistantUuid) },
    );

    // The rewind to the end of turn 1.
    // (a) The session of the package: `session.revert` hides the later messages.
    const transcriptBefore = await thread.transcript();
    log("SESSION transcript before the rewind:", JSON.stringify(transcriptBefore));
    const keep = transcriptBefore.findLastIndex(
      (message, index) => message.role === "assistant" && index <= 1,
    );
    const receipt = await thread.session.revert({ messageId: transcriptBefore[keep].id });
    log(`SESSION revert({ messageId: ${transcriptBefore[keep].id} }) ->`, short(receipt));
    check(
      "session.revert of the package is accepted with this external adapter",
      receipt.status === "accepted",
      receipt,
    );
    // (b) The rewind seam of the adapter: it ends the live process.
    const pidBefore = thread.spawns[0].pid;
    const rewound = await thread.adapter.rewind(thread.threadId, {
      resumeSessionAt: one.cursor.lastAssistantUuid,
    });
    log("ADAPTER rewind ->", short(rewound));
    check(
      "the rewind ended the live process",
      thread.connection() === undefined && thread.processEnds.length === 1,
      rewound,
    );

    const four = await thread.send(ASK_B);
    const launch = thread.spawns[1]?.launch;
    check(
      "the next turn ran in a new process",
      thread.spawns.length === 2 && thread.spawns[1].pid !== pidBefore,
    );
    check(
      "the new process started with resume and resumeSessionAt",
      launch?.resume === sessionId && launch?.resumeSessionAt === one.cursor.lastAssistantUuid,
      launch,
    );
    check(
      "after the rewind the agent does not know fact B",
      !knowsB(four.text) && /UNKNOWN/i.test(four.text ?? ""),
      four.text,
    );
    check("the session id did not change (no forkSession)", four.cursor?.sessionId === sessionId, {
      before: sessionId,
      after: four.cursor?.sessionId,
    });
    const five = await thread.send(ASK_A);
    check("after the rewind the agent still knows fact A", knowsA(five.text), five.text);
    check("the turn after the rewind ran in the same new process", thread.spawns.length === 2);
    log("SESSION transcript after the rewind:", JSON.stringify(await thread.transcript()));

    // What the session file holds now.
    const files = sessionFilesOf(sessionId);
    check("there is one session file, the same one", files.length === 1 && files[0] === file, files);
    const after = printSessionFile(file);
    const has = (uuid) => after.entries.some((entry) => entry.uuid === uuid);
    check(
      "the removed turns stay in the session file",
      has(two.cursor.promptUuid) && has(two.cursor.lastAssistantUuid) && has(three.cursor.promptUuid),
    );
    check(
      "the removed turns are not in the chain of the last message (a dead branch)",
      !after.live.has(two.cursor.promptUuid) &&
        !after.live.has(three.cursor.promptUuid) &&
        after.live.has(four.cursor.promptUuid),
    );
    check(
      "the prompt after the rewind has the rewind point as its parent chain",
      chainTo(after.entries, four.cursor.promptUuid).some(
        (entry) => entry.uuid === one.cursor.lastAssistantUuid,
      ),
    );
    check("the session file only grew", after.entries.length > before.entries.length, {
      before: before.entries.length,
      after: after.entries.length,
    });

    // A LATER plain resume: a new process with `resume` and no `resumeSessionAt`.
    const released = await thread.adapter.release(thread.threadId);
    log("ADAPTER release (the end of the process, as at an idle stop) ->", short(released));
    const six = await thread.send(ASK_BOTH);
    const plain = thread.spawns[2]?.launch;
    check(
      "the later process started with a plain resume",
      thread.spawns.length === 3 && plain?.resume === sessionId && plain?.resumeSessionAt === undefined,
      plain,
    );
    check("a later plain resume sees the rewound conversation: no fact B", !knowsB(six.text), six.text);
    check("a later plain resume still has fact A", knowsA(six.text), six.text);
    check("the session id is the same after the plain resume", six.cursor?.sessionId === sessionId);

    // The files: the SDK file checkpointing is not in use.
    check(
      "no process had the file checkpointing of the SDK (enableFileCheckpointing is not set)",
      thread.spawns.every(
        (spawn) =>
          spawn.fileCheckpointing === undefined && !spawn.args.some((arg) => /checkpoint/i.test(arg)),
      ),
    );
    check("the rewind changed no file of the repository", git(repository, "status", "--porcelain") === "");

    // A rewind to the FIRST message: nothing is kept. No chain entry is
    // before the first prompt, so `resumeSessionAt` has no value for it. The
    // adapter starts a new session: a process with no `resume`.
    const first = before.entries.find((entry) => entry.uuid === one.cursor.promptUuid);
    check(
      "the first prompt has no parent entry in the session file",
      first?.parentUuid === null,
      first?.parentUuid,
    );
    await thread.adapter.rewind(thread.threadId, { newSession: true });
    const seven = await thread.send(ASK_BOTH);
    const fresh = thread.spawns[3]?.launch;
    check(
      "a rewind to the first message starts a process with no resume",
      thread.spawns.length === 4 && fresh?.resume === undefined,
      fresh,
    );
    check(
      "it is a new session id",
      seven.cursor?.sessionId !== undefined && seven.cursor.sessionId !== sessionId,
      seven.cursor?.sessionId,
    );
    check("the agent knows no fact", !knowsA(seven.text) && !knowsB(seven.text), seven.text);
    check(
      "the first session file stays",
      sessionFilesOf(sessionId).length === 1 && sessionFilesOf(seven.cursor.sessionId).length === 1,
    );

    log(
      "REPORT",
      JSON.stringify(
        {
          sessionId,
          sessionFile: file,
          pids: thread.spawns.map((spawn) => spawn.pid),
          rewindPoint: one.cursor.lastAssistantUuid,
          processEndAtRewind: rewound.processEnded,
          answers: {
            afterRewind: four.text,
            factA: five.text,
            laterPlainResume: six.text,
            afterRewindToFirstMessage: seven.text,
          },
          newSessionId: seven.cursor?.sessionId,
        },
        null,
        1,
      ),
    );
    await thread.close();
  },

  // Case 12, the other rewind points. Ran, with no session. Each variant
  // starts from a copy of the same session file, so no variant sees the
  // branch of a different one.
  ...rewindPointCases,
};
