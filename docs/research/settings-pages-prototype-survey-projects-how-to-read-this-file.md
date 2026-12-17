## How to read this file

- **Source.** t3code at `.repos/t3code`. Each row and each quoted word was read in source. Nothing was run.
- **Path prefixes.** `S/` = `apps/web/src/components/settings/`. `C/` = `apps/web/src/components/`. `K/` = `packages/contracts/src/`.
- **Row title.** Most titles come from the search list `S/settingsSearch.ts`. The row uses them through `setting("<id>")`.
- **Project can override.** "yes" = the key is in `PROJECT_SCOPED_SERVER_SETTING_KEYS` (`K/settings.ts:1249-1279`). "file" = the key is also in `PROJECT_FILE_BACKED_SETTINGS` (`K/t3ProjectFile.ts:159-162`), so `t3.json` can set it.
- **Feature ID.** A row of the feature decisions (branch `research/feature-inventory`).
- **Proposal.** In gives Add. Later gives Defer. Never and Out give Reject.
- **Reset.** Most rows show a reset button when the value is not the default. The table does not repeat it.
- **Mixed.** t3code shows "Mixed" when many environments have different values. Cogwork has one machine, so this state does not apply. The table leaves it out.
- **Template.** `${{ x }}` in a quote is a variable of the t3code text.

Navigation, read in `S/settingsSearch.ts:144-181`: group "Agents" has Threads. Group "Code" has Projects, Source control & issues, Worktrees. Group "Connections" has Secrets. The last group (heading "More", hidden) has Maintenance, Labs, About, Archive.

---

