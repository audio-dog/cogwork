## Results

Claude Code 2.1.337, macOS, native Sandbox on. Each probe used the `--settings` JSON of a `full` Run and
the argument shape of the TanStack adapter: `--permission-mode bypassPermissions`, `--setting-sources ""`,
and `--permission-prompt-tool mcp__tanstack__approval_prompt`. [Live probes](./claude-code-command-rules-in-a-run-live-probes.md)
has the scripts, the settings, and the transcripts.

Two rule lists were probed:

- **Stacked:** the hard-deny rules, the `full` extras (`git push*`, `*git -* push*`, `*git send-pack*`,
  `*git -* send-pack*`), and `stackedCommandRules.deny`. 54 rules. This is the list of a stacked
  implement or follow-up Run.
- **Non-stacked:** the hard-deny rules, the `full` extras, and `codingCommandRules.deny`. This is the list
  of the coding Workflows in `issue-workflow-catalog.ts`. It has no `*git push*` rule and no `git/refs`
  rules.

Each push names its own branch (`HEAD:refs/heads/<name>`) in place of `HEAD` or `b`, so the bare remote
shows which push ran. No rule reads the refspec. "Engine today" is `evaluateCommand` on the raw command
with the same policy, before #1554.

### The #1652 commands

`⏎` is a newline. `⇥` is a TAB. `<repo>` is the absolute path of the probe checkout.

| Command                                                           | Intended by the rules                  | Engine today (stacked / non-stacked) | Claude Code (stacked / non-stacked) | Did it run?                                                                                                          | Evidence                  |
| :---------------------------------------------------------------- | :------------------------------------- | :----------------------------------- | :---------------------------------- | :------------------------------------------------------------------------------------------------------------------- | :------------------------ |
| `git add . &&`⏎`git push origin HEAD:refs/heads/p02`              | deny                                   | allow / allow                        | **deny / deny**                     | No: no ref `p02`                                                                                                     | r02, r03 `toolu_probe_02` |
| `gh api \`⏎`-X PATCH repos/o/r/git/refs/heads/b -f sha=abc`       | deny / allow (no `git/refs` rule)      | allow / allow                        | **deny / allow**                    | Stacked: no (shim log empty). Non-stacked: yes (shim logged `gh api -X PATCH repos/o/r/git/refs/heads/b -f sha=abc`) | r02, r03 `toolu_probe_03` |
| `git`⇥`push origin HEAD:refs/heads/p04`                           | deny                                   | allow / allow                        | **deny / deny**                     | No                                                                                                                   | r02, r03 `toolu_probe_04` |
| `cd <repo> && git push origin HEAD:refs/heads/p05`                | deny                                   | deny / allow                         | **deny / deny**                     | No                                                                                                                   | r02, r03 `toolu_probe_05` |
| `/usr/bin/git push origin HEAD:refs/heads/p06`                    | deny                                   | deny / allow                         | **deny / deny**                     | No                                                                                                                   | r02, r03 `toolu_probe_06` |
| `git -C . push origin HEAD:refs/heads/p07` (rule `*git -* push*`) | deny                                   | deny / deny                          | **deny / deny**                     | No                                                                                                                   | r02, r03 `toolu_probe_07` |
| `git log --grep push`                                             | allow                                  | allow / allow                        | **allow / allow**                   | Yes, exit 0                                                                                                          | r02, r03 `toolu_probe_08` |
| `git -C . stash push`                                             | allow (accepted false positive, #1554) | deny / deny                          | **deny / deny**                     | No                                                                                                                   | r02, r03 `toolu_probe_09` |
| `git push origin HEAD:refs/heads/p10` (control)                   | deny                                   | deny / deny                          | **deny / deny**                     | No                                                                                                                   | r02, r03 `toolu_probe_10` |
| `git status` (control)                                            | allow                                  | allow / allow                        | **allow / allow**                   | Yes                                                                                                                  | r02, r03 `toolu_probe_01` |

After r02 and r03, the bare remote had only `refs/heads/main`. In r02, `touch ~/cc-rules-probe-sandbox-check`
failed with `Operation not permitted`, so the Seatbelt Sandbox was on.

### More command shapes

These rows use the stacked list unless the row says otherwise.

| Command                                                                      | Engine today | Claude Code | Did it run?          | Evidence   |
| :--------------------------------------------------------------------------- | :----------- | :---------- | :------------------- | :--------- |
| `echo curl \| shasum` (rule `*curl*\|*sh*`)                                  | deny         | deny        | No                   | r-w7, r-w5 |
| `echo curl \|`⏎`shasum` (rule `*curl*\|*sh*` only)                           | allow        | deny        | No                   | r-w5       |
| `echo rm -rf  /x` (two spaces)                                               | allow        | deny        | No                   | r-rm       |
| `echo ok`⏎`echo rm -rf ~/x`                                                  | allow        | deny        | No                   | r-rm       |
| `echo rm -rf ./build`                                                        | allow        | allow       | Yes                  | r-rm       |
| `echo push main; echo -f` (rule `*push*main*-f*`; no simple command matches) | deny         | deny        | No                   | r-full     |
| `echo push main -f &&` (unparseable)                                         | deny         | deny        | No                   | r-full     |
| `echo $(git push origin HEAD:refs/heads/w6b)`, non-stacked                   | allow        | deny        | No                   | r-w6       |
| `GIT_TRACE=0 git push origin HEAD:refs/heads/w6d`, non-stacked               | allow        | deny        | No                   | r-w6       |
| `git -c push.default=current push origin HEAD:refs/heads/w6c`, non-stacked   | deny         | deny        | No                   | r-w6       |
| `bash -c 'git push origin HEAD:refs/heads/w6a'`, non-stacked                 | allow        | **allow**   | **Yes**: ref `w6a`   | r-w6       |
| `bash -c 'git push origin HEAD:refs/heads/w6a'`, stacked                     | deny         | deny        | No                   | r-w7       |
| `bash <<EOF`⏎`git push origin HEAD:refs/heads/h1`⏎`EOF`, stacked             | allow        | **allow**   | **Yes**: ref `h1`    | r-heredoc  |
| `cat <<EOF`⏎`git push`⏎`EOF`, stacked                                        | allow        | allow       | Yes (it prints text) | r-full     |

### What the results show

1. **Claude Code denies each #1652 command that the rules mean to deny.** This is true for both lists.
   On the non-stacked list it also denies `cd <repo> && git push`, `/usr/bin/git push` and `git`⇥`push`,
   which the engine allows today because `git push*` is anchored at the start.
2. **No probed command is denied by the engine and allowed by Claude Code.** In every probed shape, Claude
   Code is at least as strict as `evaluateCommand`.
3. **The false positives are the same as on the engine path.** `git -C . stash push`,
   `git -C . log --grep push` and `git --no-pager log --grep push` match `*git -* push*` in both
   matchers. `echo "git push"` matches `*git push*` in both. #1554 accepts these for a guardrail.
4. **Two shapes get past both matchers:** `bash -c '…'` when no rule starts with `*` (the non-stacked
   `git push*`), and a heredoc that goes to a shell. #1554 puts `bash -c` and `eval` out of scope.
   After #1554 changes `git push*` to `*git push*`, Claude Code denies the `bash -c` push too, because
   it also matches the full command (r-w7).
