// PROTOTYPE, not for a pull request. Case 17 on Codex (GC-21, PO-23, GC-A5):
// `thread-move` in the middle of a turn, through ONE `@tanstack/ai-harness`
// session. The agent calls the tool `thread_move` (a Cogwork Tool on the tool
// bridge). The handler makes a new worktree folder, and the adapter moves the
// Codex thread into it.
//
//   node case-17-thread-move.mjs > out/case-17-thread-move.log
//   HOW=turn-cwd node case-17-thread-move.mjs > out/case-17-thread-move-turn-cwd.log
//   HOW=settings node case-17-thread-move.mjs > out/case-17-thread-move-settings-update.log
//   END=sigkill node case-17-thread-move.mjs > out/case-17-thread-move-sigkill.log
//   HOW=turn-cwd SANDBOX=workspace-write node case-17-thread-move.mjs > out/case-17-thread-move-turn-cwd-workspace-write.log
//
// `HOW`:
// - `new-process` (default, the decision): end the `codex app-server`
//   process, start a new process in the worktree folder, `thread/resume` with
//   `cwd`, then `turn/start` with a message.
// - `turn-cwd`: NO new process. `turn/interrupt`, then `turn/start` with
//   `cwd` and the message.
// - `settings`: NO new process and NO interrupt. `thread/settings/update`
//   with `cwd` in the turn, then the tool returns a normal result.
// `END` (for `new-process`): `stdin` (default: the end of stdin stops the
// process) or `sigkill`.
// `SANDBOX`: `danger-full-access` (default) or `workspace-write` (commands
// run in the sandbox of Codex, which lets them write in the working folder).

import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  expect,
  git,
  header,
  log,
  makeRepository,
  openSession,
  rolloutFilesOf,
  runFolder,
  short,
  summary,
  toolDefinition,
} from "./codex-probe-setup.mjs";
import { openRaw } from "./raw-client.mjs";

const HOW = process.env.HOW ?? "new-process";
const END = process.env.END ?? "stdin";
const SANDBOX = process.env.SANDBOX ?? "danger-full-access";
const THREAD = `thread-case-17-${HOW}`;
const root = runFolder(`case-17-${HOW}`);
const project = makeRepository(join(root, "project"), {
  "alpha.txt": "alpha\nbeta\n",
  "notes.txt": "note 1\n",
  "readme.txt": "A probe repository.\n",
});
const worktree = join(root, "worktree");
const branch = "cogwork/moved-thread";
// Changes that are not committed, before the move.
writeFileSync(join(project, "alpha.txt"), "alpha\nbeta\nnot committed\n");
writeFileSync(join(project, "untracked.txt"), "not tracked\n");

/** The message that makes the agent continue after the move. */
const CONTINUE =
  process.env.CONTINUE ??
  "The thread_move call completed: this thread moved, and your working folder is now the new worktree folder. Do not call thread_move again. Continue the task from where you stopped.";
/** How long the adapter waits for a turn that starts with no message. */
const WAIT_MS = Number(process.env.WAIT_MS ?? 6000);

// With `workspace-write`, Codex asks before a call of an MCP tool, and `approvalPolicy: "never"`
// refuses the call. This policy lets Codex ask for the MCP tool (the adapter accepts), and it
// never asks for a command: a command that the sandbox stops fails.
const APPROVAL =
  SANDBOX === "danger-full-access"
    ? "never"
    : {
        granular: {
          mcp_elicitations: true,
          request_permissions: false,
          rules: false,
          sandbox_approval: false,
          skill_approval: false,
        },
      };
header(
  `17 (thread-move in the middle of a turn, GC-21), HOW=${HOW}, END=${END}`,
  `; project ${project}`,
  `approvalPolicy ${JSON.stringify(APPROVAL)}, sandbox ${SANDBOX}`,
);
const moves = [];
const threadMove = toolDefinition({
  name: "thread_move",
  description:
    "Move this thread into a new worktree folder. After the call, your working folder is the new worktree folder. It takes no input.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
}).server(async () => {
  if (moves.length > 0) {
    log("TOOL thread_move: a second call. The thread is in the worktree folder: refused.");
    return { ok: false, error: "The thread is in a worktree folder already." };
  }
  const entry = { pidBefore: adapter.pidOf(THREAD) };
  moves.push(entry);
  log(`TOOL thread_move: the call came in the turn; the app-server process is ${entry.pidBefore}`);
  log(
    "TOOL git:",
    `git worktree add -b ${branch} ${worktree} HEAD ->`,
    short(git(project, "worktree", "add", "-b", branch, worktree, "HEAD") || "(ok)", 200),
  );
  log(
    "GIT the project after `git worktree add`:",
    JSON.stringify(git(project, "status", "--porcelain=v1").replace(/\n/g, " | ")),
  );
  log(
    "GIT the worktree folder after `git worktree add`:",
    JSON.stringify(git(worktree, "status", "--porcelain=v1").replace(/\n/g, " | ")),
    "alpha.txt:",
    JSON.stringify(readFileSync(join(worktree, "alpha.txt"), "utf8")),
    "untracked.txt exists:",
    existsSync(join(worktree, "untracked.txt")),
  );
  if (HOW === "settings") {
    const codexThreadId = adapter.codexThreadOf(THREAD);
    entry.settings = await adapter
      .rpc(THREAD, "thread/settings/update", { threadId: codexThreadId, cwd: worktree })
      .then(
        (result) => ({ result }),
        (error) => ({ error: error.message }),
      );
    log("TOOL thread/settings/update { cwd } in the turn ->", short(entry.settings, 300));
    return { ok: true, message: "The thread moved. Your working folder is now the new worktree folder." };
  }
  entry.report = await adapter
    .move(THREAD, { cwd: worktree, text: CONTINUE, how: HOW, end: END, waitBeforeMessageMs: WAIT_MS })
    .catch((error) => ({
      failed: String(error?.stack ?? error),
    }));
  log("MOVE the adapter moved the thread:", short(entry.report, 1200));
  // Codex gave up this call (the process ended, or the turn stopped). No one reads the result.
  return { ok: true };
});

