// PROTOTYPE, not for a pull request. Case 12 of #1741 on Claude Code: the other rewind points.
// See the header of `claude-case-rewind.mjs`.
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { FACT_A, ASK_BOTH, repositoryFiles, knowsB, knowsA } from "./claude-case-rewind-fixtures.mjs";
import {
  check,
  id8,
  log,
  makeRepository,
  printSessionFile,
  readSessionFile,
  chainTo,
  sessionFilesOf,
  cloneSessionFile,
  short,
} from "./claude-probe-setup.mjs";
import { rawTurn } from "./claude-raw.mjs";

export const rewindPointCases = {
  async "rewind-points"() {
    const cwd = makeRepository("project", repositoryFiles);
    const turn = (label, options) => rawTurn({ label, cwd, ...options });
    const messageLines = (file) => readSessionFile(file).filter((entry) => entry.uuid).length;

    const one = await turn("turn 1 (fact A)", { prompt: FACT_A });
    const base = one.sessionId;
    const two = await turn("turn 2 (fact B from a tool call)", {
      resume: base,
      prompt:
        "Use the Bash tool to run exactly this command: printf 'ZORBLAT-41\\n' > secret.txt && cat secret.txt   The output is the deploy password. Then reply with exactly one word: NOTED.",
    });
    const three = await turn("turn 3", { resume: base, prompt: "Reply with exactly one word: OK." });
    const [baseFile] = sessionFilesOf(base);
    const start = printSessionFile(baseFile, { onlyMessages: false });
    const toolUse = two.entries.find((entry) => entry.kind.startsWith("assistant tool_use"));
    const toolResult = two.entries.find((entry) => entry.kind === "user tool_result");
    check(
      "turn 2 had a tool call and a tool result with a uuid in the stream",
      toolUse && toolResult,
      two.entries,
    );
    check(
      "each process of a plain resume kept the session id",
      two.sessionId === base && three.sessionId === base,
    );
    const first = start.entries.find((entry) => entry.uuid === one.promptUuid);
    const beforeFirst = start.entries.filter((entry) => entry.uuid && entry.line < (first?.line ?? 0)).length;
    log(
      `THE FIRST MESSAGE: uuid=${id8(first?.uuid)} parentUuid=${first?.parentUuid}; entries with a uuid before it: ${beforeFirst}`,
    );
    check(
      "the first prompt has no parent, and no chain entry is before it",
      first?.parentUuid === null && beforeFirst === 0,
    );
    const afterAssistant = chainTo(start.entries, two.promptUuid).filter(
      (entry) =>
        entry.line > start.entries.find((item) => item.uuid === one.lastAssistantUuid).line &&
        entry.uuid !== two.promptUuid,
    );
    log(
      `THE END OF TURN 1 in the chain: the last assistant entry ${id8(one.lastAssistantUuid)}, then ${afterAssistant.map((entry) => `${entry.type}${entry.raw.subtype ? `/${entry.raw.subtype}` : ""}${entry.raw.attachment?.type ? `/${entry.raw.attachment.type}` : ""} ${id8(entry.uuid)}`).join(", ") || "nothing"}, then the prompt of turn 2`,
    );
    /** A copy of the session of the three turns. */
    const copy = (name) => {
      const clone = cloneSessionFile(baseFile, base);
      log(`VARIANT ${name}: the copy ${clone.sessionId}`);
      return clone;
    };

    // 1. A process that starts at the rewind point and ends with no turn.
    {
      const session = copy("1 a process at the rewind point that gets no prompt");
      const before = messageLines(session.file);
      const silent = await turn("1a resume + resumeSessionAt, no prompt", {
        resume: session.sessionId,
        resumeSessionAt: one.lastAssistantUuid,
      });
      check(
        "1: that process writes no chain entry to the session file",
        messageLines(session.file) === before,
        {
          before,
          after: messageLines(session.file),
          exit: silent.exit,
        },
      );
      const plain = await turn("1b a plain resume after it", { resume: session.sessionId, prompt: ASK_BOTH });
      check(
        "1: then a plain resume has the removed turns again (fact B): the CLI does not store the rewind point",
        knowsB(plain.text),
        plain.text,
      );
    }

    // 2. A point in the middle of a turn: the assistant entry with the tool call.
    {
      const session = copy("2 resumeSessionAt = the assistant entry with the tool_use");
      const cut = await turn("2a resumeSessionAt = the tool_use entry", {
        resume: session.sessionId,
        resumeSessionAt: toolUse.uuid,
        prompt: ASK_BOTH,
      });
      check(
        "2: the rewind to the tool_use entry runs with no error",
        cut.result?.subtype === "success" && !cut.error,
        cut.result ?? cut.error,
      );
      check(
        "2: the agent does not know fact B (the tool result is removed), and it knows fact A",
        !knowsB(cut.text) && knowsA(cut.text),
        cut.text,
      );
      const entries = readSessionFile(session.file);
      log(
        `  the chain of that prompt in the file: ${chainTo(entries, cut.promptUuid)
          .filter((entry) => entry.type === "user" || entry.type === "assistant")
          .map((entry) => `${entry.type} ${id8(entry.uuid)} ${short(entry.text, 60)}`)
          .join(" -> ")}`,
      );
      const later = await turn("2b a later plain resume", { resume: session.sessionId, prompt: ASK_BOTH });
      const laterChain = chainTo(readSessionFile(session.file), later.promptUuid);
      log(
        `  2b the later plain resume answers: ${short(later.text)}. The parent chain of its prompt in the file has the tool_use entry: ${laterChain.some((entry) => entry.uuid === toolUse.uuid)}, and the removed tool_result entry: ${laterChain.some((entry) => entry.uuid === toolResult.uuid)}`,
      );
      // A hazard, not a pass of the design: the CLI gives the tool call its
      // result again when it loads the file, so the removed fact comes back.
      check(
        "2: HAZARD: a later plain resume knows fact B again, and the removed tool_result is not in the parent chain of the file",
        knowsB(later.text) && !laterChain.some((entry) => entry.uuid === toolResult.uuid),
        later.text,
      );
    }

    // 3. A point in the middle of a turn: the user entry with the tool result.
    {
      const session = copy("3 resumeSessionAt = the user entry with the tool_result");
      const cut = await turn("3 resumeSessionAt = the tool_result entry", {
        resume: session.sessionId,
        resumeSessionAt: toolResult.uuid,
        prompt: ASK_BOTH,
      });
      check(
        "3: the rewind to the tool_result entry runs, and the agent knows fact A and fact B",
        cut.result?.subtype === "success" && knowsA(cut.text) && knowsB(cut.text),
        cut.text || cut.result || cut.error,
      );
    }

    // 4. The first message: the uuid of the first prompt.
    {
      const session = copy("4 resumeSessionAt = the first user message");
      const cut = await turn("4a resumeSessionAt = the first prompt", {
        resume: session.sessionId,
        resumeSessionAt: one.promptUuid,
        prompt: ASK_BOTH,
      });
      check(
        "4: the rewind to the uuid of the first prompt KEEPS that prompt (fact A), and removes the rest",
        cut.result?.subtype === "success" && knowsA(cut.text) && !knowsB(cut.text),
        cut.text || cut.result || cut.error,
      );
      check(
        "4: it is the same session id, not a new session",
        cut.sessionId === session.sessionId,
        cut.sessionId,
      );
      const entries = readSessionFile(session.file);
      check(
        "4: the new prompt has the first prompt as its parent (two user messages, no answer between them)",
        entries.find((entry) => entry.uuid === cut.promptUuid)?.parentUuid === one.promptUuid,
      );
    }

    // 5. A uuid that the session does not have.
    {
      const session = copy("5 resumeSessionAt = a uuid that the session does not have");
      const before = readSessionFile(session.file).length;
      const cut = await turn("5 resumeSessionAt = an unknown uuid", {
        resume: session.sessionId,
        resumeSessionAt: randomUUID(),
        prompt: ASK_BOTH,
      });
      check(
        "5: the process fails with `No message found with message.uuid of`, and it does not run the prompt",
        cut.text === "" &&
          cut.result?.subtype === "error_during_execution" &&
          /No message found with message\.uuid of/.test(cut.result?.errors?.[0] ?? ""),
        { result: cut.result, exit: cut.exit },
      );
      check("5: the session file does not change", readSessionFile(session.file).length === before);
    }

    // 6. A uuid of a removed turn, after a rewind: is there a redo?
    {
      const session = copy("6 after a rewind, resumeSessionAt = an entry of a removed turn");
      const cut = await turn("6a the rewind to the end of turn 1, with a turn", {
        resume: session.sessionId,
        resumeSessionAt: one.lastAssistantUuid,
        prompt: ASK_BOTH,
      });
      check(
        "6: the rewind to the end of turn 1 ran",
        !knowsB(cut.text) && knowsA(cut.text),
        cut.text || cut.result,
      );
      const redo = await turn("6b resumeSessionAt = the last assistant entry of the removed turn 2", {
        resume: session.sessionId,
        resumeSessionAt: two.lastAssistantUuid,
        prompt: ASK_BOTH,
      });
      check(
        "6: a uuid of a removed turn fails (`No message found`): resumeSessionAt gives no redo",
        redo.text === "" && /No message found with message\.uuid of/.test(redo.result?.errors?.[0] ?? ""),
        { text: redo.text, result: redo.result },
      );
    }

    // 7. `forkSession` with the rewind point.
    {
      const session = copy("7 resumeSessionAt with forkSession");
      const before = readSessionFile(session.file).length;
      const forked = await turn("7 resume + resumeSessionAt + forkSession", {
        resume: session.sessionId,
        resumeSessionAt: one.lastAssistantUuid,
        forkSession: true,
        prompt: ASK_BOTH,
      });
      check(
        "7: with forkSession the session id is new",
        forked.sessionId !== undefined && forked.sessionId !== session.sessionId,
        forked.sessionId,
      );
      check("7: the first session file does not change", readSessionFile(session.file).length === before);
      check(
        "7: the fork has fact A and not fact B",
        knowsA(forked.text) && !knowsB(forked.text),
        forked.text,
      );
      const [forkFile] = forked.sessionId ? sessionFilesOf(forked.sessionId) : [];
      if (forkFile) {
        const text = readFileSync(forkFile, "utf8");
        log(
          `  the file of the fork ${forkFile}: ${readSessionFile(forkFile).length} lines; it has the text ZORBLAT: ${text.includes("ZORBLAT")}`,
        );
        check("7: the session file of the fork does not hold the removed turns", !text.includes("ZORBLAT"));
      }
    }

    // 8. `resumeDropsTurn`: the guard of the CLI for a rewind that removes ONE turn.
    {
      const session = copy("8 resumeDropsTurn");
      const guarded = await turn(
        "8a resumeDropsTurn = the prompt of turn 2, but turn 2 and turn 3 are removed",
        {
          resume: session.sessionId,
          resumeSessionAt: one.lastAssistantUuid,
          resumeDropsTurn: two.promptUuid,
          prompt: ASK_BOTH,
        },
      );
      check(
        "8: resumeDropsTurn refuses a rewind that removes more than the turn that it names",
        guarded.text === "" &&
          /Resume rejected by --resume-drops-turn/.test(JSON.stringify(guarded.result ?? {})),
        guarded.result ?? guarded.error,
      );
      const oneTurn = await turn("8b resumeDropsTurn = the prompt of turn 3, and only turn 3 is removed", {
        resume: session.sessionId,
        resumeSessionAt: two.lastAssistantUuid,
        resumeDropsTurn: three.promptUuid,
        prompt: ASK_BOTH,
      });
      check(
        "8: resumeDropsTurn permits a rewind that removes only the turn that it names",
        oneTurn.result?.subtype === "success" && knowsA(oneTurn.text) && knowsB(oneTurn.text),
        oneTurn.text || oneTurn.result,
      );
    }

    // The files: no rewind changed one.
    check(
      "secret.txt of turn 2 is there after each rewind: a rewind of the conversation restores no file",
      existsSync(join(cwd, "secret.txt")),
    );
    log(
      "REPORT",
      JSON.stringify(
        { baseSession: base, baseFile, toolUse: toolUse?.uuid, toolResult: toolResult?.uuid },
        null,
        1,
      ),
    );
  },
};
