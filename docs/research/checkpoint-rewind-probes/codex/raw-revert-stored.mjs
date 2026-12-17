// PROTOTYPE, not for a pull request. A read of one fact of `thread/revert`
// with NO model call and NO `@tanstack/ai-harness` session ("ran, with no
// session"). It belongs to case 13 (GC-52).
//
// Part 1 of `raw-revert-facts.mjs` ends its process directly after the
// rewind: no turn runs after `thread/revert`. This script starts a new
// process that does not load that Codex thread, and it reads the turns and
// the rollout file that Codex has for it.
//
//   node raw-revert-stored.mjs <codex thread id> > out/raw-revert-stored.log
//
// The id is in `out/raw-revert-facts.log`, part 1 (`thread/start with no
// historyMode`).

import { mkdirSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { cliVersion, log, openRaw, outcome, short } from "./raw-client.mjs";

const threadId = process.argv[2];
if (!threadId) {
  console.error("Give the id of the Codex thread.");
  process.exit(2);
}
const base = "/tmp/wf1741-claude/codex";
mkdirSync(base, { recursive: true });
const folder = join(realpathSync(base), `raw-revert-stored-${Date.now()}`);
mkdirSync(folder);

log(`raw-revert-stored; ${cliVersion}; no model call; the Codex thread ${threadId}`);
const client = await openRaw({ cwd: folder, experimentalApi: false, label: "a new process" });
log("thread/turns/list with no thread/resume ->", short(await outcome(client.turnsOf(threadId)), 900));
log(
  "thread/read with includeTurns: false ->",
  short(
    await outcome(
      client.call("thread/read", { threadId, includeTurns: false }).then((result) => ({
        threadId: result.thread.id,
        historyMode: result.thread.historyMode,
        status: result.thread.status,
        path: String(result.thread.path).replace(homedir(), "~"),
      })),
    ),
    900,
  ),
);
log("process exit:", JSON.stringify(await client.end()));
process.exit(0);
