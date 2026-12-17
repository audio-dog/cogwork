// PROTOTYPE, not for a pull request. Case 17 of #1741 on Claude Code:
// `thread-move` in the middle of a turn (GC-21, GC-A5, PO-23).
//
// - `resume-folder`: with NO session. Does `resume` find the session when
//   the working folder of the new process is a different folder?
// - `thread-move`: through one `@tanstack/ai-harness` session. The agent
//   calls the Tool `thread_move` in the middle of a turn. The handler makes
//   a worktree folder, and the move seam of the probe adapter ends the
//   Harness process and starts one in the new folder that resumes the
//   session.
//     END       how the process ends: `term` (default, SIGTERM) or
//               `interrupt` (`interrupt()` of the SDK, then the end of the input).
//     CONTINUE  what the new process gets: `message` (default, a message of
//               Cogwork), `env` (no message, and the environment variable
//               CLAUDE_CODE_RESUME_INTERRUPTED_TURN=1) or `none` (nothing).
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  apiRequestsOf,
  check,
  claudeProjects,
  describeRequestMessage,
  git,
  id8,
  log,
  makeRepository,
  printSessionFile,
  projectFolderOf,
  readSessionFile,
  runFolder,
  sessionFilesOf,
  short,
  sleep,
  toolDefinition,
} from "./claude-probe-setup.mjs";
import { openThread } from "./claude-probe-thread.mjs";
import { rawTurn } from "./claude-raw.mjs";

const repositoryFiles = { "app.txt": "alpha\nbeta\n", "README.md": "# Probe\n" };
const FACT_A = "The project code name is HERON. Reply with exactly one word: NOTED.";
const ASK_A = "What is the project code name? If you do not know, say UNKNOWN. Do not use a tool.";

/** Make the worktree folder of the move: `git worktree add -b <branch> <folder> HEAD`. */
function addWorktree(project, name, branch) {
  const folder = join(runFolder, name);
  git(project, "worktree", "add", "--quiet", "-b", branch, folder, "HEAD");
  return realpathSync(folder);
}

