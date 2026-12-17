// PROTOTYPE, not for a pull request. Facts of `thread/revert` of the real
// `codex app-server`, read on the raw connection with NO `@tanstack/ai-harness`
// session ("ran, with no session"). It belongs to case 13 (GC-52).
//
//   node raw-revert-facts.mjs > out/raw-revert-facts.log
//
// Part 1: `initialize` with NO `capabilities.experimentalApi`. Is `thread/revert`
//         experimental? Which history mode does a new thread have?
// Part 2: a thread that is not paginated (`historyMode: "legacy"`), and an
//         ephemeral thread.
// Part 3: a turn with a steer, an interrupted turn, and `thread/revert` while a
//         turn runs. Then a new process that did not load the thread.

import { execFileSync } from "node:child_process";
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  cliVersion,
  EFFORT,
  fullAccess,
  log,
  MODEL,
  openRaw,
  outcome,
  short,
  sleep,
  textInput,
} from "./raw-client.mjs";

mkdirSync("/tmp/wf1741/codex", { recursive: true });
const root = join(realpathSync("/tmp/wf1741/codex"), `raw-revert-${Date.now()}`);
const repository = join(root, "project");
mkdirSync(repository, { recursive: true });
const git = (...args) => execFileSync("git", args, { cwd: repository, encoding: "utf8" }).trim();
git("init", "--quiet", "--initial-branch=main");
git("config", "user.name", "Probe");
git("config", "user.email", "probe@cogwork.invalid");
writeFileSync(join(repository, "alpha.txt"), "alpha\n");
writeFileSync(join(repository, "notes.txt"), "note 1\n");
git("add", "-A");
git("commit", "--quiet", "-m", "start");

log(`raw-revert-facts; ${cliVersion}; model ${MODEL} (${EFFORT}); Full access; repository ${repository}`);
const startParams = { cwd: repository, ...fullAccess };
const revertShape = (result) => ({
  keys: Object.keys(result),
  threadId: result.thread.id,
  historyMode: result.thread.historyMode,
  status: result.thread.status,
  path: result.thread.path,
  turnsInResponse: result.thread.turns.length,
  turnsBackwardsCursor: short(result.turnsBackwardsCursor, 60),
  itemsBackwardsCursor: short(result.itemsBackwardsCursor, 60),
});
const pgrep = (pattern) => {
  try {
    return execFileSync("pgrep", ["-f", pattern], { encoding: "utf8" }).trim().split("\n").filter(Boolean);
  } catch {
    return [];
  }
};

// --- Part 1: no experimental API ---
log("=== PART 1: initialize with capabilities.experimentalApi: false ===");
{
  const client = await openRaw({ cwd: repository, experimentalApi: false, label: "part 1" });
  const started = await client.call("thread/start", startParams);
  const threadId = started.thread.id;
  log(
    "thread/start with no historyMode ->",
    JSON.stringify({
      threadId,
      historyMode: started.thread.historyMode,
      ephemeral: started.thread.ephemeral,
      path: started.thread.path,
    }),
  );
  log(
    'thread/start with historyMode "legacy" (an experimental field) ->',
    short(await outcome(client.call("thread/start", { ...startParams, historyMode: "legacy" })), 300),
  );
  const one = await client.runTurn(threadId, "Reply with the one word ONE.");
  const two = await client.runTurn(threadId, "Reply with the one word TWO.");
  log("turns:", JSON.stringify([one, two]));
  const turnsBefore = await client.turnsOf(threadId);
  log("thread/turns/list before:", JSON.stringify(turnsBefore));
  const userItem = await client.call("thread/turns/list", {
    threadId,
    limit: 1,
    sortDirection: "desc",
    itemsView: "full",
  });
  const userItemId = userItem.data[0].items.find((item) => item.type === "userMessage")?.id;
  log(
    `thread/revert with beforeTurnId = the id of a userMessage ITEM (${userItemId}) ->`,
    short(await outcome(client.call("thread/revert", { threadId, beforeTurnId: userItemId })), 300),
  );
  log(
    "thread/revert with beforeTurnId = an unknown id ->",
    short(
      await outcome(
        client.call("thread/revert", { threadId, beforeTurnId: "00000000-0000-7000-8000-000000000000" }),
      ),
      300,
    ),
  );
  log(
    "thread/revert with numTurns: 1 and no beforeTurnId ->",
    short(await outcome(client.call("thread/revert", { threadId, numTurns: 1 })), 300),
  );
  log(
    "thread/rollback (the name of older versions) ->",
    short(await outcome(client.call("thread/rollback", { threadId, numTurns: 1 })), 300),
  );
  log(
    "thread/turns/list after the failed calls:",
    JSON.stringify((await client.turnsOf(threadId)).map((turn) => turn.id)),
  );
  const notified = client.next((message) => message.method === "thread/reverted", 5000);
  const reverted = await outcome(client.call("thread/revert", { threadId, beforeTurnId: two.turnId }));
  log(
    `thread/revert with beforeTurnId = turn 2 (${two.turnId}) ->`,
    reverted.result ? JSON.stringify(revertShape(reverted.result)) : short(reverted, 300),
  );
  log("notification thread/reverted:", JSON.stringify((await notified)?.params ?? null));
  log("thread/turns/list after:", JSON.stringify(await client.turnsOf(threadId)));
  log(
    "thread/read with includeTurns on the paginated thread ->",
    short(
      await outcome(
        client
          .call("thread/read", { threadId, includeTurns: true })
          .then((result) => ({ turns: result.thread.turns.length })),
      ),
      300,
    ),
  );
  log("process exit:", JSON.stringify(await client.end()));
}

