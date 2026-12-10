# Feature decisions: Git, diffs, files, terminal, browser, pull requests, issues

Part of the [feature decisions](./feature-decisions.md). The index gives the rules, the answers and
the marks: **(N)** new row from the audit, **(S)** a setting, **(T)** a Tool for the agent, **(+)**
more than t3code has.

## Git, branches, worktrees (GI)

All are In. [Grill: Git in the chat](https://github.com/audio-dog/cogwork/issues/1530) decides how.

| ID | Feature | Answer | Note |
|---|---|---|---|
| GI-01 | Workspace mode for each thread: Local or New worktree | In | |
| GI-02 | Branch picker and base branch picker | In | |
| GI-03 | "New thread on (branch)"; previous worktree shortcut | In | |
| GI-04 | Branch naming rules (S) | In | |
| GI-05 | Git actions: commit, push, open a pull request | In | For each Repository |
| GI-06 | Initialize Git | In | |
| GI-07 | Worktree setup card | In | |
| GI-08 | Worktree settings | In | Fast checkout is Labs: Later |
| GI-09 | Worktree cleanup | In | |
| GI-10 | Custom worktree commands in the settings file | In | Changed to In. Uses the offer rule of PJ-09 |
| GI-11 | Select the Repositories that get a worktree | In | |
| GI-12 | The agent moves its thread into a new worktree (T) | In | Changed to In. `t3_worktree_handoff` |
| GI-13 | Keep the default branch current (S) | In | |
| GI-14 | Branch switch guard | In | |
| GI-15 | Open in an editor | In | |
| GI-16 | Start a worktree from the remote branch (N) | In | |
| GI-17 | Create a branch or check out a pull request in the picker (N) | In | |
| GI-18 | Commit dialog (N) | In | |
| GI-19 | Pull when the branch is behind (N) | In | |
| GI-20 | Default branch guard (N) | In | |
| GI-21 | "Branch changed" banner (N) | In | |
| GI-22 | "Resolve" conflicts of a linked pull request with the agent (N) | In | |
| GI-23 | A worktree that cleanup removed comes back (N) | In | |
| GI-24 | The agent reads its worktree and lists branches (N) (T) | In | |
| GI-25 | Interval for the background Git fetch (N) (S) | In | |

`merge_back` in the old row GI-12 is not a worktree operation. It is TH-43. t3code has no Git stash,
no manual fetch, and no revert of one file.

## Diffs, checkpoints, files (DI)

| ID | Feature | Answer | Note |
|---|---|---|---|
| DI-01 | Diff pane with its sources | In | |
| DI-02 | Diff navigation | In | |
| DI-03 | Diff settings (S) | In | |
| DI-04 | Comments on diff lines and file lines | In | |
| DI-05 | File viewer and editor | In | |
| DI-06 | File browser and quick file picker | In | |
| DI-07a | Views for Markdown, HTML, CSV, TSV, images, PDF | In | |
| DI-07b | Views for ZIP, Office, EPUB, notebooks, fonts | Later | |
| DI-08 | Checkpoint of the files at each turn | In | |
| DI-09 | Edit from here (rewind); "Revert files too" | In | Files: only a worktree thread that no thread shares |
| DI-10 | Rewind across Repositories | In | |
| DI-11 | "Open diff" from the activity log | In | |
| DI-12 | Counts of added and removed lines | In | Not confirmed for each turn in t3code |
| DI-13 | Picker for the ref to compare with (N) | In | |
| DI-14 | Diff toolbar and file header (N) | In | |
| DI-15 | File actions (N) | In | |
| DI-16 | Find in a rendered Markdown file and a PDF (N) | In | |
| DI-17 | More file kinds: media, SQLite, TAR, disk images, protected files (N) | Later | |

## Terminal (TE)

All are In.

| ID | Feature | Answer | Note |
|---|---|---|---|
| TE-01 | Terminal drawer for each thread | In | |
| TE-02 | Scrollback that stays | In | |
| TE-03 | A terminal as a panel tab | In | |
| TE-04 | Terminal text as context | In | |
| TE-05 | Links in the terminal | In | A URL opens the system browser |
| TE-06 | Running dev servers | In | A click opens the system browser |
| TE-07 | Shell selection | In | |
| TE-08 | "Run in terminal" on a code block (N) | In | |
| TE-09 | Confirmation before a terminal closes (N) (S) | In | |
| TE-10 | Running process indicator (N) | In | |
| TE-11 | Terminals and settlement (N) | In | |
| TE-12 | Terminal menu and keys (N) | In | |
| TE-13 | Terminal environment variables (N) | In | |

## Built-in browser (BR)

The area is Later. BR-10, BR-11 and BR-12 are in the timeline table.

| ID | Feature | Answer | Note |
|---|---|---|---|
| BR-01 | Built-in browser tab: address bar, find, zoom | Later | |
| BR-02 | Browser profiles and cookie import | Later | |
| BR-03 | Viewport sizes and appearance | Later | |
| BR-04 | Element picker and annotations | Later | |
| BR-05 | Screen recording | Later | |
| BR-06 | The agent controls the browser (T) | Later | |
| BR-07 | Floating preview | Later | |
| BR-08 | Browser on a remote machine | Out (map) | Remote access |
| BR-09 | Default browser on macOS | Later | |
| BR-13 | Screenshot of a browser tab (N) | Later | |
| BR-14 | Style editor on a picked element (N) | Later | |
| BR-15 | Annotation tools: select, region, draw, erase (N) | Later | |
| BR-16 | Browser tools menu: reload, DevTools, clear cookies and cache (N) | Later | |
| BR-17 | Separate preview window (N) | Later | |
| BR-18 | New-tab page with local servers and recent URLs (N) | Later | |
| BR-19 | Page dialogs, HTTP sign-in, file chooser, downloads (N) | Later | |
| BR-20 | Agent cursor on the page (N) | Later | |
| BR-21 | More browser Tools for the agent (N) (T) | Later | |

BR-22 (HTML preview width) is a setting of BR-10. It is part of ST-26, which is In.

## Pull requests and source control (SC)

Pull request review in the app is out of scope by the map. A person reviews and merges on GitHub.

| ID | Feature | Answer | Note |
|---|---|---|---|
| SC-01a | GitHub as the source control host | In | |
| SC-01b | The other hosts | Later | |
| SC-02 | Open a pull request from a thread (S) | In | |
| SC-03 | Pull requests page | Out (map) | Review in the app |
| SC-04 | Pull request detail and review | Out (map) | Review in the app |
| SC-05 | Merge, auto-merge, revert pull request | Out (map) | Merge in the app |
| SC-06 | Mark files viewed | Out (map) | Review in the app |
| SC-07 | Review guides | Out (map) | Review in the app |
| SC-08 | GitHub stacks on the pull requests page | Out (map) | Review in the app |
| SC-09 | Link a pull request to a thread | In | |
| SC-10 | Watch a pull request and wake the agent | In | |
| SC-11a | The agent reads, opens, updates pull requests; replies; reads CI logs; runs checks again (T) | In | |
| SC-11b | The agent merges a pull request or submits a review (T) | In | #1524, AM-06: the Tools check the host, the write access, and the head |
| SC-12 | Start a thread on a pull request | In | |
| SC-13 | Pull request status on the thread | In | |
| SC-14 | Open pull request links in the app | Out (map) | Review in the app |
| SC-15 | Remove agent credits on merge | Out (map) | Merge in the app |
| SC-16 | Pull request sharing across machines | Out (map) | Remote access |
| SC-17 | Sign in with a GitHub app (N) | Later | |
| SC-18a | Details card: Resolve, Fix, Ready, list of checks (N) | In | |
| SC-18b | Details card: Merge (N) | Out (map) | Merge stays on GitHub |
| SC-19 | Give a pull request to an agent from the pull request page (N) | Out (map) | Needs the page |
| SC-20 | Cards on pull request links and issue links in messages (N) | In | |
| SC-21 | Link a review on a host with no integration (N) | Later | |
| SC-22 | Default merge method (N) | Out (map) | Merge in the app |

## Issues (IS)

Cogwork says **Work item**. The Feed stays; #1535 decides where it goes.

| ID | Feature | Answer | Note |
|---|---|---|---|
| IS-01 | Issues page | Later | |
| IS-02 | Issue detail | Later | |
| IS-03a | GitHub Issues | In | |
| IS-03b | Issues on the other hosts | Later | |
| IS-04 | Linear | In | |
| IS-05 | Jira Cloud | Later | |
| IS-06 | Link a Work item to a thread | In | |
| IS-07 | Work item Tools for the agent (T) | In | |
| SH-13 | Linked items panel | In | |

t3code has no control that starts a thread from an issue.
