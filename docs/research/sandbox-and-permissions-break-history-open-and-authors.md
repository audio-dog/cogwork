# Break history: open issues, and who wrote the policy

Part of [Sandbox and permissions: break history](sandbox-and-permissions-break-history.md).

## Open issues about a restriction on 2026-12-09

**Ran**: `gh issue list --repo audio-dog/cogwork --state open --limit 200 --json number,title,labels,createdAt`. It gave 57 open issues. The table has each one that is about a restriction on an agent or on Worktree setup. The selection is **inference** from the titles and the bodies.

| Issue | Created | Label | What it asks |
|---|---|---|---|
| [Prove a shell push authenticates inside a stacked Run, and deny the `:<branch>` deletion refspec](https://github.com/audio-dog/cogwork/issues/1673) | 12-08 | ready-for-human | Prove that a shell `git push` can authenticate in the Harness sandbox, and stop a push that deletes a branch. |
| [Deny rules miss commands with a newline or extra whitespace, and published Workflows skip the anchored-deny-rule check](https://github.com/audio-dog/cogwork/issues/1667) | 12-08 | ready-for-human | Make deny rules hold for a command with a newline or extra whitespace, and check published Workflow revisions for anchored rules. |
| [Deny RemoteTrigger and check Monitor idle in headless Claude Code Runs](https://github.com/audio-dog/cogwork/issues/1659) | 12-08 | ready-for-human | Deny the `RemoteTrigger` Tool, and find out whether `Monitor` or a background `Bash` keeps a Run open. |
| [Confine the harness Run cache directory removal, and run the Seatbelt sandbox tests on macOS in CI](https://github.com/audio-dog/cogwork/issues/1607) | 12-05 | ready-for-human | Remove the Run cache directory with a confined delete, and run the Seatbelt tests on macOS in CI. |
| [Worktree setup sandbox: decide its read and network policy](https://github.com/audio-dog/cogwork/issues/1595) | 12-05 | ready-for-human | Decide what Worktree setup can read and which hosts it can reach. |
| [Sandbox hides processes, so a slow build and a hung build are indistinguishable — agents burn turns polling](https://github.com/audio-dog/cogwork/issues/1574) | 12-04 | ready-for-human | Let the agent see whether its own build is slow or hung, because the sandbox hides processes. |
| [Sandbox read-deny on \*\*/.env.\* makes git report phantom deletions, breaking pre-commit --from-ref and any git op that stashes](https://github.com/audio-dog/cogwork/issues/1573) | 12-04 | ready-for-human | Stop the read deny on `.env` files from making git report deletions. |
| [structured-output enforcement fires while a mandated gate step is still running, forcing a premature stuck](https://github.com/audio-dog/cogwork/issues/1572) | 12-04 | bug | Do not force the final output while a required step still runs. It is at the edge of this subject: the one fix attempt was a Harness flag. |
| [Grill: what an agent may do, and what the person sees and controls](https://github.com/audio-dog/cogwork/issues/1524) | 12-03 | wayfinder:grilling | Decide what an agent can do. The third comment asks whether to drop the Worktree setup sandbox, keep it with wider write roots, or use an isolating provider. |

One more open issue has numbers for this subject, but it asks for no change to a restriction: [Research: Work items that waited with no Run, and what a person saw](https://github.com/audio-dog/cogwork/issues/1680). It reports 72 Parks in 14 days. 31 are `Exhausted`, and of those, 9 are a pnpm store lock in the sandbox and 8 are a pnpm version failure (**read in the issue**).

## Who wrote the policy

### What the record can show

| Sign | What it shows | Source |
|---|---|---|
| The pull request body ends with `<!-- cogwork:write key=…operation… -->` | The engine wrote the body for an Operation of a Run. | **Read in source**: the engine's write marker, `packages/engine/src/github/host.test.ts` at `18e512be7`. |
| The head branch is the issue number (for example `1578`), and the body has "## Work item" and "Merge Danger" | The same. Each pull request with the marker has this form. | **Ran**: `jq` on `gh pr view <n> --json body,headRefName` for 43 pull requests. |
| The head branch is a name such as `fix/setup-sandbox-pnpm-locks`, and the body has no marker | A person-driven session (a person, or a person with an agent in an editor). | **Inference**. |

### What the record cannot show

- Each pull request and each issue has the author `taylorfsteele`. A Run uses the person's token.
- Each commit in the policy files has the author and committer `taylorfsteele` and no trailer (**ran**: `git log -1 --format='%an %cn %(trailers)' <sha>` for 15 commits). The commit record cannot separate a Run from a person.
- A person-driven session can use an agent. The record does not show that, except for `Co-authored-by` trailers in other commits (107 in the last 30 days, **ran**: `git log --since=2026-11-09 --format='%(trailers:only)' 18e512be7`).
- A person starts each Run with a label, and a person merges each pull request. The record does not show how much of a Run's brief the person wrote. The triage proposal on each issue is a comment from a Triage Run.

### Count: pull requests from 2026-11-19 that changed a restriction

| Kind | Merged | Closed, not merged | Total |
|---|---|---|---|
| Made by a Run (marker) | 24 | 3 | 27 |
| Person-driven (no marker) | 3 | 1 | 4 |
| Total | 27 | 4 | 31 |

**Ran**: the marker check on each pull request below. Which pull requests "changed a restriction" is **inference**.

| Kind | Pull requests |
|---|---|
| Run, merged (24) | [#1030 feat(engine): add a worktree-setup engine tool so a Run can install outside the sandbox](https://github.com/audio-dog/cogwork/pull/1035), [1037 fix(engine): freeze pull request facts in follow-up Work Context](https://github.com/audio-dog/cogwork/pull/1041), [#1209 State command rules and Connection grants on each Workflow Operation](https://github.com/audio-dog/cogwork/pull/1224), [#1211 feat(engine): resolve each Run's access from its Operation and Workspace](https://github.com/audio-dog/cogwork/pull/1244), [#1212 feat(claude-code): render Run access into Claude Code native settings](https://github.com/audio-dog/cogwork/pull/1256), [#1214 test(cursor-acp): prove GH_TOKEN reaches Cursor only from a github grant](https://github.com/audio-dog/cogwork/pull/1257), [1213: fix(codex-cli): give Codex network and GH_TOKEN only with a GitHub grant, and run read-only Runs read-only](https://github.com/audio-dog/cogwork/pull/1259), [#1215 docs(engine): let full Runs act on GitHub with the Connection token (ADR 0019)](https://github.com/audio-dog/cogwork/pull/1261), [#1301 fix(cli): run worktree setup without engine-set CI=true](https://github.com/audio-dog/cogwork/pull/1303), [#1307 fix(engine): give each Run its own XDG cache directory](https://github.com/audio-dog/cogwork/pull/1316), [#1320 fix(claude-code): allow claude.ai connector read tools in read-only Runs](https://github.com/audio-dog/cogwork/pull/1321), [#1329 feat(engine): reach Plugin MCP servers through an engine-owned Tool gate](https://github.com/audio-dog/cogwork/pull/1362), [#1341 fix(claude-code): load only Run Plan MCP servers in Claude Code Runs](https://github.com/audio-dog/cogwork/pull/1470), [#1549 fix(engine): deny gh api ref writes and pushes behind git global options](https://github.com/audio-dog/cogwork/pull/1553), [#1580 fix(cli): accept dot-dot names inside the worktree and stop retrying deterministic setup failures](https://github.com/audio-dog/cogwork/pull/1581), [#1571 Decline a writable Run whose Workspace has undeclared Worktree setup](https://github.com/audio-dog/cogwork/pull/1600), [#1602 feat(desktop,contracts): declare No setup needed in Worktree settings and flag undeclared Worktree setup](https://github.com/audio-dog/cogwork/pull/1603), [#1578 fix(cli): run Worktree setup inside an engine-owned Seatbelt sandbox](https://github.com/audio-dog/cogwork/pull/1604), [#1605 fix(cli): deny the daemon socket and scope TMPDIR in the Worktree setup sandbox](https://github.com/audio-dog/cogwork/pull/1606), [#1655 docs(claude-code): correct how Claude Code matches native deny rules](https://github.com/audio-dog/cogwork/pull/1656), [#1651 fix(claude-code): deny wakeup and cron tools in headless Runs](https://github.com/audio-dog/cogwork/pull/1658), [#1554 fix(engine): decide each simple command of a bash line against the deny rules](https://github.com/audio-dog/cogwork/pull/1660), [#1661 feat(contracts): reject an Operation deny rule that cannot match mid-command](https://github.com/audio-dog/cogwork/pull/1666), [#1626 Stacked Runs push their own branch as ADR 0045 permits](https://github.com/audio-dog/cogwork/pull/1672) |
| Run, closed (3) | [#1572 fix(claude-code): keep a Run's subagents in the foreground](https://github.com/audio-dog/cogwork/pull/1576), [#1571 fix(engine): offer worktree-setup to every writable Run and report unconfigured setup](https://github.com/audio-dog/cogwork/pull/1577), [#1578 fix(cli): keep Worktree setup links inside the Run's worktree](https://github.com/audio-dog/cogwork/pull/1579) |
| Person, merged (3) | [build: check commit subjects with prek's built-in require-pattern hook](https://github.com/audio-dog/cogwork/pull/1255), [feat(claude-code): run Claude Code through Ramp Router as the claude-ramp-router Harness](https://github.com/audio-dog/cogwork/pull/1628), [fix(cli): let Worktree setup write pnpm 12's lock directories](https://github.com/audio-dog/cogwork/pull/1653) |
| Person, closed (1) | [fix(cli): point pnpm's store, cache, state, and home into the worktree for setup](https://github.com/audio-dog/cogwork/pull/1627) |

### What the two kinds did

| Fact | Source |
|---|---|
| The Worktree setup sandbox (the one sandbox that Cogwork wrote) came from two Runs: its file has five commits, four from the Runs of 2026-12-05 and one from the person-driven fix of 2026-12-07. | **Ran**: `git log --follow --format='%cs %h %s' 18e512be7 -- apps/cli/src/platform-setup-sandbox.ts`; **read in the pull request**. |
| The two fixes for the breaks of 2026-12-07 were person-driven: one closed, one merged. | **Read in the pull request**. |
| The Run that wrote the setup sandbox chose to give no pnpm grant, against its brief. | **Read in the pull request**: "This departs from the brief." |
| The Run that wrote the cache directory added a write grant that its brief did not expect. | **Read in the pull request** ("Deviation 1"). |
| Of 20 restriction issues created from 2026-12-03 to 2026-12-08, 10 have the engine's marker in the body. A Run filed each of them as a follow-up from a review. | **Ran**: `jq` on the issue bodies; the set of 20 is **inference**. |
| The three Run-made pull requests that closed without a merge were each stopped by the maintainer or replaced by a second proposal. | **Read in the pull request**. |
