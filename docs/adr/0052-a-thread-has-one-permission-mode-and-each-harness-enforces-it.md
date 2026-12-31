# 0052 — A thread has one Permission mode, and each Harness enforces it

- **Status:** accepted
- **Date:** 2026-12-10
- **Decided in:** [#1689](https://github.com/audio-dog/cogwork/issues/1689), with the maintainer. The
  resolution comment on that ticket has the table of decisions (SP-01 to SP-20), the accepted
  inferences, and the deletion list.
- **Replaces:** ADR [0025](./0025-cursor-declares-only-the-full-profile.md).
- **Amends:** ADRs [0013](./0013-two-settings-families-with-different-scope-sets.md),
  [0042](./0042-an-mcp-server-reaches-a-run-only-through-its-read-tools.md),
  [0045](./0045-the-agent-places-its-pull-request-in-a-stack-with-engine-tools.md) and
  [0047](./0047-an-agent-reads-and-writes-work-item-relations-with-a-tool.md); engine ADRs
  [0010](../../packages/engine/docs/adr/0010-codex-cli-is-an-external-harness.md) and
  [0019](../../packages/engine/docs/adr/0019-full-runs-act-on-github-with-the-connection-token.md).
- **Builds on:** ADR
  [0048](./0048-the-chat-is-the-main-interface-and-the-engine-gives-the-agent-tools.md).
- **Changes:** the glossary terms **Permission profile**, **Policy profile**, **Run access**,
  **Ask-compiles-to-deny** and **Hard-deny rule**. Their entries have a dated note. Each mechanism
  stays on `main` until the build ticket that deletes it closes.
- **Amended by:** ADR
  [0054](./0054-an-mcp-server-gives-all-its-tools-and-a-cogwork-tool-keeps-the-permission-mode.md)
  (2026-12-10). It answers the point "Still open on #1524" below: an MCP server that is on gives all
  its tools, and a Cogwork Tool keeps the Permission mode of its thread.
- **Amended by:** ADR
  [0066](./0066-an-agent-of-a-run-marks-its-comments-and-the-work-context-marks-the-access-of-an-author.md)
  (2026-12-15). The Work context marks the text of a person without write access as data. It does
  not hide that text.
- **Amended by:** ADR
  [0067](./0067-a-worktree-folder-belongs-to-a-branch-and-cogwork-takes-the-checkpoints-with-git.md)
  (2026-12-15). The Tools of Cogwork use the GitHub credential of the machine, as in t3code: a
  token saved in Settings, then a token in the environment of the daemon, then the token of `gh`.
  A Project selects no GitHub Connection. Two Git accounts stay possible, and Cogwork shows no
  warning.
- **Amended by:** ADR
  [0071](./0071-cogwork-gives-a-harness-four-things-and-reads-no-agent-file-of-the-person.md)
  (2026-12-16). The Sandbox policy of TanStack AI does not carry the Permission mode. The Engine
  gives the mode to each adapter as data. Each use of the Permission profile as a key goes, and the
  provider runner goes with its three layers: the Owned tool set gate, Path confinement and the
  Worktree sandbox.
- **On `main` before the rework** (2026-12-28): a `full` Run on Claude Code has no forced native
  sandbox. The other layers of the deletion list stay until their build tickets close. The default
  rule of "Who can start a Run through a Trigger" holds for each GitHub Trigger, and a refused label is
  a warning in the log. A Workflow author cannot change the rule for one Trigger yet.

## Context

The research is
[Sandbox and permissions: Cogwork today, why it breaks, and the t3code model](https://github.com/audio-dog/cogwork/blob/research/sandbox-and-permissions/docs/research/sandbox-and-permissions.md).
Each claim there has a label. In short:

- Cogwork restricts an agent with 24 layers in code and 4 that are only an instruction. Most layers
  apply to only some Harnesses, so `read-only` and `full` mean a different thing on each Harness.
- 11 of the 19 failures from 2026-11-19 name the native sandbox of Claude Code, which Cogwork forces
  on and did not write. Each real tool (pnpm, `gh`, Git hooks, a local socket) needs something that
  no rule lists until a Run fails. Each fix adds a rule or an exception.
- The record has no harmful command that a restriction stopped in 947 Runs
  ([#1517](https://github.com/audio-dog/cogwork/issues/1517)).
- A person cannot approve an action during a Run: an `ask` becomes a deny.
- t3code has no sandbox of its own and no rule about the commands of an agent. Each thread has one
  runtime mode, the default is Full access, and each provider adapter translates the mode to the
  native settings of the provider.

The maintainer's direction: copy the t3code model, and make permissions a feature of the chat.

## Decision

### One Permission mode for each thread

A thread has one **Permission mode**: Supervised, Auto-accept edits, Auto, or Full access. The names
and the meaning are those of t3code. The default for a new thread is Full access. The app has a
default, and a Project can override it (features MO-05 and MO-06).

Each Harness enforces the mode with its own native settings. Cogwork does not emulate a mode. The
mapping is the one of t3code (read in source at `685b2416d7a9`); the build confirms each value on
the installed versions.

| Permission mode   | Claude `permissionMode` | Codex `approvalPolicy` / `sandboxPolicy`               | Cursor auto-review / sandbox |
| ----------------- | ----------------------- | ------------------------------------------------------ | ---------------------------- |
| Supervised        | `default`               | `untrusted` / `readOnly`                               | on / on                      |
| Auto-accept edits | `acceptEdits`           | `on-request` / `workspaceWrite`                        | off / on                     |
| Auto              | `auto`                  | `on-request` and the Codex reviewer / `workspaceWrite` | on / on                      |
| Full access       | `bypassPermissions`     | granular / `dangerFullAccess`                          | off / off                    |

- A turn keeps the mode that it started with. A change applies to the next turn.
- A mode that cannot run shows as not available, with the cause (MO-14). When Claude settings turn
  bypass off, the thread runs with approval checks and shows a notice.
- Cursor below Full access blocks a command and does not ask. The mode picker says so, until the
  approval wait for Cursor is built.
- The mode does not apply to the person's own terminal.

**Permission mode** replaces **Permission profile**. The values `read-only` and `full` go, and no
fifth mode takes the place of `read-only`. A Workflow author has the four modes, Plan mode, and an
instruction.

### Cogwork has no sandbox and no restriction layer of its own

These go: the forced native sandbox of Claude Code, the Worktree setup sandbox, the command deny
rules and the Hard-deny rules, the blocked push URL, the Environment allow list, the network domain
list, the private cache folder for each Run, the rule "an `ask` becomes a deny", and the sandbox text
in the Operating Instructions.

The person's own Harness configuration applies for each Harness, in a chat thread and in a Workflow
Run: settings, permission rules, hooks, MCP servers, and the person's own sandbox setting. One
exception is a copy of t3code: on Codex, the mode replaces the sandbox part of `config.toml`.

The shell of the agent has the environment of the daemon, so `gh` and Git use the person's own
sign-in. Cogwork puts no Connection token in that environment. The `connections` grant of an
Operation and the term **Run access** go. The Tools of Cogwork continue to use the Connection.

### A rule lives in the system that owns the thing

Cogwork holds no rule about what an agent may do. A person who wants a rule puts it in the settings
of the Harness, in the instructions, or in the system that owns the thing: for a branch, that is
the branch protection of GitHub.

- Cogwork has no push rule of its own. An agent pushes with the person's Git sign-in, inside what
  GitHub permits.
- A check inside a Cogwork Tool stays. `publish-pull-request` refuses a pull request that the
  connected account did not open. That is the behaviour of a Tool, not a rule on the agent.

### Worktree setup runs as the person

Worktree setup has no sandbox. The cause of the Worktree decides if it runs, not the mode: it runs
for a person and for a Run that a Trigger starts, and it does not run when an agent below Full
access causes the Worktree. The `worktree-setup` Tool goes, because an agent in Full access runs the
install command itself.

### A Run with no person

- Each agent step of a Workflow stores a Permission mode. With no value, the default of the Project
  applies, then the default of the app. The person sets it in the Workflow editor.
- An agent that writes or changes a Workflow cannot set a mode broader than the mode of its own
  thread. A delegated subagent cannot have more permission than its parent (SA-05).
- An approval request waits. Cogwork adds no timer and no automatic answer. The thread shows "Needs
  approval", a desktop notification fires, and the Workflow Run shows that it needs the person, with
  a link. A Workflow Run does not show success while its thread waits.

### Who can start a Run through a Trigger

A GitHub Trigger starts a Run only when the person who caused the event has write access to the
Repository. This is on by default, and the Workflow author can change it for one Trigger. A Linear
Trigger has no such rule. An event that the rule refuses is visible, with the cause. The Claude Code
action, the Copilot cloud agent and `openai/codex-action` have the same default (read in source and
in docs, 2026-12-10).

This rule is about who starts a Run. It is not a rule about what the agent may do.

## Considered options

- **Keep the forced sandbox and correct each break.** Rejected by **Fix the class, not the
  instance**: each correction covers one tool, and a Run cannot test the sandbox that it changes.
- **Keep the Worktree setup sandbox with wider write roots, or use an isolating TanStack AI
  provider.** Rejected. The setup sandbox protects a boundary that this decision removes, and it had
  11 corrections in four days.
- **A fifth mode for `read-only`.** Rejected: no Harness has it, so Cogwork must emulate it, and each
  Harness then enforces it in a different way. That is the fault of today's profile.
- **A timer on an approval request.** Rejected: it brings back "an `ask` becomes a deny".
- **Keep one mechanism for the push rules of ADR 0045.** Rejected by the maintainer: the patterns
  have gaps, two Harnesses ignore them, and the branch protection of GitHub holds the rule for each
  Harness and for each person.

## Consequences

- **The maintainer accepts this risk.** An agent in Full access can do what the person can, also in
  a Run that a Trigger starts from text that another person wrote. An instruction hidden in content
  is the concern of the Harness vendor. A Cogwork security document must state this in plain words.
- **The lower modes are strict on Codex.** In `workspaceWrite` the network is off and `.git` is
  read-only, so an install, a `gh` call, and a commit each fail first and then ask (read in Codex
  source). A Workflow in such a mode waits often.
- **ADR 0013 changes in one part.** It says that a repository "may never start a process on a
  machine belonging to someone who merely cloned it". With the person's Harness configuration in
  use, a Harness applies the configuration that it finds in the Project folder by its own trust
  rules, as ADR 0023 already accepts for Codex. The offer rule stays for the contributions and the
  settings file of Cogwork (ADRs 0013 and 0050).
- **The push rules of ADR 0045 lose their mechanism in the shell.** Rules 1 to 4 stay as text in the
  instructions of the stacked Workflow templates, and rule 2 stays in the Tools. The option that
  ADR 0045 deferred, "the agent pushes as it wants", is now the answer for the whole product.
- **`read-only` no longer selects the checkout.** Where a Run works (the checkout of the Project, or
  a new Worktree) becomes a separate choice, which
  [#1528](https://github.com/audio-dog/cogwork/issues/1528) decides. A Run in Full access in the
  person's own checkout can change the files that the person works on.
- **Two Git accounts are possible.** A pull request from the shell uses the person's `gh` sign-in,
  and a pull request from a Tool uses the Connection.
- **Still open on [#1524](https://github.com/audio-dog/cogwork/issues/1524):** what an MCP server
  and a Tool may do. The Tool gate reads the Permission profile today, so it needs a new answer.
- **Deletion is part of the build.** The ticket that removes a layer deletes its code, tests,
  contract fields, policy data and glossary terms in the same change, and closes the open issues
  that the layer made.
