# Break history: chains

Part of [Sandbox and permissions: break history](sandbox-and-permissions-break-history.md).

A chain is a sequence in which one fix caused a later break or a later finding. Each link names its evidence. A link with the label **inference** has no statement in the record that joins the two items.

## Chain 1: Worktree setup (2026-12-04 to 2026-12-08)

| Step | Item | What happened | Evidence for the link to the step before |
|---|---|---|---|
| 1 | [Run mandates the worktree-setup tool, but it is not always present — and every manual fallback is sandbox-blocked](https://github.com/audio-dog/cogwork/issues/1571) | The `worktree-setup` Tool was absent in a Colony Run. Each manual install was blocked. | Start of the chain. |
| 2 | [#1571 fix(engine): offer worktree-setup to every writable Run and report unconfigured setup](https://github.com/audio-dog/cogwork/pull/1577) (closed) | The first fix offered the Tool to each writable Run. | **Read in the pull request**: it closes the issue of step 1. |
| 3 | [Worktree setup links a path through a symlink the agent planted in the worktree](https://github.com/audio-dog/cogwork/issues/1578) | The security review of step 2 found a symlink path out of the worktree. | **Read in the issue**: the triage text says that the fix of step 1 "created" this issue. |
| 4 | [#1578 fix(cli): keep Worktree setup links inside the Run's worktree](https://github.com/audio-dog/cogwork/pull/1579) (closed) | A `realPath` guard. | **Read in the pull request**. |
| 5 | [Worktree containment guard: refuses `..`-prefixed names and marks agent-caused setup failures retryable](https://github.com/audio-dog/cogwork/issues/1580), [#1580 fix(cli): accept dot-dot names inside the worktree and stop retrying deterministic setup failures](https://github.com/audio-dog/cogwork/pull/1581) | The review of step 4 found that the guard refused `..`-prefixed names. | **Read in the issue** of step 3: the fix of step 3 "created" this issue. |
| 6 | [#1578 fix(cli): run Worktree setup inside an engine-owned Seatbelt sandbox](https://github.com/audio-dog/cogwork/pull/1604) | A new layer: the Worktree setup sandbox. No pnpm grants. | **Read in the issue** (step 3, second proposal of 2026-12-05). |
| 7 | [fix(cli): point pnpm's store, cache, state, and home into the worktree for setup](https://github.com/audio-dog/cogwork/pull/1627) (closed) | After the daemon restart, each writable Run that needed a new worktree parked. | **Read in the pull request**: the sandbox of step 6 "refuses writes to `~/Library/pnpm`". |
| 8 | [Worktree setup sandbox: deny the daemon socket, isolate temporary directories, and restore a safe shared pnpm store](https://github.com/audio-dog/cogwork/issues/1605), [#1605 fix(cli): deny the daemon socket and scope TMPDIR in the Worktree setup sandbox](https://github.com/audio-dog/cogwork/pull/1606) | The security review of step 6 gave two more denies and removed the `/private/tmp` grant. | **Read in the issue**: it names the review of the symlink issue as its source. |
| 9 | [fix(cli): let Worktree setup write pnpm 12's lock directories](https://github.com/audio-dog/cogwork/pull/1653) | pnpm 12 could not make its lock directories. Nine Work items parked. | **Read in the pull request**: the change of step 8 "removed the `/private/tmp` grant". |
| 10 | [Confine the harness Run cache directory removal, and run the Seatbelt sandbox tests on macOS in CI](https://github.com/audio-dog/cogwork/issues/1607), [Worktree setup sandbox: decide its read and network policy](https://github.com/audio-dog/cogwork/issues/1595) (open) | The review of step 8 left the first open issue. The triage proposal of step 3 left the second. | **Read in the issue**. |
| 11 | [Grill: what an agent may do, and what the person sees and controls](https://github.com/audio-dog/cogwork/issues/1524) (open) | The maintainer asks whether to keep the setup sandbox. | **Read in the issue** (third comment). |

Steps 6 to 9 reached `main` in less than 7 hours: the pull request of step 6 merged on 2026-12-07 at 17:51 UTC, and the pull request of step 9 merged on 2026-12-08 at 00:22 UTC (**ran**: `gh pr view <n> --repo audio-dog/cogwork --json mergedAt`). The work on the files began on 2026-12-05.

## Chain 2: Dependency install (2026-09-01 to 2026-12-04)

| Step | Item | What happened | Evidence for the link |
|---|---|---|---|
| 1 | [A Run's pnpm install builds a private store inside its own checkout](https://github.com/audio-dog/cogwork/issues/613) | Decision: a Run does not get a write grant for the shared pnpm store. | Start of the chain. |
| 2 | [Upgrade pnpm to 12 and node to LTS](https://github.com/audio-dog/cogwork/issues/891), [build: bump pnpm, node](https://github.com/audio-dog/cogwork/pull/915) | pnpm 12: the store lock is in the home folder. | **Read in the issue** of step 3. |
| 3 | [A follow-up cannot install the dependencies that a base merge brings in, so it parks](https://github.com/audio-dog/cogwork/issues/1030), [#1030 feat(engine): add a worktree-setup engine tool so a Run can install outside the sandbox](https://github.com/audio-dog/cogwork/pull/1035) | A Run could not install. Fix: the `worktree-setup` Tool runs setup outside the sandbox. | **Read in the issue**: the constraint repeats the decision of step 1. |
| 4 | [Worktree setup runs with CI=true, so worktree-setup can never update pnpm-lock.yaml](https://github.com/audio-dog/cogwork/issues/1301), [#1301 fix(cli): run worktree setup without engine-set CI=true](https://github.com/audio-dog/cogwork/pull/1303) | The Tool could not update the lockfile, because the engine set `CI=true`. | **Read in the issue**. The `CI=true` setting came from [Make worktree setup failures actionable](https://github.com/audio-dog/cogwork/pull/365). |
| 5 | [Run mandates the worktree-setup tool, but it is not always present — and every manual fallback is sandbox-blocked](https://github.com/audio-dog/cogwork/issues/1571) | The Tool is absent when a Workspace declares no setup. | **Inference**: the instructions that name the Tool came with step 3. |
| 6 | Chain 1 | The Tool runs agent-editable scripts outside the sandbox, so the security review asked for a sandbox for setup. | **Read in the issue** [Grill: what an agent may do, and what the person sees and controls](https://github.com/audio-dog/cogwork/issues/1524): the threat is "an agent … edits a setup script …, then calls `worktree-setup`". |

## Chain 3: Command deny rules (2026-09-03 to 2026-12-08)

| Step | Item | What happened | Evidence for the link |
|---|---|---|---|
| 1 | [Decide whether the hard command deny list reaches the external Harnesses](https://github.com/audio-dog/cogwork/issues/478) | The deny list reached one runner of four. | Start of the chain. |
| 2 | [Claude Code Runs use gh with the GitHub token, the GitHub domains, and native deny rules](https://github.com/audio-dog/cogwork/issues/1212), [#1212 feat(claude-code): render Run access into Claude Code native settings](https://github.com/audio-dog/cogwork/pull/1256) | The rules reach Claude Code as native `Bash(<rule>)` denies. | **Inference**. |
| 3 | [The stacked command rules do not deny a branch force update through gh api or a git push with -c options](https://github.com/audio-dog/cogwork/issues/1549), [#1549 fix(engine): deny gh api ref writes and pushes behind git global options](https://github.com/audio-dog/cogwork/pull/1553) | A security review found forms that the patterns miss. | **Read in the issue**. |
| 4 | [The engine normalizes and splits a command before it applies the command rules](https://github.com/audio-dog/cogwork/issues/1554), [#1554 fix(engine): decide each simple command of a bash line against the deny rules](https://github.com/audio-dog/cogwork/pull/1660) | The review of step 3 found the newline bypass. | **Read in the issue**: "Found in the review of the pull request for" step 3. |
| 5 | [Anchored Operation deny rules miss commands after `&`, `\|`, subshells, env prefixes, comments and heredocs](https://github.com/audio-dog/cogwork/issues/1661), [#1661 feat(contracts): reject an Operation deny rule that cannot match mid-command](https://github.com/audio-dog/cogwork/pull/1666) | The review of step 4 found that anchored rules miss later commands. | **Read in the issue**. |
| 6 | [Deny rules miss commands with a newline or extra whitespace, and published Workflows skip the anchored-deny-rule check](https://github.com/audio-dog/cogwork/issues/1667) (open) | The review of step 5 found two more gaps. | **Read in the issue**. |
| 7 | [Find out how Claude Code applies the command rules in a Run](https://github.com/audio-dog/cogwork/issues/1652), [#1655 docs(claude-code): correct how Claude Code matches native deny rules](https://github.com/audio-dog/cogwork/pull/1656) | Live probes showed that the glossary text of step 2 was wrong. | **Read in the issue**. |
| 8 | [Stacked command rules, push path and packages permit what ADR 0045 permits](https://github.com/audio-dog/cogwork/issues/1626), [#1626 Stacked Runs push their own branch as ADR 0045 permits](https://github.com/audio-dog/cogwork/pull/1672) | A decision (ADR 0045) removed the push denies for stacked Runs. | **Read in the issue**. |
| 9 | [Prove a shell push authenticates inside a stacked Run, and deny the `:<branch>` deletion refspec](https://github.com/audio-dog/cogwork/issues/1673) (open) | The review of step 8: no proof that a shell push authenticates; one refspec is not denied. | **Read in the issue**. |

## Chain 4: Hook cache (2026-11-19 to 2026-12-05)

| Step | Item | What happened | Evidence for the link |
|---|---|---|---|
| 1 | [Agent commits fail in the Run sandbox because prek cannot write ~/.cache/prek/prek.log](https://github.com/audio-dog/cogwork/issues/1031) | prek cannot write its log in a Run. | Start of the chain. |
| 2 | [build: check commit subjects with prek's built-in require-pattern hook](https://github.com/audio-dog/cogwork/pull/1255) | A different change closed the issue of step 1 by accident. | **Read in the issue** of step 3: the issue of step 1 "closed by accident". |
| 3 | [Each Run gets its own XDG_CACHE_HOME, so prek hooks run in the Run sandbox without a workaround](https://github.com/audio-dog/cogwork/issues/1307), [#1307 fix(engine): give each Run its own XDG cache directory](https://github.com/audio-dog/cogwork/pull/1316) | One cache for each Run. The premise about `TMPDIR` was false for Claude Code, so the Run added a write grant. | **Read in the pull request** ("Deviation 1"). |
| 4 | [Confine the harness Run cache directory removal, and run the Seatbelt sandbox tests on macOS in CI](https://github.com/audio-dog/cogwork/issues/1607) (open) | The removal of that cache directory has a symlink race. | **Read in the issue**. |

## Chain 5: `gh` and the network (2026-08-27 to 2026-11-30)

| Step | Item | What happened | Evidence for the link |
|---|---|---|---|
| 1 | [fix: enforce harness permission profiles](https://github.com/audio-dog/cogwork/pull/237) | Codex `read-only` Operations use Codex `read-only`. | Start of the chain. |
| 2 | [fix(codex): give a read-only Operation a Sandbox that can reach the tracker](https://github.com/audio-dog/cogwork/pull/508) | Each Codex Triage Run failed `gh`, because Codex `read-only` denies the network. `read-only` moved to `workspace-write`. | **Read in the pull request**. |
| 3 | [1213: fix(codex-cli): give Codex network and GH_TOKEN only with a GitHub grant, and run read-only Runs read-only](https://github.com/audio-dog/cogwork/pull/1259) | `read-only` Runs use Codex `read-only` again. Codex Triage has no network. | **Read in the pull request**. The return to the mode of step 1 is a fact; a link of cause is **inference**. |
| 4 | [A follow-up Run does not get its pull request's checks in Work Context, so it cannot see why it started](https://github.com/audio-dog/cogwork/issues/1037), [1037 fix(engine): freeze pull request facts in follow-up Work Context](https://github.com/audio-dog/cogwork/pull/1041) | After the move to Claude Code, `gh` failed TLS. The engine began to read pull request facts for the agent. | **Read in the issue**. |
| 5 | [Claude Code Runs use gh with the GitHub token, the GitHub domains, and native deny rules](https://github.com/audio-dog/cogwork/issues/1212), [#1212 feat(claude-code): render Run access into Claude Code native settings](https://github.com/audio-dog/cogwork/pull/1256) | The Mach lookup exception made `gh` work in Claude Code. | **Read in the pull request**. |
| 6 | [Tell Implement and Follow-Up agents how to use gh, and record the interim ADR](https://github.com/audio-dog/cogwork/issues/1215), [#1215 docs(engine): let full Runs act on GitHub with the Connection token (ADR 0019)](https://github.com/audio-dog/cogwork/pull/1261) | The instruction that forbade network reads was removed. | **Read in the issue**. |

## Chain 6: Approval with no person (2026-12-01 to 2026-12-02)

| Step | Item | What happened | Evidence for the link |
|---|---|---|---|
| 1 | [A read-only Claude Code Run cannot call the Notion or Magic Patterns read tools](https://github.com/audio-dog/cogwork/issues/1320), [#1320 fix(claude-code): allow claude.ai connector read tools in read-only Runs](https://github.com/audio-dog/cogwork/pull/1321) | A `read-only` Run waited for an approval. Seven connector Tools got an allow rule. | Start of the chain. |
| 2 | [Claude Code Runs stop loading claude.ai connectors](https://github.com/audio-dog/cogwork/issues/1341), [#1341 fix(claude-code): load only Run Plan MCP servers in Claude Code Runs](https://github.com/audio-dog/cogwork/pull/1470) | The seven allow rules were removed the next day. | **Read in the pull request**. |
| 3 | [The Tool gate serves the Linear MCP server to Claude Code Workflow Runs](https://github.com/audio-dog/cogwork/issues/1329), [#1329 feat(engine): reach Plugin MCP servers through an engine-owned Tool gate](https://github.com/audio-dog/cogwork/pull/1362) | The Tool gate is the engine-owned path from a Run to a Plugin MCP server (ADR 0042). | **Read in the pull request**. That it replaces the allow rules of step 1 is **inference**. |

## Chain 7: Local sockets (2026-08-27 to today, not resolved)

| Step | Item | What happened | Evidence for the link |
|---|---|---|---|
| 1 | [fix: enforce harness permission profiles](https://github.com/audio-dog/cogwork/pull/237) | Codex had full access so that `pnpm test` (socket tests) could run. | **Read in the pull request** (maintainer comment). |
| 2 | [#880 feat(engine): project engine tools to Claude Code and Codex Runs](https://github.com/audio-dog/cogwork/pull/917) | `listen EPERM` in a Claude Code Run stops a live probe. | **Read in the pull request**. |
| 3 | [Decide how a Run can bind local sockets safely](https://github.com/audio-dog/cogwork/issues/1216) | About 36 tests fail in each Run. Closed, not planned. | **Read in the issue**. |
| 4 | [Full Runs open local sockets in a private folder and bind localhost](https://github.com/audio-dog/cogwork/issues/1223) | The Run that had to add the grants could not prove them, and it parked. Closed on 2026-12-07 with no change. | **Read in the issue**. |
| 5 | Pull requests through 2026-12-08 | Runs still report `listen EPERM` as a baseline failure, so the reviewer or CI must run the tests. | **Read in the pull request** ([#1651 fix(claude-code): deny wakeup and cron tools in headless Runs](https://github.com/audio-dog/cogwork/pull/1658), [#1554 fix(engine): decide each simple command of a bash line against the deny rules](https://github.com/audio-dog/cogwork/pull/1660)). That the block is still there is **inference** from those reports and from the source search in timeline part 2. |

## Chain 8: Harness change (2026-11-12 to 2026-11-19)

| Step | Item | What happened | Evidence for the link |
|---|---|---|---|
| 1 | [#883 Supply Run Plan Skills through withSkills on Claude Code, Codex, and the API-key runtime](https://github.com/audio-dog/cogwork/pull/959) | The Run Plan rejects an Operation when the Harness cannot project a required Skill. | Start of the chain. |
| 2 | [Cursor Runs park because the Cursor Harness does not project Skills or Tools](https://github.com/audio-dog/cogwork/issues/985) | Each Cursor Operation with a Skill parked. | **Read in the issue**: the rejection began with the pull request of step 1. |
| 3 | [A follow-up Run does not get its pull request's checks in Work Context, so it cannot see why it started](https://github.com/audio-dog/cogwork/issues/1037) | "Since 2026-11-18, follow-up Runs use the Claude Code Harness." | **Read in the issue**. That step 2 caused the move is **inference**. |
| 4 | [A follow-up cannot install the dependencies that a base merge brings in, so it parks](https://github.com/audio-dog/cogwork/issues/1030), [Agent commits fail in the Run sandbox because prek cannot write ~/.cache/prek/prek.log](https://github.com/audio-dog/cogwork/issues/1031), [A follow-up Run does not get its pull request's checks in Work Context, so it cannot see why it started](https://github.com/audio-dog/cogwork/issues/1037) | Three sandbox breaks were filed on 2026-11-19. With Cursor, `gh` "worked in each of them". | **Read in the issue**. The earlier note counts 44 Cursor Runs with no sandbox block. |
