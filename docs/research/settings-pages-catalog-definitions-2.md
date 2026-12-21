# Settings pages catalog: definitions, part 2

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file continues `settings-pages-catalog-definitions.md`, which explains the columns.

## Projects (8)

| Key                                            | Page › Section          | Title                            | Control (kind; options; unit; range) | Default | Scope                        |
| ---------------------------------------------- | ----------------------- | -------------------------------- | ------------------------------------ | ------- | ---------------------------- |
| `repository..repos/t3code.ignored`             | Projects › Repositories | Ignore .repos/t3code             | switch                               | `false` | machine+Project+Project file |
| `repository.vendor/sdk.ignored`                | Projects › Repositories | Ignore vendor/sdk                | switch                               | `false` | machine+Project+Project file |
| `repository.~/sites/design-tokens.ignored`     | Projects › Repositories | Ignore ~/sites/design-tokens     | switch                               | `false` | machine+Project+Project file |
| `repository.~/Documents/cogwork-notes.ignored` | Projects › Repositories | Ignore ~/Documents/cogwork-notes | switch                               | `false` | machine+Project+Project file |
| `repository.services/invoices.ignored`         | Projects › Repositories | Ignore services/invoices         | switch                               | `false` | machine+Project+Project file |
| `repository.~/work/legacy-invoices.ignored`    | Projects › Repositories | Ignore ~/work/legacy-invoices    | switch                               | `false` | machine+Project+Project file |
| `repository.~/sites/cogwork-site.ignored`      | Projects › Repositories | Ignore ~/sites/cogwork-site      | switch                               | `false` | machine+Project+Project file |
| `repository.~/work/billing-web.ignored`        | Projects › Repositories | Ignore ~/work/billing-web        | switch                               | `false` | machine+Project+Project file |

## Source control & issues (6)

| Key                                        | Page › Section                                    | Title                                       | Control (kind; options; unit; range)                                                                                                                                                                                                                  | Default        | Scope                        |
| ------------------------------------------ | ------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ---------------------------- |
| `sourceControl.autoPull`                   | Source control & issues › Repositories            | Automatically pull                          | switch                                                                                                                                                                                                                                                | `false`        | machine+Project+Project file |
| `sourceControl.gitFetchIntervalSeconds`    | Source control & issues › Repositories            | Git fetch interval                          | number + on/off switch; unit "seconds"; 5 to 3600; 30 when turned on; `null` = off                                                                                                                                                                    | `30`           | machine                      |
| `sourceControl.writingStyle`               | Source control & issues › Commits & pull requests | Commit and pull request writing             | select; `repository` "Repository conventions", `conventional` "Conventional Commits", `custom` "Custom instructions"                                                                                                                                  | `"repository"` | machine+Project+Project file |
| `sourceControl.writingInstructions`        | Source control & issues › Commits & pull requests | Custom commit and pull request instructions | text; placeholder "Keep commit subjects under 60 characters. Keep pull request descriptions short and plain."                                                                                                                                         | `""`           | machine+Project+Project file |
| `sourceControl.followPullRequestTemplates` | Source control & issues › Commits & pull requests | Follow pull request templates               | switch                                                                                                                                                                                                                                                | `true`         | machine+Project+Project file |
| `sourceControl.writerModel`                | Source control & issues › Commits & pull requests | Source control writer model                 | select; `off` "Off", `claude:opus` "Claude · Opus 5", `claude:sonnet` "Claude · Sonnet 5.5", `claude:haiku` "Claude · Haiku 5", `codex:gpt-6` "Codex · GPT-5.6", `codex:gpt-6-luna` "Codex · GPT-5.6 mini", `cursor:composer` "Cursor · Composer 2.5" | `"off"`        | machine+Project+Project file |

## Worktrees (12)

| Key                                  | Page › Section       | Title                                 | Control (kind; options; unit; range)                                                                                               | Default                 | Scope                        |
| ------------------------------------ | -------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | ---------------------------- |
| `worktrees.location`                 | Worktrees › Creation | Worktree location                     | text; placeholder "Default"                                                                                                        | `""`                    | machine                      |
| `worktrees.startFromRemote`          | Worktrees › Creation | Start from remote                     | switch                                                                                                                             | `true`                  | machine+Project+Project file |
| `worktrees.submodules`               | Worktrees › Creation | Submodules                            | select; `recursive` "Recursive", `top-level` "Top level only", `none` "Skip"                                                       | `"recursive"`           | machine+Project+Project file |
| `worktrees.branchNaming`             | Worktrees › Branches | Worktree branch naming                | select; `static` "Static prefix", `semantic` "Semantic prefix", `custom` "Custom instructions"                                     | `"static"`              | machine+Project+Project file |
| `worktrees.branchPrefix`             | Worktrees › Branches | Branch prefix                         | text; placeholder "No prefix"                                                                                                      | `"cogwork"`             | machine+Project+Project file |
| `worktrees.branchInstructions`       | Worktrees › Branches | Branch naming instructions            | text; placeholder "Use julius/ followed by the issue ID and a short description."                                                  | `""`                    | machine+Project+Project file |
| `worktrees.cleanup.onThreadDelete`   | Worktrees › Cleanup  | Delete worktrees with deleted threads | switch                                                                                                                             | `false`                 | machine+Project              |
| `worktrees.cleanup.onMerge`          | Worktrees › Cleanup  | Delete merged or closed worktrees     | switch                                                                                                                             | `true`                  | machine+Project              |
| `worktrees.cleanup.afterDays`        | Worktrees › Cleanup  | Delete inactive worktrees             | number + on/off switch; unit "days"; 1 to 3650; 30 when turned on; `null` = off                                                    | `30`                    | machine+Project              |
| `worktrees.cleanup.settledAfterDays` | Worktrees › Cleanup  | Delete settled worktrees              | number + on/off switch; unit "days"; 0 to 3650; 7 when turned on; `null` = off                                                     | `null`                  | machine+Project              |
| `worktrees.cleanup.unchanged`        | Worktrees › Cleanup  | Delete unchanged worktrees            | switch                                                                                                                             | `false`                 | machine+Project              |
| `worktrees.cleanup.keepWhen`         | Worktrees › Cleanup  | Keep worktrees with local changes     | select; `any-local-files` "Any local files", `uncommitted-changes` "Uncommitted changes", `tracked-changes` "Edited tracked files" | `"uncommitted-changes"` | machine+Project              |

