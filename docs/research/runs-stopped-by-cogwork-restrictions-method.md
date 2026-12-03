# Runs that stopped because Cogwork restricted the agent: method and limits

Part of [the research note](./runs-stopped-by-cogwork-restrictions.md).

## The copies

I did not open a live file for writing. I copied each file to a temporary directory and queried the
copy. I deleted the copies at the end.

| File under `~/.cogwork` | Use |
| --- | --- |
| `control.db` (live, 3 Dec) | 642 Runs from 4 Nov. Run events for the 334 Runs from 30 Nov 18:33. `integrity_check` on the copy returned `ok`. |
| `control.db.before-1210-20261130105800.backup` | Run events for the 298 Runs from 4 Nov to 30 Nov, which the live store pruned. |
| `control.db.1793726235049.NZSo8t.backup` (3 Nov) | The store before the engine replaced it: 1,847 Codex Runs from 1 Sep. Run events for 315 Runs from 23 Oct. |
| `telemetry.db`, `run-plans/` | Not used. The Control store answered the question. |

The copy of 3 Nov has the older schema (`runs.stage`, no `workflow`). I read `stage` as the Operation.

## How I built the working data

1. For each store, I read `run_events` in `(run_id, seq)` order.
2. I joined each `TOOL_CALL_START`, its `TOOL_CALL_ARGS` deltas, and its `TOOL_CALL_RESULT` into one
   row: tool name, arguments, result. Result: 47,790 tool calls.
3. I joined the `TEXT_MESSAGE_*` deltas into messages.
4. For each Run, I took the last `structured-output.complete` event as the final result: `summary`
   and `stuck` (period B), or `outcome` (period A).

The first queries, which give the coverage table:

```sql
SELECT datetime(min(started_at)/1000,'unixepoch'), datetime(max(started_at)/1000,'unixepoch'), count(*) FROM runs;
SELECT harness, status, count(*) FROM runs GROUP BY 1, 2;
SELECT workflow, operation, count(*) FROM runs GROUP BY 1, 2;
SELECT count(*), count(DISTINCT run_id), min(at), max(at) FROM run_events;
SELECT json_extract(reason,'$._tag'), count(*), count(DISTINCT work_item) FROM coordination_parks GROUP BY 1;
SELECT at_millis, work_item, note FROM coordination_handbacks WHERE note IS NOT NULL;
```

## Why a keyword count is not valid here

Most Runs work on the Cogwork repository. The agent reads source files and ADRs that contain
"sandbox", "policy", "denied", "rejected", and "approval". For example, "rejected" is in the tool
results of 595 Runs, and almost each hit is an ADR ("Considered options ... Rejected:") or a type name
(`PlanRejected`). So I did not count keywords. I counted signatures: text that only a real block
prints, in the result of a shell tool call.

## The signatures

Each is a regular expression on the result of a `Bash`, `execute`, or `command_execution` tool call,
if the table does not say a different thing. The counts are Runs.

| Signal | Signature | A | B |
| --- | --- | --- | --- |
| Commit hook log | `prek/prek.log`: Operation not permitted | 58 | 258 |
| Local socket | `listen EPERM` | 0 | 114 |
| Package store | `ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK`, `ERR_PNPM_CLI_DLX_CACHE` | 0 | 96 |
| `gh` TLS | `tls: failed to verify certificate: x509: OSStatus` | 0 | 84 |
| Process substitution | `diff: /dev/fd/N: Operation not permitted` | 0 | 61 |
| Other file write | `EPERM: operation not permitted, open` (or `mkdir`, `mkdtemp`, and so on) | 11 | 38 |
| `.vscode` | `.vscode` near `EPERM` or `Operation not permitted` | 0 | 8 |
| Nested sandbox | `sandbox_apply` | 0 | 2 |
| `ps` | `operation not permitted: ps` | 10 | 4 |
| `.git/config` | `.git/config: Operation not permitted` | 14 | 0 |
| `gh` log cache | `creating cache entry: open ... operation not permitted` | 11 | 0 |
| Blocked push path | `cogwork-invalid` | 4 | 88 |
| Approval wait | a result that starts with `Awaiting client approval` (each tool) | 0 | 47 |
| Cursor refusal | an `execute` call with the result `{"status":"completed"}` and no exit code | 0 | 2 |
| Claude Code deny | `Permission to use Bash with command ... has been denied` | 0 | 3 |
| Not counted as a block | `packed-refs.lock': Operation not permitted`; Turbo `WARNING IO error` | 0 | 464; 340 |

A Run "met a restriction" when it has one or more of the first 15 signals: A 90 of 315, B 413 of 632.

I read a sample of each signal before I used it. Two signals were wrong and I removed them: a `gh`
authentication signal (`GH_TOKEN`, `HTTP 403`), where each hit was source text, and a signal for the
Cogwork text "denied by policy", where each hit was `policy.ts` on the screen.

