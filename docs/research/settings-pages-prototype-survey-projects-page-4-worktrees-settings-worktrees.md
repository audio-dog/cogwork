## Page 4: Worktrees (`/settings/worktrees`)

Panel: `WorktreesSettingsPanel`, `S/WorktreesSettings.tsx:57-81`.

### Section "Creation" (id `worktree-creation`)

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Worktree location | Folder where new worktrees are created, on any drive, such as D:\worktrees or ~/worktrees. Existing worktrees stay where they are. Leave empty to use the T3 home folder. | Text input. Placeholder "Default". Default: empty. | `worktreesDirectory` | no | GI-08 | In | Add | `S/StorageSettings.tsx:56-116`, `K/settings.ts:1465` |
| Start from remote | Uses the latest commit of the base branch's tracked remote branch, even if its name differs. Otherwise uses the same-named branch on origin. Uses your local branch if that remote branch is missing. | Switch (aria label "Start new worktrees from remote by default"). Default: on. | `newWorktreesStartFromOrigin` | yes | GI-16 | In | Add | `S/WorktreesSettings.tsx:19-55`, `K/settings.ts:1641` |
| Submodules (in "Advanced") | Machine: "How new worktrees populate git submodules. Projects and their t3.json can override it." Project: "How new worktrees in this project populate git submodules." | Select: "Recursive", "Top level only", "Skip". Default: not set, which gives Recursive. | `worktreeSubmodules` | yes, file | GI-08 | In | Add | `S/ProjectDefaultsSettings.tsx:557-619`, `C/BranchToolbar.logic.ts:127-131`, `K/t3ProjectFile.ts:161` |

- Conditional row: "Worktree location" does not show when a Project is selected (`S/WorktreesSettings.tsx:69`).
- A fold "Advanced" holds "Submodules".
- Cogwork change: GC-10. The default location is in the Data folder: `worktrees/<name of the Project folder>/<name from the branch>`. The setting gives a different location. The text "the T3 home folder" changes.
- Cogwork change: PF-05. The Project file can hold the submodule mode. It can also hold the sparse pattern file, which has no row on this page in t3code.
- Not on this page: fast worktree checkout. It is a Labs switch (GI-08 note: Later).

### Section "Branches" (id `worktree-branches`)

Component: `BranchNamingSettings`, `S/BranchNamingSettings.tsx:23-171`.

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Worktree branch naming | Choose how new worktree branches are named from your first message. Status line for "Semantic prefix": "The model chooses a prefix that describes the work, such as feat/add-search, fix/login-timeout, or refactor/auth." | Select: "Static prefix", "Semantic prefix", "Custom instructions". Default: Static prefix. | `branchNamingMode` | yes | GI-04 | In | Add | `S/BranchNamingSettings.tsx:17-86`, `K/settings.ts:1666` |
| Branch prefix | For example, t3 or t3/ produces t3/add-search. Leave empty for no prefix. | Text input. Placeholder "No prefix". Default: `t3`. | `branchNamePrefix` | yes | GI-04 | In | Add | `S/BranchNamingSettings.tsx:87-126`, `K/settings.ts:1669` |
| Branch naming instructions | Appended to the naming prompt. The model returns the complete branch name; no prefix or suffix is added. | Text area. Placeholder: "Use julius/ followed by the issue ID and a short description." Default: empty. | `branchNameInstructions` | yes | GI-04 | In | Add | `S/BranchNamingSettings.tsx:127-170`, `K/settings.ts:1670` |

- Conditional rows: "Branch prefix" shows only for "Static prefix". "Branch naming instructions" shows only for "Custom instructions".
- The search item "Worktree branch naming" needs an environment (`environmentOnly`).
- Cogwork change: the default prefix `t3` and the examples (`t3/add-search`, `julius/`) need Cogwork words. No decision gives the Cogwork default.

### Section "Cleanup" (id `storage-worktrees`)

Component: `WorktreeCleanupSection`, `S/StorageSettings.tsx:627-892`.