const { session, send, close, adapter } = await openSession({
  threadId: THREAD,
  root,
  cwd: project,
  tools: [threadMove],
  config: {
    sandbox: SANDBOX,
    approvalPolicy: APPROVAL,
    // The folders of the probe are below `/tmp`, which the sandbox of Codex lets a command write
    // by default. With these two values, a command can write only in the working folder.
    threadConfig:
      SANDBOX === "workspace-write"
        ? {
            "sandbox_workspace_write.exclude_slash_tmp": true,
            "sandbox_workspace_write.exclude_tmpdir_env_var": true,
          }
        : {},
  },
});

try {
  const first = await send(
    "Call thread_move, then create the file MOVED.txt with the text ok in your working folder, then say DONE.",
  );
  const move = moves[0] ?? {};
  expect("the agent called thread_move one time", moves.length, 1);
  expect(
    "the agent continued: the turn of the session ended with DONE",
    /DONE/.test(first.text) && !first.rejected,
    true,
  );
  const inWorktree = existsSync(join(worktree, "MOVED.txt"));
  const inProject = existsSync(join(project, "MOVED.txt"));
  log(
    `FILE MOVED.txt: in the worktree folder ${inWorktree}${inWorktree ? ` (${JSON.stringify(readFileSync(join(worktree, "MOVED.txt"), "utf8"))})` : ""}; in the project folder ${inProject}`,
  );
  if (HOW === "settings") {
    log(
      "OBSERVED (no assertion for HOW=settings): the folder of MOVED.txt shows if the change applied in the turn that runs",
    );
  } else {
    expect(
      "MOVED.txt is in the new worktree folder, and not in the project folder",
      { inWorktree, inProject },
      { inWorktree: true, inProject: false },
    );
    expect(
      "the Codex thread is the same",
      move.report?.resumed?.sameThreadId ?? move.report?.oldTurnId !== undefined,
      true,
    );
    if (HOW === "new-process") {
      expect(
        "the app-server process is a new process",
        adapter.pidOf(THREAD) !== move.pidBefore && adapter.pidOf(THREAD) !== undefined,
        true,
      );
      expect("thread/resume answered the new working folder", move.report.resumed?.cwd, worktree);
    } else {
      expect("the app-server process is the same process", adapter.pidOf(THREAD), move.pidBefore);
    }
    expect("the agent did not continue with no message", move.report.turnWithNoMessage ?? null, null);
  }

  const where = await send("Run the shell command pwd and reply with its output only.");
  const pwd = where.text.trim().replace(/`/g, "");
  log("PWD in the next turn:", pwd);
  if (HOW !== "settings")
    expect("the next turn works in the new worktree folder", realpathSync(pwd), worktree);

  if (SANDBOX === "workspace-write") {
    // The control of the sandbox: a write outside the working folder must fail. Then the write of
    // MOVED.txt shows that the folder that a command can write moved with the working folder.
    const control = await send(
      "Run exactly this one shell command and reply with its output only: printf x > ../outside.txt; echo outside=$?; printf x > ../project/after-move.txt; echo project=$?",
    );
    log("SANDBOX control:", short(control.text, 300));
    expect(
      "the sandbox stopped a write outside the working folder",
      existsSync(join(root, "outside.txt")),
      false,
    );
    log(
      `OBSERVED a write in the OLD working folder (the project) after the move: the file exists: ${existsSync(join(project, "after-move.txt"))}`,
    );
  }

  // --- What the conversation holds ---
  const turns = await adapter.turnsOf(THREAD, "full");
  log(`CODEX TURNS: ${turns.length}`);
  for (const turn of turns) {
    log(
      "  ",
      short(
        {
          id: turn.id,
          status: turn.status,
          items: turn.items.map((item) =>
            item.type === "mcpToolCall"
              ? {
                  type: item.type,
                  tool: item.tool,
                  status: item.status,
                  result: short(item.result ?? null, 120),
                  error: short(item.error ?? null, 160),
                }
              : item.type === "userMessage"
                ? {
                    type: item.type,
                    text: (item.content ?? [])
                      .map((part) => part.text ?? "")
                      .join("")
                      .slice(0, 60),
                  }
                : item.type === "agentMessage"
                  ? { type: item.type, text: short(item.text ?? "", 80) }
                  : item.type === "commandExecution"
                    ? {
                        type: item.type,
                        command: short(item.command, 80),
                        cwd: item.cwd,
                        status: item.status,
                      }
                    : item.type === "fileChange"
                      ? {
                          type: item.type,
                          status: item.status,
                          paths: item.changes?.map((change) => change.path),
                        }
                      : { type: item.type },
          ),
        },
        1500,
      ),
    );
  }
  // The model context: the function call of thread_move in the rollout file, and its output.
  const codexThreadId = adapter.codexThreadOf(THREAD);
  for (const file of rolloutFilesOf(codexThreadId)) {
    const lines = readFileSync(file, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    const calls = lines.filter(
      (line) =>
        line.type === "response_item" && /function_call|mcp|custom_tool_call/.test(line.payload?.type ?? ""),
    );
    const moveCalls = calls.filter((line) => JSON.stringify(line.payload).includes("thread_move"));
    const callIds = new Set(moveCalls.map((line) => line.payload.call_id).filter(Boolean));
    const outputs = calls.filter(
      (line) => /output/.test(line.payload.type) && callIds.has(line.payload.call_id),
    );
    log(`ROLLOUT ${file.replace(/^.*\/sessions\//, "~/.codex/sessions/")}: ${lines.length} lines`);
    for (const line of moveCalls.filter((entry) => !/output/.test(entry.payload.type))) {
      log(
        "   the call:",
        short(
          {
            type: line.payload.type,
            name: line.payload.name,
            namespace: line.payload.namespace,
            call_id: line.payload.call_id,
          },
          300,
        ),
      );
    }
    log(`   the outputs of the call in the file: ${outputs.length}`);
    for (const line of outputs)
      log(
        "   an output:",
        short({ type: line.payload.type, call_id: line.payload.call_id, output: line.payload.output }, 400),
      );
    const aborted = lines.filter(
      (line) =>
        line.type === "event_msg" && /turn_aborted|task_interrupted|abort/.test(line.payload?.type ?? ""),
    );
    for (const line of aborted) log("   an event of the stopped turn:", short(line.payload, 300));
    const cwds = [
      ...new Set(lines.filter((line) => line.type === "turn_context").map((line) => line.payload.cwd)),
    ];
    log("   the working folder of each turn_context line:", JSON.stringify(cwds));
  }
  const transcript = await session.transcript();
  log(
    "SESSION transcript:",
    short(
      transcript.map((message) =>
        message.role === "assistant" && message.toolCalls?.length
          ? `assistant:toolCalls[${message.toolCalls.map((call) => call.function?.name ?? call.name).join(",")}]`
          : `${message.role}:${String(typeof message.content === "string" ? message.content : JSON.stringify(message.content)).slice(0, 60)}`,
      ),
      1500,
    ),
  );

  // --- A later process that gives no `cwd`: which working folder does the Codex thread have? ---
  await adapter.closeProcesses();
  const raw = await openRaw({ cwd: root, label: "a later process, thread/resume with NO cwd (no session)" });
  const later = await raw.call("thread/resume", { threadId: codexThreadId, excludeTurns: true }).then(
    (result) => ({ cwd: result.cwd, threadCwd: result.thread.cwd }),
    (error) => ({ error: error.message }),
  );
  await raw.end();
  log("OBSERVED thread/resume with NO cwd in a later process ->", JSON.stringify(later));

  // --- Changes that are not committed ---
  log(
    "GIT the project at the end:",
    JSON.stringify(git(project, "status", "--porcelain=v1", "--untracked-files=all").replace(/\n/g, " | ")),
    "branch:",
    git(project, "rev-parse", "--abbrev-ref", "HEAD"),
  );
  log(
    "GIT the worktree folder at the end:",
    JSON.stringify(git(worktree, "status", "--porcelain=v1", "--untracked-files=all").replace(/\n/g, " | ")),
    "branch:",
    git(worktree, "rev-parse", "--abbrev-ref", "HEAD"),
  );
  expect(
    "the changes that are not committed stay in the project folder, and they are not in the worktree folder",
    {
      projectAlpha: readFileSync(join(project, "alpha.txt"), "utf8"),
      projectUntracked: existsSync(join(project, "untracked.txt")),
      worktreeAlpha: readFileSync(join(worktree, "alpha.txt"), "utf8"),
      worktreeUntracked: existsSync(join(worktree, "untracked.txt")),
    },
    {
      projectAlpha: "alpha\nbeta\nnot committed\n",
      projectUntracked: true,
      worktreeAlpha: "alpha\nbeta\n",
      worktreeUntracked: false,
    },
  );
} catch (error) {
  log("CASE FAILED", String(error?.stack ?? error));
  process.exitCode = 1;
}
summary();
await close();
process.exit(process.exitCode ?? 0);