## How I found the result of each block

- **Stops.** I read the final result of each of the 56 `stuck` Runs and gave each one a cause.
- **Sandbox, not stopped.** I took the 200 period B Runs that met a core sandbox block and delivered a
  result. I read the sandbox sentences of a random sample of 40 results (seed 11) and gave each one of
  three labels: did less (29), only went around (4), not reported (7).
- **Push.** I read the result of each `git push` call: 213 pushes completed in period A; in period B
  the path was blocked, except for two calls that used the URL.
- **Harmful or kept commands.** I searched the arguments of each shell call for a command that starts
  with `gh pr merge`, `gh pr review --approve`, `gh pr close`, `gh issue close`, `gh pr create`, a
  force push, `rm -rf` of an absolute or home path, and `curl | sh`. I read each match. One period A
  Run did a `git push --force-with-lease` to its own branch, which the instructions of that time
  asked for. Each other match was test data or text.
- **Hard-deny rule that matched.** I changed each pattern into a regular expression (`*` becomes
  `.*`, with line breaks included) and applied it to the three denied commands. One rule matched each
  command. This repeats the rule engine by hand, so it is an **inference**.
- **Subagents.** I searched the agent text for "shell is blocked" and "could not run `git diff`" and
  read each hit. I also read retros #960, #967, #970, #972, #974, and issue #1239.

## Source of each restriction (read in source, `origin/main` `079e7b539`)

| Restriction | Where |
| --- | --- |
| Policy profiles, hard-deny rules, `git push*`, ask to deny | `packages/engine/src/tools/policy.ts:17-50`, `:78` |
| Command rules and `GH_TOKEN` of an Operation | `packages/engine/src/run-access.ts:35-44`, `:56-74` |
| Claude Code: sandbox on, deny entries, no `Write` or `Edit`, no `Bash` for `read-only` | `packages/claude-code/src/harness-native-arguments.ts:40-56`, `packages/claude-code/src/harness.ts:296-302` |
| Writable paths | `packages/engine/src/external-harness-runtime-launch.ts:155-169` |
| Codex: `approvalPolicy: "never"` | `packages/codex-cli/src/harness.ts:374` |
| Blocked push path | `apps/cli/src/platform.ts:283-290` |
| Tool gate | `packages/engine/src/tool-gate.ts:40-41`, `docs/adr/0042-an-mcp-server-reaches-a-run-only-through-its-read-tools.md` |
| "The engine owns push", the hard local gate, "Escalate, don't spin" | `packages/engine/operating-instructions/follow-up-agent/INSTRUCTIONS.md:12`, `:21`, `:102`; `implement-agent/INSTRUCTIONS.md:18-20` |
| The deny list of the Implement and Follow-Up Operations | the `workflows` table: `*gh pr merge*`, `*gh pr review*--approve*`, `*gh pr review* -a*`, `*gh pr close*`, `*gh issue close*`, `*gh repo*`, `*gh secret*`, `*gh auth*` |

## Limits

- **Retention.** Run events exist for 947 of 2,489 Runs. For 1 Sep to 22 Oct there are none, so 1,532
  Codex Runs are outside each count. The 10 Runs of 30 Nov 18:03 to 18:33 have no Run events in a copy.
- **One maintainer, one main Workspace.** The shares describe these Workflows and this repository.
  The Cogwork test suite opens local sockets, so the local socket block is larger here than it is
  for a repository whose tests open none.
- **Period A is thin.** A Codex final result is one or two short sentences. A Codex Run that did less
  seldom said so. The period A counts are a lower limit.
- **Silent denials are not counted.** If a Harness refuses a call and puts no text in the result, no
  signature finds it. The Cursor signal found two Runs. I did not find a signal for Codex.
- **The outcome split is a sample.** 40 of 200 Runs. The label "did less" means that the result names
  a check or a read that did not run. It does not mean that the delivered code was wrong.
- **Changes during the period.** The restrictions changed in the 30 days: the `worktree-setup` Tool
  (from 20 Nov), the trust lookup for `gh`, the deny entries for Claude Code (from 30 Nov), ADR 0042
  (1 Dec). A count over the full period mixes old and new behaviour.

## What I could not verify

- What CI reported for each pull request of a Run that did less. So I cannot say how many of the
  about 145 Runs delivered a defect.
- Which Runs a person completed by hand outside Cogwork. The hand-back notes show 10 or more Work
  items where a person acted. The store has no record of work that a person did in a terminal.
- If the Triage agent got each reference file of its Operating instructions through a different
  path when the read waited for approval.
- The exact rule that Claude Code matched for the three denied commands.
- The effect of the allowed network domains. I found no DNS or connection error in a shell result, but
  a blocked request can fail with a different message.