export const threadMoveCases = {
  // Ran, with no session: `resume` when the working folder is a different folder.
  async "resume-folder"() {
    const project = makeRepository("project", repositoryFiles);
    const first = await rawTurn({ label: "turn 1 in the project folder", cwd: project, prompt: FACT_A });
    const sessionId = first.sessionId;
    const [file] = sessionFilesOf(sessionId);
    log(`THE SESSION FILE: ${file}`);
    check(
      "Claude Code names the folder of the session file from the working folder",
      file === join(claudeProjects, projectFolderOf(project), `${sessionId}.jsonl`),
      file,
    );
    const works = (turn) => turn.result?.subtype === "success" && /HERON/.test(turn.text);

    // (a) A worktree folder of the same Repository.
    const worktree = addWorktree(project, "worktree", "moved-a");
    const inWorktree = await rawTurn({
      label: "(a) resume in a worktree folder of the same Repository",
      cwd: worktree,
      resume: sessionId,
      prompt: ASK_A,
    });
    // (b) A folder that is not in the Repository.
    mkdirSync(join(runFolder, "other"));
    const other = realpathSync(join(runFolder, "other"));
    const inOther = await rawTurn({
      label: "(b) resume in a folder that is not in a Repository",
      cwd: other,
      resume: sessionId,
      prompt: ASK_A,
    });
    // (c) A second Repository.
    const second = makeRepository("second", repositoryFiles);
    const inSecond = await rawTurn({
      label: "(c) resume in a different Repository",
      cwd: second,
      resume: sessionId,
      prompt: ASK_A,
    });

    const files = sessionFilesOf(sessionId);
    const entries = readSessionFile(files[0]);
    const cwdOf = (turn) => entries.find((entry) => entry.uuid === turn.promptUuid)?.cwd;
    log(`THE SESSION FILES with this id after the three resumes: ${JSON.stringify(files)}`);
    log(
      `  the cwd of each prompt entry in that file: ${[first, inWorktree, inOther, inSecond].map((turn) => cwdOf(turn)?.split("/").at(-1)).join(", ")}`,
    );
    log(
      `  the cwd of system/init in each process: ${[first, inWorktree, inOther, inSecond].map((turn) => turn.cwd?.split("/").at(-1)).join(", ")}`,
    );
    check(
      "(a) resume works in a worktree folder of the same Repository",
      works(inWorktree),
      inWorktree.result,
    );
    check("(b) resume works in a folder that is not in a Repository", works(inOther), inOther.result);
    check("(c) resume works in a different Repository", works(inSecond), inSecond.result);
    check(
      "the session id is the same in each folder",
      [inWorktree, inOther, inSecond].every((turn) => turn.sessionId === sessionId),
    );
    check(
      "there is one session file, in the folder that Claude Code made for the FIRST working folder",
      files.length === 1 && files[0] === file,
      files,
    );
    check(
      "each new entry has the working folder of its process in `cwd`",
      cwdOf(inWorktree) === worktree && cwdOf(inOther) === other && cwdOf(inSecond) === second,
    );
    log(
      "REPORT",
      JSON.stringify({ sessionId, file, folders: { project, worktree, other, second } }, null, 1),
    );
  },

  // Case 17, through one `@tanstack/ai-harness` session.
  async "thread-move"() {
    const end = process.env.END ?? "term";
    const continueWith = process.env.CONTINUE ?? "message";
    const project = makeRepository("project", repositoryFiles);
    // Changes of the person that are not committed: one in a tracked file, and one file that is not tracked.
    writeFileSync(join(project, "app.txt"), "alpha\nbeta\nnot committed\n");
    writeFileSync(join(project, "untracked.txt"), "not tracked\n");

    let thread;
    const moves = [];
    const calls = [];
    const continueText = (worktree) =>
      `[Cogwork] thread_move is complete. The thread moved to the new worktree folder ${worktree}. That folder is your working folder now. Do not call thread_move again. Continue the task from the step after thread_move.`;
    const threadMove = toolDefinition({
      name: "thread_move",
      description:
        "Move this thread into a new worktree folder of the Repository, on a new branch. After the call, your working folder is the new worktree folder.",
      inputSchema: {
        type: "object",
        properties: {
          branch: { type: "string", description: "The name of the new branch. Default: cogwork/moved." },
        },
        additionalProperties: false,
      },
    }).server(async ({ branch = "cogwork/moved" } = {}) => {
      calls.push({ branch, at: Date.now() });
      log(`TOOL thread_move ${JSON.stringify({ branch })}: the handler starts (call ${calls.length})`);
      if (moves.length > 0) {
        log("TOOL thread_move: the thread moved already; the handler returns a normal result");
        return { ok: true, alreadyMoved: true, cwd: moves[0].worktree };
      }
      const worktree = addWorktree(project, "worktree", branch);
      log(`TOOL thread_move: git worktree add -b ${branch} ${worktree} HEAD -> done`);
      const move = { branch, worktree };
      moves.push(move);
      // The move seam: end the process (the tool call gets no result), then
      // a new process in the worktree folder resumes the session.
      move.result = await thread.adapter.move(thread.threadId, {
        cwd: worktree,
        end,
        text: continueWith === "message" ? continueText(worktree) : undefined,
        ...(continueWith === "env" ? { env: { CLAUDE_CODE_RESUME_INTERRUPTED_TURN: "1" } } : {}),
      });
      log("TOOL thread_move: the move seam returned", short(move.result, 400));
      // No process reads this result: the process that called is gone.
      return { ok: true, cwd: worktree };
    });

    // The CLI hides an MCP tool behind its ToolSearch tool by default. With
    // `TOOL_SEARCH=on` the probe keeps that default.
    thread = await openThread({
      cwd: project,
      tools: [threadMove],
      env: process.env.TOOL_SEARCH === "on" ? {} : { ENABLE_TOOL_SEARCH: "false" },
    });
    // A turn that gets nothing from the new process does not end: the driver stops it.
    const limit = sleep(Number(process.env.TURN_LIMIT_MS ?? 90_000)).then(() => "limit");
    const sent = thread.send(
      "Call thread_move, then create the file MOVED.txt with the text ok in your working folder, then say DONE.",
    );
    const raced = await Promise.race([sent, limit]);
    const hung = raced === "limit";
    if (hung) {
      log(
        "THE TURN DID NOT END in the limit: the new process started no turn by itself. The driver ends the process.",
      );
      await thread.adapter.release(thread.threadId, "term");
    }
    const one = await sent;
    const move = moves[0];
    const worktree = move?.worktree;
    const sessionId = thread.records[0]?.sessionId;

    check(
      "the agent called thread_move in the middle of the turn",
      calls.length >= 1 && one.toolCalls.some((call) => call.name === "thread_move"),
      one.toolCalls.map((call) => call.name),
    );
    check(
      "the handler made the worktree folder",
      worktree !== undefined && existsSync(join(worktree, ".git")),
      worktree,
    );
    check(
      `the move ended the Harness process (${end})`,
      thread.processEnds.length >= 1 && thread.processEnds[0].released === true,
      thread.processEnds[0],
    );
    const second = thread.spawns[1];
    check(
      "the next process started in the worktree folder with resume of the same session",
      second?.launch.cwd === worktree && second?.launch.resume === sessionId && sessionId !== undefined,
      second?.launch,
    );
    const beforeMove = one.toolCalls.slice(
      0,
      one.toolCalls.findIndex((call) => call.name === "thread_move"),
    );
    check(
      "no tool call before thread_move made MOVED.txt",
      beforeMove.every((call) => !JSON.stringify(call.input ?? {}).includes("MOVED.txt")),
      beforeMove.map((call) => call.name),
    );
    if (continueWith === "none") {
      check(
        "with no message and no environment variable, the new process starts no turn: the turn of the session does not end",
        hung,
        one.text ?? one.error,
      );
    } else {
      check(
        "the agent continued: the turn of the session ended with DONE",
        !hung && /DONE/.test(one.text ?? "") && !one.error,
        one.text ?? one.error ?? one.rejected,
      );
      check(
        "the session ran ONE turn across the two processes",
        thread.records.length === 1 && thread.records[0].pids.length === 2,
        thread.records[0]?.pids,
      );
      check(
        "MOVED.txt is in the new worktree folder",
        worktree !== undefined && existsSync(join(worktree, "MOVED.txt")),
      );
    }
    check("MOVED.txt is NOT in the project folder", !existsSync(join(project, "MOVED.txt")));
    if (worktree && existsSync(join(worktree, "MOVED.txt"))) {
      log(
        `MOVED.txt in the worktree folder has the text: ${JSON.stringify(readFileSync(join(worktree, "MOVED.txt"), "utf8"))}`,
      );
    }
    log("TOOL CALLS of the turn in the stream of the session:");
    for (const call of one.toolCalls)
      log(`  ${call.name} ${short(call.input, 200)} -> ${short(call.result, 200)}`);
    check("thread_move ran one time", calls.length === 1, calls.length);
    check(
      "the session id did not change",
      one.sessionIds.length >= (continueWith === "none" ? 1 : 2) &&
        one.sessionIds.every((id) => id === sessionId),
      one.sessionIds,
    );
    log(
      `FRAMES of the old process after the move started (the adapter dropped them): ${thread.releasedFrames}`,
    );

    // What the native conversation holds for the tool call.
    const files = sessionFilesOf(sessionId);
    check(
      "there is one session file, in the folder of the project",
      files.length === 1 && files[0].includes(projectFolderOf(project)),
      files,
    );
    const { entries } = printSessionFile(files[0]);
    const toolUse = entries.find(
      (entry) =>
        entry.type === "assistant" &&
        entry.raw.message.content.some((part) => part.type === "tool_use" && /thread_move/.test(part.name)),
    );
    const toolUseId = toolUse?.raw.message.content.find((part) => part.type === "tool_use")?.id;
    const results = entries.filter(
      (entry) =>
        entry.type === "user" &&
        Array.isArray(entry.raw.message.content) &&
        entry.raw.message.content.some(
          (part) => part.type === "tool_result" && part.tool_use_id === toolUseId,
        ),
    );
    log(
      `THE TOOL CALL thread_move in the session file: the tool_use entry ${id8(toolUse?.uuid)} (line ${toolUse?.line}); tool_result entries for it: ${results.length}${results.map((entry) => ` [line ${entry.line}: ${entry.text}]`).join("")}`,
    );
    const after = entries.filter((entry) => entry.uuid && entry.line > (toolUse?.line ?? 0)).slice(0, 4);
    log(
      `  the chain entries after it: ${after.map((entry) => `line ${entry.line} ${entry.type} parent=${id8(entry.parentUuid)} cwd=…/${String(entry.cwd).split("/").at(-1)} ${short(entry.text, 90)}`).join(" ; ")}`,
    );
    // What the model got for the tool call in the new process.
    const requests = apiRequestsOf(files[0]);
    const firstAfterMove = requests.find(
      (request) => Date.parse(request.timestamp) > (calls[0]?.at ?? Infinity),
    );
    if (firstAfterMove) {
      log(
        `THE FIRST API REQUEST of the new process (${firstAfterMove.timestamp}): the messages that the model got:`,
      );
      for (const message of firstAfterMove.messages) log(`  ${describeRequestMessage(message)}`);
    } else {
      log("THE NEW PROCESS made no API request.");
    }

    // Turn 2: what the agent knows.
    const two = await thread.send(
      "Answer in two lines, and do not use a tool. Line 1: the absolute path of your current working folder. Line 2: the exact text of the result that you got for your thread_move tool call, or NONE if you got no result.",
    );
    check(
      "the agent names the worktree folder as its working folder",
      worktree !== undefined && (two.text ?? "").includes(worktree),
      two.text,
    );

    // The changes that are not committed.
    log(
      `git status --porcelain in the worktree folder:\n${worktree ? git(worktree, "status", "--porcelain") : ""}`,
    );
    log(`git status --porcelain in the project folder:\n${git(project, "status", "--porcelain")}`);
    check(
      "the changes that are not committed are not in the worktree folder",
      worktree !== undefined &&
        readFileSync(join(worktree, "app.txt"), "utf8") === "alpha\nbeta\n" &&
        !existsSync(join(worktree, "untracked.txt")),
    );
    check(
      "the changes that are not committed stay in the project folder",
      readFileSync(join(project, "app.txt"), "utf8").includes("not committed") &&
        existsSync(join(project, "untracked.txt")),
    );
    check(
      "the worktree folder is on the new branch",
      worktree !== undefined && git(worktree, "branch", "--show-current") === move.branch,
      move?.branch,
    );

    log(
      "REPORT",
      JSON.stringify(
        {
          end,
          continueWith,
          sessionId,
          sessionFile: files[0],
          project,
          worktree,
          processEnd: move?.result?.processEnded,
          pids: thread.spawns.map((spawn) => spawn.pid),
          toolCalls: one.toolCalls.map((call) => call.name),
          turn1: one.text ?? one.error ?? one.rejected,
          turn2: two.text,
        },
        null,
        1,
      ),
    );
    await thread.close();
  },
};