// --- Part 2: not paginated ---
log("=== PART 2: a thread that is not paginated, and an ephemeral thread (experimentalApi: true) ===");
{
  const client = await openRaw({ cwd: repository, experimentalApi: true, label: "part 2" });
  const legacy = await client.call("thread/start", { ...startParams, historyMode: "legacy" });
  const legacyId = legacy.thread.id;
  log(
    'thread/start with historyMode "legacy" ->',
    JSON.stringify({ threadId: legacyId, historyMode: legacy.thread.historyMode, path: legacy.thread.path }),
  );
  const one = await client.runTurn(legacyId, "Reply with the one word ONE.");
  const two = await client.runTurn(legacyId, "Reply with the one word TWO.");
  log("turns:", JSON.stringify([one, two]));
  log(
    "LEGACY thread/revert with beforeTurnId = turn 2 ->",
    short(await outcome(client.call("thread/revert", { threadId: legacyId, beforeTurnId: two.turnId })), 400),
  );
  log("LEGACY thread/turns/list ->", short(await outcome(client.turnsOf(legacyId)), 500));
  log(
    "LEGACY thread/read with includeTurns ->",
    short(
      await outcome(
        client
          .call("thread/read", { threadId: legacyId, includeTurns: true })
          .then((result) => ({ turns: result.thread.turns.map((turn) => turn.id) })),
      ),
      400,
    ),
  );
  log(
    "LEGACY thread/fork (the other native call that can cut a conversation) ->",
    short(
      await outcome(
        client
          .call("thread/fork", { threadId: legacyId, ...startParams })
          .then((result) => ({ newThreadId: result.thread.id, historyMode: result.thread.historyMode })),
      ),
      400,
    ),
  );
  const third = await client.runTurn(
    legacyId,
    "What was the first word that you replied in this conversation? Reply with that word only.",
  );
  log("LEGACY the thread still works after the refused revert:", JSON.stringify(third));

  const ephemeral = await client.call("thread/start", { ...startParams, ephemeral: true });
  const ephemeralId = ephemeral.thread.id;
  log(
    "thread/start with ephemeral: true ->",
    JSON.stringify({
      threadId: ephemeralId,
      historyMode: ephemeral.thread.historyMode,
      ephemeral: ephemeral.thread.ephemeral,
      path: ephemeral.thread.path,
    }),
  );
  const only = await client.runTurn(ephemeralId, "Reply with the one word ONE.");
  log(
    "EPHEMERAL thread/revert with beforeTurnId = turn 1 ->",
    short(
      await outcome(client.call("thread/revert", { threadId: ephemeralId, beforeTurnId: only.turnId })),
      400,
    ),
  );
  log("process exit:", JSON.stringify(await client.end()));
}

