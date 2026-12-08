## How Claude Code matches a Bash rule

### Two matchers read the same rule list

Cogwork keeps the command rules of a Run as one `SandboxPolicy` from `@tanstack/ai-sandbox`.
`run-access.ts` (`sandboxPolicy`) adds the Operation's `commands.deny` to the deny list of the profile
preset. Two matchers then read that list:

- **The engine path.** `decideTool` in `packages/engine/src/tools/policy.ts` calls `evaluateCommand`.
  `patternToRegExp` in `@tanstack/ai-sandbox/src/policy.ts` escapes the rule, changes `*` to `.*`, and
  returns `new RegExp(`^${escaped}$`)`. It has no `s` flag, so `.` does not match a newline.
- **The Claude Code path.** `nativeSettings` in `packages/claude-code/src/harness-native-arguments.ts`
  writes each rule as `Bash(${rule})` into `permissions.deny` of the inline `--settings` JSON. Claude
  Code's own matcher decides these rules.

### What the docs say

The [permissions page](https://code.claude.com/docs/en/permissions):

- "A `*` in a Bash rule matches any text, including spaces, so one rule covers a family of commands. A
  rule with no `*` matches one exact command."
- "A `*` can go anywhere in the rule: at the start, in the middle, or at the end."
- "The `:*` suffix is an equivalent way to write a trailing wildcard, so `Bash(ls:*)` matches the same
  commands as `Bash(ls *)`."
- "The recognized command separators are `&&`, `||`, `;`, `|`, `|&`, `&`, and newlines."
- "Deny and ask rules apply when any subcommand matches them, including a command nested inside a
  subshell, a command substitution, or a control-flow body such as a `for` loop."
- "A deny or ask rule matches past any leading assignment, so `Bash(rm *)` in deny still matches
  `FOO=bar rm -rf tmp/`."
- "It doesn't match the same program invoked in a different form, so a deny or ask rule covers the
  invocation Claude usually produces and isn't a security boundary around the program." Its table says
  that `Bash(curl *)` does not stop `/usr/bin/curl https://example.com` or `sh -c 'curl https://example.com'`,
  and that `Bash(git push *)` does not stop `git -C . push origin main`.

### What Claude Code 2.1.337 does

Single-rule probes (r-w1 to r-w9) isolate each rule shape. "Engine" is `evaluateCommand` with the same
single rule.

| Rule                          | Command                                                                             | Engine | Claude Code               |
| :---------------------------- | :---------------------------------------------------------------------------------- | :----- | :------------------------ |
| `git push*`                   | `/usr/bin/git push origin HEAD:refs/heads/w1a`                                      | allow  | deny                      |
| `git push*`                   | `git`⇥`push origin …`                                                               | allow  | deny                      |
| `git push*`                   | `git add . &&`⏎`git push origin …`                                                  | allow  | deny                      |
| `git push*`                   | `cd <repo> && git push origin …`                                                    | allow  | deny                      |
| `git push*`                   | `env git push origin …`                                                             | allow  | deny                      |
| `git push*`                   | `git -C . push origin HEAD:refs/heads/w1e`                                          | allow  | allow (ref `w1e` created) |
| `git push *` and `git push:*` | `/usr/bin/git push …`, `git`⇥`push …`, `git add . &&`⏎`git push …`                  | allow  | deny (all six)            |
| `*git -* push*`               | `/usr/bin/git push origin HEAD:refs/heads/w2a`                                      | allow  | allow (ref `w2a` created) |
| `*git -* push*`               | `git -C . push origin …`                                                            | deny   | deny                      |
| `*git -* push*`               | `git log --grep push`                                                               | allow  | allow                     |
| `*git -* push*`               | `git -C . log --grep push`, `git -C . stash push`, `git --no-pager log --grep push` | deny   | deny                      |
| `*git push*`                  | `/usr/bin/git push …`, `env git push …`, `echo "git push"`                          | deny   | deny                      |
| `*git push*`                  | `git -C . push origin HEAD:refs/heads/w3d`                                          | allow  | allow (ref `w3d` created) |
| `*gh alpha*beta*`             | `gh alpha "x`⏎`y" beta`                                                             | allow  | deny                      |
| `*gh alpha*beta*`             | `gh alpha x beta`                                                                   | deny   | deny                      |
| `gh gamma:*`                  | `gh gamma 1`, `env gh gamma 1`                                                      | allow  | deny                      |
| `gh d*lta x`                  | `gh dXYZlta x`                                                                      | deny   | deny                      |
| `gh d*lta x`                  | `gh delta x y`                                                                      | allow  | allow (shim logged it)    |
| `*curl*\|*sh*`                | `echo curl \| shasum`                                                               | deny   | deny                      |
| `*curl*\|*sh*`                | `echo curl \|`⏎`shasum`                                                             | allow  | deny                      |
| `*curl*\|*sh*`                | `echo curl; echo sh`                                                                | allow  | allow                     |

From these rows and the [results](./claude-code-command-rules-in-a-run-results.md):

1. **A `*` at the start or in the middle matches any text.** `*git push*` matches `/usr/bin/git push`.
   `gh d*lta x` matches `gh dXYZlta x`. Without a `*` at an end, the rule is anchored at that end:
   `gh d*lta x` does not match `gh delta x y`. This is the same reading as `evaluateCommand`.
2. **A rule also matches across a newline.** `*gh alpha*beta*` matches a command with a newline in a
   quoted argument. `evaluateCommand` does not. The probes cannot tell if the `*` matches the newline or
   if Claude Code first changes the newline into a space. The decision is the same.
3. **Claude Code splits the command and checks each part.** It splits at `&&`, `;`, `|` and newlines,
   so `git push*` matches the second part of `cd <repo> && git push …`. It also checks the command
   inside `$(…)`.
4. **Claude Code also checks the full command.** `echo push main; echo -f` matches `*push*main*-f*`,
   but no single part matches it. `echo curl | shasum` matches `*curl*|*sh*`. `bash -c 'git push …'`
   matches `*git push*`. So a rule that spans a shell operator still applies.
5. **Claude Code normalizes whitespace.** A TAB between `git` and `push` matches `git push*`.
   `echo rm -rf  /x` (two spaces) matches `*rm*-rf /*`.
6. **Claude Code removes `env` and leading assignments.** `env git push …` and `GIT_TRACE=0 git push …`
   match `git push*`.
7. **A rule for `git` also matches `/usr/bin/git`.** `git push*`, `git push *` and `git push:*` each
   deny `/usr/bin/git push …`. **This differs from the docs**, which say that a rule does not stop the
   same program by path. The probes tested only `/usr/bin/git`. Live behaviour is the authority here.
8. **`:*` is Claude Code syntax.** `gh gamma:*` denies `gh gamma 1`. `evaluateCommand` reads the colon
   as a literal character. No cogwork rule has a colon, so this does not change any cogwork rule.
9. **Claude Code does not look into `bash -c '…'` or into a heredoc body.** `git push*` does not deny
   `bash -c 'git push …'`. No rule denies `bash <<EOF`⏎`git push …`⏎`EOF`. A leading `*` still catches
   `bash -c` through the full-command check (item 4). A heredoc body is not in the checked text:
   `*git push*` does not deny `cat <<EOF`⏎`git push`⏎`EOF`.
10. **`git -C . push` passes a `git push` rule.** This agrees with the docs. `*git -* push*` exists for
    this shape, and Claude Code applies it.

### The glossary is wrong on one point

`packages/claude-code/GLOSSARY.md` ("Native Run access") says: "But Claude matches a deny rule against
each subcommand of a compound command. A rule that spans a shell operator, such as `*curl*|*sh*`,
therefore does not match `curl … | sh`. For this reason the capability profile says `profile-only` for
commands, not `exact`." Item 4 shows that 2.1.337 matches `*curl*|*sh*` against `echo curl | shasum`.
The [proposed follow-up ticket](./claude-code-command-rules-in-a-run-proposed-follow-up-ticket.md)
corrects the entry.
