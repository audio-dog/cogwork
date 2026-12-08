## Proposed follow-up ticket

No code change is necessary on the Claude Code path. One documentation fault stays: the glossary gives a
wrong reason for `policyFidelity.commands: "profile-only"`, and that reason started #1652. This ticket
corrects it. After it is filed, close #1652.

**Title:** Correct the Claude Code glossary on how Claude Code applies the command rules

**Labels:** `ready-for-agent`

**Body:**

> Follow-up from #1652. The research note is
> `docs/research/claude-code-command-rules-in-a-run.md`.
>
> ## Problem
>
> The entry **Native Run access** in `packages/claude-code/GLOSSARY.md` says:
>
> > Its `*` matches any text, as the engine's `*` does. But Claude matches a deny rule against each
> > subcommand of a compound command. A rule that spans a shell operator, such as `*curl*|*sh*`,
> > therefore does not match `curl … | sh`. For this reason the capability profile says `profile-only`
> > for commands, not `exact`.
>
> Claude Code 2.1.337 does not do this. It also matches a deny rule against the full command, so
> `*curl*|*sh*` denies `echo curl | shasum`. The live probes in the research note show more facts that
> the entry does not give:
>
> - Claude Code's own matcher decides each Bash command. `approval_prompt` and `evaluateCommand` do not,
>   because a `full` Run starts Claude Code in `bypassPermissions` mode.
> - The native rules deny each command that #1554 lists, also on the non-stacked `full` rule list.
>
> An agent that reads the entry can think that the Claude Code path needs the #1554 fix, a rule
> translation, or the prompt tool. It needs none of them.
>
> ## To do
>
> 1. In the entry **Native Run access** in `packages/claude-code/GLOSSARY.md`, replace the four sentences
>    quoted above with this text:
>
>    > Claude Code's own matcher decides these rules; `evaluateCommand` does not. Claude Code 2.1.337
>    > splits a command at `&&`, `||`, `;`, `|` and newlines. It checks each part and the full command.
>    > It changes a run of whitespace into one space, removes `env` and leading variable assignments,
>    > and checks the command inside `$(…)`. A `*` matches any text, also text with a newline. A rule for `git`
>    > also matches `/usr/bin/git`. A `git push` rule does not match `git -C . push`; the rule
>    > `*git -* push*` exists for that form. Thus the native rules deny each command that #1554 lists, also
>    > `curl … |` + newline + `sh`. Claude Code does not look into `bash -c '…'` or into a heredoc that
>    > goes to a shell, but a rule that starts with `*` still matches `bash -c '…'` through the full
>    > command. Claude Code denies more command forms than the engine does, so the two decisions are not
>    > the same. For this reason the capability profile says `profile-only` for commands, not `exact`. A
>    > `full` Run starts Claude Code in `bypassPermissions` mode, so Claude Code never calls the
>    > `approval_prompt` tool of `@tanstack/ai-claude-code` for a Bash command, and it checks the deny
>    > rules before that tool in every mode. See
>    > [the research note](../../docs/research/claude-code-command-rules-in-a-run.md).
>
> 2. Keep the rest of the entry and its `_Avoid_` line.
>
> ## Out of scope
>
> - Any change to `harness-native-arguments.ts`, `harness.ts`, `policyFidelity`, or the TanStack
>   adapters. The research note recommends the native projection as it is.
> - A translation of the rules into Claude Code syntax. No cogwork rule uses Claude-only syntax (a
>   trailing `:*`).
> - `bash -c`, a heredoc into a shell, and `eval`. The rules are guardrails (engine ADR 0019), and
>   #1554 puts these shapes out of scope too.
> - A live test of Claude Code's matcher in CI. It needs the Claude Code binary and the macOS Seatbelt
>   Sandbox. The research note keeps a probe kit that a person runs after a Claude Code upgrade.
> - The `Out of scope` line of #1554 that names #1652. A person updates it when #1652 closes.
>
> ## Acceptance criteria
>
> - [ ] The entry **Native Run access** no longer says that Claude Code matches a deny rule only against
>       each subcommand, and no longer says that `*curl*|*sh*` does not match `curl … | sh`.
> - [ ] The new text agrees with each of these Claude Code 2.1.337 decisions from the research note:
>   - `echo curl | shasum` under `*curl*|*sh*`: deny
>   - `git add . &&` + newline + `git push origin b` under `git push*`: deny
>   - `git` + TAB + `push origin b` under `git push*`: deny
>   - `/usr/bin/git push origin b` under `git push*`: deny
>   - `git -C . push origin b` under `git push*`: allow; under `*git -* push*`: deny
>   - `bash -c 'git push origin b'` under `git push*`: allow; under `*git push*`: deny
> - [ ] The entry says that a `full` Run never calls `approval_prompt` for Bash, because the Run starts
>       Claude Code in `bypassPermissions`.
> - [ ] The entry keeps `profile-only` for commands, and gives the new reason: Claude Code denies more
>       command forms than the engine does.
> - [ ] The entry links `docs/research/claude-code-command-rules-in-a-run.md`, and the link resolves from
>       `packages/claude-code/GLOSSARY.md`.
> - [ ] No file other than `packages/claude-code/GLOSSARY.md` changes.