// --- Part 3: a steer, an interrupted turn, and a revert while a turn runs ---
log(
  "=== PART 3: the turns of a thread with a steer and an interrupted turn; thread/revert while a turn runs ===",
);
let paginatedId;
let keptTurnIds;
{
  const client = await openRaw({ cwd: repository, experimentalApi: true, label: "part 3" });
  const started = await client.call("thread/start", startParams);
  paginatedId = started.thread.id;
  const commandStarted = () =>
    client.next(
      (message) => message.method === "item/started" && message.params.item.type === "commandExecution",
      90_000,
    );

  const one = await client.runTurn(paginatedId, "Reply with the one word ONE.");
  // Turn 2: a steer joins the turn.
  let waitCommand = commandStarted();
  const two = await client.startTurn(
    paginatedId,
    "Run the shell command `sleep 8`. Then reply with the one word TWO.",
  );
  await waitCommand;
  const steer = await outcome(
    client.call("turn/steer", {
      threadId: paginatedId,
      expectedTurnId: two.turnId,
      input: [textInput("After the command ends, also say the word STEERED.")],
    }),
  );
  log("turn 2: turn/steer while the command runs ->", short(steer, 200));
  const twoDone = await two.completed;
  log("turn 2 ended:", twoDone?.params.turn.status);
  // Turn 3: interrupted.
  waitCommand = commandStarted();
  const three = await client.startTurn(
    paginatedId,
    "Run the shell command `sleep 60`. Then reply with the one word THREE.",
  );
  await waitCommand;
  await client.call("turn/interrupt", { threadId: paginatedId, turnId: three.turnId });
  const threeDone = await three.completed;
  log("turn 3 ended after turn/interrupt:", threeDone?.params.turn.status);
  const listed = await client.turnsOf(paginatedId);
  log("thread/turns/list: three messages of the person started a turn, and one steer joined turn 2:");
  for (const turn of listed) log("  ", JSON.stringify(turn));

  // Turn 4 runs. `thread/revert` to the end of turn 2 (before turn 3).
  const marker = `60.${process.pid}`;
  waitCommand = commandStarted();
  const four = await client.startTurn(
    paginatedId,
    `Run the shell command \`sleep ${marker}\`. Then reply with the one word FOUR.`,
  );
  await waitCommand;
  await sleep(500);
  log(`turn 4 runs (${four.turnId}); the command process: ${JSON.stringify(pgrep(`sleep ${marker}`))}`);
  const from = client.notifications.length;
  const calledAt = Date.now();
  const whileRunning = await outcome(
    client.call("thread/revert", { threadId: paginatedId, beforeTurnId: three.turnId }),
  );
  log(
    `thread/revert WHILE turn 4 runs, beforeTurnId = turn 3 -> after ${Date.now() - calledAt} ms:`,
    whileRunning.result ? JSON.stringify(revertShape(whileRunning.result)) : short(whileRunning, 400),
  );
  const fourDone = await Promise.race([four.completed, sleep(8000).then(() => undefined)]);
  log(
    "turn 4 after the call:",
    fourDone ? `turn/completed with status ${fourDone.params.turn.status}` : "NO turn/completed in 8 s",
  );
  log(
    "notifications after the call (method, and the status of a turn or of the thread):",
    JSON.stringify(
      client.notifications
        .slice(from)
        .filter(
          (message) =>
            /^(turn|thread)\//.test(message.method) && message.method !== "thread/tokenUsage/updated",
        )
        .map(
          (message) =>
            `${message.method}${message.params.turn ? `:${message.params.turn.status}` : ""}${message.params.status ? `:${JSON.stringify(message.params.status)}` : ""}`,
        ),
    ),
  );
  log(`the command process of turn 4 after the call: ${JSON.stringify(pgrep(`sleep ${marker}`))}`);
  const after = await client.turnsOf(paginatedId);
  log("thread/turns/list after:");
  for (const turn of after) log("  ", JSON.stringify(turn));
  keptTurnIds = after.map((turn) => turn.id);
  const next = await client.runTurn(paginatedId, "Reply with the one word AFTER.");
  log("a new turn in the same process after the revert:", JSON.stringify(next));
  for (const pid of pgrep(`sleep ${marker}`)) {
    log("CLEANUP: the probe stops the command process that stayed:", pid);
    try {
      process.kill(Number(pid), "SIGKILL");
    } catch {
      // It ended between the list and the signal.
    }
  }
  log("process exit:", JSON.stringify(await client.end()));
}

log("=== PART 3b: a new process that did not load the thread ===");
{
  const client = await openRaw({ cwd: repository, experimentalApi: true, label: "part 3b" });
  log(
    "thread/turns/list with no thread/resume ->",
    short(
      await outcome(
        client
          .turnsOf(paginatedId)
          .then((turns) =>
            turns.map((turn) => ({ id: turn.id, status: turn.status, userMessages: turn.userMessages })),
          ),
      ),
      600,
    ),
  );
  log(
    "thread/revert with no thread/resume, beforeTurnId = the last turn ->",
    short(
      await outcome(
        client
          .call("thread/turns/list", { threadId: paginatedId, limit: 1, sortDirection: "desc" })
          .then((page) =>
            client
              .call("thread/revert", { threadId: paginatedId, beforeTurnId: page.data[0].id })
              .then(revertShape),
          ),
      ),
      500,
    ),
  );
  log(
    "thread/turns/list after ->",
    short(
      await outcome(
        client
          .turnsOf(paginatedId)
          .then((turns) => turns.map((turn) => ({ id: turn.id, userMessages: turn.userMessages }))),
      ),
      600,
    ),
  );
  log("the turns that part 3 kept:", JSON.stringify(keptTurnIds));
  log("process exit:", JSON.stringify(await client.end()));
}
process.exit(0);