| Row title | Description | Control | t3code setting key | Project can override | Feature ID | Answer | Proposal | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Automatic worktree cleanup | Off: "Keep this project's worktrees until you delete them manually." Custom: "Use these rules for this project." Inherit: "Use each machine's worktree cleanup settings." | Select: "Inherit", "Off", "Custom". Default: Inherit. | `worktreeCleanup.mode` | this row is the override | GI-09 | In | Add | `S/StorageSettings.tsx:691-739`, `K/settings.ts:1241-1246` |
| Delete worktrees with deleted threads | Remove unused worktrees when active or archived threads are deleted. Worktrees with local changes are kept. | Switch. Default: off. | `storageCleanup.worktreeOnDelete`. For a Project: `worktreeCleanup.rules.worktreeOnDelete`. | yes | GI-09 | In | Add | `S/StorageSettings.tsx:742-755`, `K/settings.ts:1424` |
| Delete merged worktrees | Remove worktrees whose pull request is merged and whose commits are included in the default branch. | Switch. Default: off. | `storageCleanup.worktreeOnMerge` | yes | GI-09 | In | Add | `S/StorageSettings.tsx:756-769`, `K/settings.ts:1423` |
| Delete inactive worktrees | Remove worktrees after their threads have been inactive for this many days. Branches and thread history are kept. | Switch with a number field for days. When off, the text "Off". Default: off (null). Range: 1 to 3650. | `storageCleanup.worktreeAfterDays` | yes | GI-09 | In | Add | `S/StorageSettings.tsx:770-785`, `:118-299`, `K/settings.ts:1213-1215`, `:1419` |
| Delete settled worktrees (in "Advanced") | Remove worktrees this many days after their thread settles. Set 0 days to remove them at the next cleanup. Branches and thread history are kept. | Switch with a number field for days. Default: off (null). Range: 0 to 3650. | `storageCleanup.worktreeSettledAfterDays` | yes | GI-09 | In | Add | `S/StorageSettings.tsx:796-820`, `K/settings.ts:1216-1218`, `:1420` |
| Delete unchanged worktrees (in "Advanced") | Remove worktrees with no commits beyond the default branch. | Switch. Default: off. | `storageCleanup.worktreeUnchanged` | yes | GI-09 | In | Add | `S/StorageSettings.tsx:821-834`, `K/settings.ts:1425` |
| Keep worktrees with local changes (in "Advanced") | The description follows the value. Any local files: "Includes ignored files, except node_modules." Edited tracked files: "Deletes untracked and ignored files, including .env." Uncommitted changes: "Keeps edits and untracked files. Deletes ignored files, including .env." | Select: "Any local files", "Uncommitted changes", "Edited tracked files". Default: Uncommitted changes. | `storageCleanup.worktreeKeepWhen` | yes | GI-09 | In | Add | `S/StorageSettings.tsx:839-886`, `:301-305`, `K/settings.ts:1416` |

- Conditional row: "Automatic worktree cleanup" shows only when a Project is selected. For a Project, the rule rows show only for "Custom".
- Conditional rows: "Delete settled worktrees" and "Keep worktrees with local changes" each need a server capability.
- A fold "Advanced" holds the last three rows.
- Notices in place of the rows: "Update the selected machines to configure project worktree cleanup.", "Update the selected environments to use storage cleanup, or choose a machine that supports it." Remote: Out.
- The row "Delete now" and the row "Last run" are on the Maintenance page (section "Cleanup", id `storage-cleanup`), not here.
- Cogwork change: GC-31. Cleanup is on by default with two rules: the pull request is merged or closed, and inactive for 30 days. In t3code each rule is off. The "merged" rule of t3code does not name a closed pull request.
- Cogwork change: GC-31, PF-06. A Project can override each rule and each number. The override is in the app only: the Project file cannot hold it.
- Cogwork change: GC-30. "Delete worktrees with deleted threads" removes a safe folder with no prompt. When it is off, a prompt asks "Delete the worktree too?" for the last thread of a worktree folder.
- Cogwork change: GC-32. A folder with changes that are not committed stays (this setting). A folder with an active turn, Run or terminal stays. Cogwork never deletes a branch.
- Cogwork change: GC-33. The cleanup rules for Scratch folders are settings that are off by default. This page of t3code has no row for a Scratch folder.

---
