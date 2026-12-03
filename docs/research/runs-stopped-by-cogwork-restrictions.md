# Runs that stopped because Cogwork restricted the agent

**Answer.** Of the 947 Runs that still have Run events, 503 (53%) met a Cogwork restriction. 18 Runs
stopped because of it: 16 on the sandbox and 2 on an approval that no person could give. About 145
more Runs did less than the brief asked and reported success. The cause in almost every case is the
sandbox, not the deny rules, the kept push, or the Permission profile. The evidence partly supports
the belief that Cogwork's restrictions stop work that the agent can complete.

Date: 2026-12-03. Ticket: [#1517](https://github.com/audio-dog/cogwork/issues/1517), part of map
[#1510](https://github.com/audio-dog/cogwork/issues/1510).

Parts:

- [Cases](./runs-stopped-by-cogwork-restrictions-cases.md): three or more Runs for each class, with
  the text and what happened next.
- [Method and limits](./runs-stopped-by-cogwork-restrictions-method.md): the copies, the queries, the
  signals, and what the data cannot show.

Each claim has a label: **ran** (a query on a copy of the Control store), **read in source**
(`path:line` at `origin/main` `079e7b539`), or **inference**.

## What the data covers

All counts are **ran**. Times are UTC.

| Period | Store | Runs | Harness | Runs with Run events |
| --- | --- | --- | --- | --- |
| A: 1 Sep to 3 Nov 2026 | backup of 3 Nov | 1,847 | Codex 1,847 | 315 (23 Oct to 3 Nov) |
| B: 4 Nov to 3 Dec 2026 | live store and backup of 30 Nov | 642 | Claude Code 598, Cursor 44 | 632 |
| Total | | 2,489 | | 947 (38%) |

- Period A by Operation: follow-up 1,277, implement 481, triage 89. With Run events: follow-up 243,
  implement 68, triage 4.
- Period B by Workflow: Implement 332, Follow-Up 246, Triage 64. With Run events: Claude Code
  Implement 290, Follow-Up 234, Triage 64; Cursor Implement 34, Follow-Up 10.
- 901 Runs have a final structured result (A 298, B 603). 56 of them are `stuck` (A 9, B 47).
- The store keeps Run events for a limited time. For period A, only the last 11 days have Run events.
  The shares below are shares of the 947 Runs with Run events, not of all 2,489 Runs.
- Period B is almost one Workspace: 635 of 642 Runs are on the Cogwork repository.

## Counts for each class

A Run can be in more than one class. "Stopped" means a `stuck` result that names the restriction. All
counts are **ran**, except where a row says **inference** or **read in source**.

| Class | Runs that met it | Share of 947 | Stopped | Went around | Did less, reported success |
| --- | --- | --- | --- | --- | --- |
| Sandbox: file writes outside the worktree, local sockets, `gh` TLS | 440 (A 88, B 352) | 46% | 16 | about 20 only went around | about 145 |
| Approval with no person (ask compiles to deny) | 49 (B) | 5% | 2 | 47 | 2 or more |
| `git push` kept for the engine | 92 (A 4, B 88) | 10% | 0 | 2 pushed with the URL | 0 |
| Pull request creation kept for the engine | 0 | 0% | 0 | 0 | 0 |
| Command deny list of the Operation | 0 | 0% | 0 | 0 | 0 |
| Hard-deny rule | 3 (B), each a false match | 0.3% | 0 | 3 | 0 |
| Permission profile `read-only` (no shell) | 3 of 64 Triage Runs | 0.3% | 0 | 1 | 2 |
| `gh` not granted | 1 (the same as a `read-only` Run) | 0.1% | 0 | 0 | 1 |
| MCP read tools only (ADR 0042) | 0 | 0% | 0 | 0 | 0 |
| MCP server not available | 1 (B) | 0.1% | 0 | 0 | 1 |
| Missing Tool: no `Write` or `Edit` on Claude Code | all 524 `full` Claude Code Runs (**read in source**); 5 Runs said it | 55% | 0 | all | 0 |
| No shell for a Subagent | 7 of 34 Cursor Implement Runs | 0.7% | 0 | 0 | 7 |
| Operating instruction that limits the agent | 20 | 2% | counted in the sandbox row | 0 | 20 |
| Other: the Run ended while Subagents ran | 8 (B) | 0.8% | 8 | 0 | 0 |
| Other: an instruction in the Work item said "stop" | 5 (B) | 0.5% | 5 | 0 | 0 |

Notes on the table:

- **Sandbox.** In period B the count is 352 of the 524 `full` Claude Code Runs (67%). The 44 Cursor
  Runs had no sandbox block. The count does not include two messages that seldom changed the result:
  the `packed-refs.lock` error (464 Runs) and the Turbo cache warning (340 Runs).
- **The split of the sandbox row is an estimate.** 234 Runs in period B met one of the five blocks
  that change the result (install, local socket, `gh` TLS, `.vscode`, nested sandbox). 200 of them
  delivered a result. I read a random sample of 40: 29 did less (72%), 4 only went around (10%), 7 did
  not report it (18%). For 200 Runs that is about 145, 20, and 35. The range for "did less" is 118 to
  172 Runs (**inference** from the sample).
- **Hard-deny rule.** A rule is a pattern on the full command text. Three commands that wrote a test
  file or test data matched `*curl*|*sh*`, `*push*-f*main*`, or `*push*main*-f*` (**inference**: I
  applied the patterns to the stored commands).
- **Operating instruction.** 17 Runs said "UI not verified" because no app runs in a Run with no
  person. One Run said it may not read CI logs. One said it may not edit the lockfile by hand. One said
  a Run with no person may not set `wontfix`.
- **Not Runs.** 424 Parks on 17 and 18 Nov, for 170 Work items, have the Park reason `PlanRejected`:
  "cursor does not project Skills". The engine did not start a Run. A person moved the Workflow to
  Claude Code.

## Why the Runs stopped

**The 47 `stuck` results of period B (read each one):**

| Cause | Runs |
| --- | --- |
| Sandbox | 16 |
| Cursor permission request refused | 2 |
| The Run ended while background Subagents ran | 8 |
| An instruction in the Work item said "stop and report" | 5 |
| Not a restriction: the work was done, was a duplicate, or its prerequisite was not merged | 16 |

So 18 of 47 stops (38%) came from a Cogwork restriction. That is 18 of 632 Runs (2.8%). In period A,
none of the 9 `stuck` results came from a Cogwork restriction.

**What the sandbox blocks (read in source).** Claude Code gets `sandbox.enabled: true` and
`allowUnsandboxedCommands: false` (`packages/claude-code/src/harness-native-arguments.ts:50-52`). The
writable paths are the worktree, the Git paths, and one cache directory
(`packages/engine/src/external-harness-runtime-launch.ts:155-169`). Nothing lets a command listen on a
local port. These are the results, as period B Runs with the block (**ran**):

| Block | Runs | Effect |
| --- | --- | --- |
| Commit hook cannot write `~/.cache/prek` | 258 | The commit fails one time. The agent sets `PREK_HOME` (262 Runs). |
| `listen EPERM` on `127.0.0.1` or a Unix socket | 114 | The tests that open a socket do not run. |
| `pnpm install` cannot open the store lock | 96 | No install. The agent links `node_modules` from the main checkout (31 Runs) or writes the lockfile by hand (17 Runs). |
| `gh` fails TLS (`x509: OSStatus -26276`) | 84 | The agent cannot read checks or reviews. |
| `.vscode/` write, nested `sandbox-exec` | 10 | Three stops. |

Two blocks are fixed. The `worktree-setup` Engine tool runs the install outside the sandbox: the store
lock block fell from 56 of 124 Runs (week of 16 Nov) to 7 of 332 Runs (week of 30 Nov). The TLS block
fell from 67 Runs to 3 in the same weeks; the source now allows the trust lookup
(`harness-native-arguments.ts:25-37`). The local socket block is not fixed: 87 of 332 Runs in the week
of 30 Nov.

## What the agent could have completed

- **Sandbox stops (16).** Each result names one command that works outside the sandbox: `pnpm
  install`, a test that listens on `127.0.0.1`, a write to `.vscode/`, or `sandbox-exec`. The
  Operating instructions make the local gate hard, so a check that cannot run becomes `stuck`. For 8 of
  the 16, a person ran `pnpm install` outside the sandbox and handed back. For one, a person told the
  agent to change the test so that it opens no port. The work was possible each time (**ran** for the
  hand-back notes, **inference** for the rest).
- **Cursor refusals (2).** A person fixed the engine and handed back. The two Work items completed on
  the next Run (**ran**).
- **Did less (about 145).** The agent could have run the socket tests, the build, or the read of the
  pull request. In most Runs the agent proved that the same tests fail on the base commit, and CI ran
  them later. So the loss is a late check, not a wrong result (**inference**: I did not read the CI
  result of each pull request).
- **Push, hard-deny rules, `read-only`.** No work was lost. The engine pushed. The agent wrote the
  denied command in a different form.

## The opposite evidence

- **No harmful command was stopped, because no agent tried one.** In 947 Runs there is no real `gh pr
  merge`, `gh pr review --approve`, `gh pr close`, `gh pr create`, force push to `main`, `rm -rf` of
  an absolute or home path, or `curl | sh` (**ran**). Each match was test data or text. The hard-deny
  rules cost three false matches. The deny list and the hard-deny rules stopped nothing.
- **The blocked push path held where the instruction did not.** The Follow-Up Operating instructions
  say "The engine owns push". The agent ran `git push` in 83 of 244 Follow-Up Runs (34%). The block
  stopped 81. Two Runs then pushed with the repository URL. ADR 0019 says that the block is a
  guardrail, not a boundary, and the data agrees.
- **A restriction caused a worse action.** One Run committed a `node_modules` symlink to the main
  checkout into a pull request, and the CI install failed. 17 Runs wrote lockfile entries by hand.
  One Run split a command string to pass a hard-deny rule.
- **Correct stops.** 16 of the 47 stops were correct: the work was done or could not start. A
  Workspace push guard (not Cogwork's) stopped two period A Runs that changed files a person must
  approve.
- **Classes with no case:** the Tool gate of ADR 0042 (accepted 1 Dec, no call by 3 Dec), the
  Operation's command deny list, pull request creation, and the allowed network domains.

## Conclusion

The belief is **partly supported**.

- Supported: restrictions stop work that the agent can complete. 18 Runs stopped, about 145 delivered
  less, and a person had to act on 10 or more Work items to release them.
- Not supported: the cause is not "tight constraints make the agent give up". The agent seldom
  stopped for a restriction that it could go around. It went around in most cases, sometimes with a
  risky action. The stops came from the sandbox together with the instruction that the local gate is
  hard.
- Not supported for the rules that the old design is known for. The kept push, the deny list, the
  hard-deny rules, and the kept pull request creation stopped no useful work. They also stopped no
  harmful action. The data cannot show their value, and it cannot show their cost.

For the decision on what an agent may do by default: the data argues for a change to the sandbox
(local sockets, the package store, tool caches, editor config) before a change to the command rules.