## How the table was made

The script is not in the repository. It was at `/tmp/1739-defs/print.mts`, and it ran from `apps/desktop` of the worktree. The audit ran it again on 2026-12-18, after the rejected variants went out of the code: the output was the same, 92 definitions and 92 different keys. The command:

```sh
cd /Users/taylorsteele/sites/cogwork-1739/apps/desktop
node_modules/.bin/tsx /tmp/1739-defs/print.mts > /tmp/1739-defs/out.md
```

It imports `settingDefinitions` from `settings-prototype-definitions.ts` and `settingsPages` from `settings-prototype-pages.ts`. For each page in the order of `settingsPages`, it prints one line for each definition of that page, in the order of the table. The section title comes from the layout of the page. The scope comes from `projectCanOverride` and `projectFileCannotHold`. The script also printed the count: 92 definitions, 92 different keys. Each definition has a section in the layout of its page.

## Settings that the pages hold outside the table

Found with `grep` for key templates, `useState` and `Atom.make` in `settings-prototype-page-*`. The build must make each one a Setting definition, a record or window state: the catalog of the page gives the answer. One answer is settled: the Project actions are a setting, a list (ADR 0069 amends ADR 0062; SP-FR-268). This list only makes sure that no one is forgotten.

Keys with an identity, made in a page file:

| Key form                                  | Made in                                                            | Note                                                                                                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `harnesses.accounts.<accountId>.enabled`  | `accountEnabledKey`, `settings-prototype-page-harnesses-data.ts`   | In the table for the four fixture accounts. The build must make the definition from each Harness account record.                                                            |
| `repository.<path>.ignored`               | `repositoryIgnoredKey`, `settings-prototype-page-projects-data.ts` | In the table for the eight fixture repositories. A repository that a person adds in the prototype has no definition: its switch is in local state (`ignoredWithNoSetting`). |
| `thread.jump.<n>`, `modelPicker.jump.<n>` | `settings-prototype-page-keybindings-data.ts`                      | Ids of App commands, not setting keys.                                                                                                                                      |

Values in local state of a page (not in a Settings file of the prototype):

| Page                    | State                                                                                                                                      | Where                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| Appearance              | The theme mode (`mode`: system, light, dark) and the theme for light and for dark (`owners`)                                               | `-page-appearance-themes.tsx`       |
| Appearance              | The layout of a thread row of the sidebar (`layout`)                                                                                       | `-page-appearance-sidebar-rows.tsx` |
| Appearance              | The items of the thread details card that show (`changed`)                                                                                 | `-page-appearance-interface.tsx`    |
| Threads                 | The snooze presets (`rows`)                                                                                                                | `-page-threads-snooze.tsx`          |
| Keybindings             | The keybinding rules of the person (`rules`)                                                                                               | `-page-keybindings.tsx`             |
| Tools                   | The MCP servers (`servers`) and the on/off value of each server for each level (`enabledValues`)                                           | `-page-tools.tsx`                   |
| Harnesses               | The Harness accounts (`accounts`), with their models, colour and sign-in                                                                   | `-page-harnesses-state.tsx`         |
| Source control & issues | For each GitHub host: on/off and the account (`choices`); the hosts with a saved token (`savedTokenHosts`)                                 | `-page-source-control-hosts.tsx`    |
| Source control & issues | The connection of the issue tracker (`connection`) and the teams for each Project (`bindings`)                                             | `-page-source-control-trackers.tsx` |
| Projects                | The Project records (name, icon), the Project actions for each level, the repositories, the approved text of a worktree command (one atom) | `-page-projects-state.ts`           |
| Worktrees               | The report of the last cleanup (`cleanupReport`)                                                                                           | `-page-worktrees.tsx`               |
| About                   | The `cogwork` command is installed or not (`installed`)                                                                                    | `-page-about.tsx`                   |
| Archive                 | The archived threads (an atom)                                                                                                             | `-page-archive.tsx`                 |

The file names in the last column have the prefix `settings-prototype`.
