# Feature decisions: threads, Projects, composer, turn control, timeline

Part of the [feature decisions](./feature-decisions.md). The index gives the rules, the answers and
the marks: **(N)** new row from the audit, **(S)** a setting, **(T)** a Tool for the agent, **(+)**
more than t3code has.

## Threads and sidebar (TH)

| ID | Feature | Answer | Note |
|---|---|---|---|
| TH-01 | New thread | In | |
| TH-02 | Thread without a Project (scratch folder) | In | |
| TH-03 | Turn a scratch thread into a Project | In | |
| TH-04 | Send, then open a new draft with the same settings | In | |
| TH-05 | Same prompt to many models, one thread each | Later | |
| TH-06 | Move a thread to a different Project | Later | |
| TH-07 | Recovery when the folder of a thread is gone | In | |
| TH-08 | Sidebar sections: Pinned, Active, Working, Snoozed, Settled | In | |
| TH-09 | Resize or hide the sidebar | In | |
| TH-10 | Pin and reorder threads | In | |
| TH-11 | Undo for 5 seconds after a sidebar action | In | |
| TH-12 | Rename a thread; make a new title with a model | In | |
| TH-13 | Working section | In | Not beta in t3code now |
| TH-14 | Group threads in folders for each Project | Later | Labs. #1535 can try it |
| TH-15 | Settle and un-settle | In | |
| TH-16 | Snooze, with early wake | In | |
| TH-17 | Archive, with an Archive list | In | |
| TH-18 | Delete a thread | In | |
| TH-19 | Automatic settlement (7 days; pull request merged or closed) | In | |
| TH-20 | Drag across Settle buttons | Later | |
| TH-21 | Mark unread, with a line for new content | In | |
| TH-22 | Select many threads | Later | |
| TH-23 | Status on the thread row | In | Also "needs the person" for background work |
| TH-24 | Thread details card | In | |
| TH-25 | Right panel with tabs | In | |
| TH-26 | A second thread as a tab beside the thread | In | |
| TH-27 | Side chat (`/side`, `/btw`) | In | On Cursor through portable handoff |
| TH-28 | Fork from a response | In | On Cursor through portable handoff |
| TH-29 | Thread navigation shortcuts | In | |
| TH-30 | Drop files on a thread row | Later | |
| TH-31 | Warning for low memory, disk or CPU; force stop | Later | |
| TH-32 | Timeline minimap | In | Changed to In by the maintainer |
| TH-33 | Thread groups (N) | Later | Labs |
| TH-34 | Groups that an agent makes (N) (T) | Later | Labs |
| TH-34a | The agent pins, snoozes, settles, archives, renames threads (T) | In | `t3_thread_organize` |
| TH-35 | Thread window that pops out (N) | Later | Labs |
| TH-36 | Send, then go to the next thread (N) | In | |
| TH-37 | Ask in a side chat about selected text (N) | In | |
| TH-38 | Search field in the sidebar, with recent searches (N) | In | |
| TH-39 | Project filter in the sidebar (N) | In | |
| TH-40 | Editor for what a thread row shows (N) (S) | In | |
| TH-41 | Setting that hides the sidebar links (N) | Later | |
| TH-42 | Lineage: parent, forks, subagents, side chats (N) | In | |
| TH-43 | Merge a fork back into its parent (N) | Later | |
| TH-44 | Confirmations before unpin, archive, delete (N) (S) | In | |
| TH-45 | Settle and snooze with no connection (N) | Out (map) | Remote access |
| TH-46 | Snooze choices and title instructions (N) (S) | In | |
| TH-47 | Sidebar grouped by worktree (+) | #1535 decides | t3code does not have it |

## Projects (PJ)

**Project** replaces the Cogwork term Workspace. See the index.

| ID | Feature | Answer | Note |
|---|---|---|---|
| PJ-01 | Add a Project (a folder) | In | |
| PJ-02 | New Project: `git init`, README, first commit | In | Hosts: GitHub only |
| PJ-03 | Clone a Project | In | Hosts: GitHub only, or a URL |
| PJ-04 | Publish a local Repository to a host | In | Hosts: GitHub only |
| PJ-05 | A Project with many Repositories | In | ADR to write |
| PJ-06 | Pin and archive Projects | In | |
| PJ-07 | Project icon | In | |
| PJ-08 | Project actions (named shell commands) | In | A preview URL opens the system browser |
| PJ-09 | Settings file in the Project folder | In | Commands are offers. ADR to write |
| PJ-10 | Settings for the machine and for one Project | In | |
| PJ-11 | A Harness on or off for one Project (S) | In | |
| PJ-12 | Import Projects and conversations | In | From Claude Code and Codex history |
| PJ-13 | Remove a Project (N) | In | |
| PJ-14 | Rename a Project (N) | In | |
| PJ-15 | Group equal Repositories from different machines (N) | Out (map) | Remote access |
| PJ-16 | Project order (N) (S) | In | |
| PJ-17 | Fallback model (N) (+) | In | See the index, "Fallback model" |
| PJ-18 | Settings for new and cloned Projects (N) (S) | In | |
| PJ-19 | Add a Project to a second machine (N) | Out (map) | Remote access |

## Composer (CO)

| ID | Feature | Answer | Note |
|---|---|---|---|
| CO-01 | Rich text composer (S) | In | |
| CO-02 | Message limit; a large paste becomes a text file | In | |
| CO-03 | Attach files and images | In | |
| CO-04 | Attach a folder by its path | In | |
| CO-05 | File mention (`@` path) | In | |
| CO-06 | Thread reference (`@` thread) | In | |
| CO-07 | Project reference (`@` Project) | In | |
| CO-08 | Model mention (`@opus`) | Later | |
| CO-09 | Pull request reference (`#`) | In | |
| CO-10 | Slash commands | In | `/model`, `/side`, `/btw`, `/clear`, and Harness commands |
| CO-11 | Skills menu (`$`) | In | |
| CO-12 | Context chips | In | |
| CO-13 | Quote selected text of a reply (Cite) | In | |
| CO-14 | Recall sent prompts | In | |
| CO-15 | Suggested next prompt | Later | Labs |
| CO-16 | Prompt stash | Later | |
| CO-17 | Dictation | Later | Voice |
| CO-18 | Preview of an attached file | In | File kinds as DI-07a |
| CO-19 | Preview of an image or a video | In | |
| CO-20 | Drafts | In | |
| CO-21 | Controls bar | In | |
| CO-22 | Send key (S) | In | |
| CO-23 | Sent message: Edit from here | In | |
| CO-23b | Sent message: copy a prompt link | Out (map) | Hosted site |
| CO-24 | Voice settings | Later | Voice |
| CO-25 | Read replies aloud (N) | Later | Voice |
| CO-27 | Send, then start a new thread (N) | In | |
| CO-28 | Reply to one response (N) | In | |
| CO-29 | Machine mention (N) | Out (map) | Remote access |
| CO-30 | Draw on an attached image (N) | Later | |
| CO-31 | Type or paste outside a field goes to the composer (N) | In | |
| CO-32 | Artifact template cards (N) | Later | Codex only |

CO-26 is TH-36.

## Turn control (TC)

All are In. [Grill: Harness interaction](https://github.com/audio-dog/cogwork/issues/1526) decides
how each one works on each Harness.

| ID | Feature | Answer | Note |
|---|---|---|---|
| TC-01 | Send and stream | In | |
| TC-02 | Queue a message while the agent works | In | |
| TC-03 | Steer the turn that runs | In | |
| TC-04 | Queue or steer as the default (S) | In | |
| TC-05 | Actions on a queued message | In | |
| TC-06 | Stop the turn | In | |
| TC-07 | Force stop | In | |
| TC-08 | Resume | In | |
| TC-09 | Active threads continue after a restart | In | |
| TC-10 | Retry when the preparation of the workspace fails | In | Narrower than the inventory row |
| TC-11 | Goals (`/goal`), with the goal banner | In | Claude, Codex |
| TC-12 | Compact the conversation | In | Threshold and idle: Claude |
| TC-13 | New session in the same thread (`/clear`) | In | |
| TC-14 | Recovery at a usage limit | In | Also "Continue on (fallback model)" (+) |
| TC-15 | Status line and elapsed time | In | |
| TC-16 | Restart the agent session | In | |
| TC-17 | The agent manages the queue (N) (T) | In | `t3_queue` |

## Timeline (TL)

The inventory had no timeline area. TL-1 to TL-12 are new rows. The other rows moved here.

| ID | Feature | Answer | Note |
|---|---|---|---|
| TL-1 | The work of a completed turn folds below one line (N) | In | |
| TL-2 | Load earlier turns (N) | In | |
| TL-3 | Follow new output; "Scroll to end"; restore the position (N) | In | |
| TL-4 | Code block: language, wrap, copy, Run in terminal (N) | In | |
| TL-5 | Links in replies (N) | In | A web link opens the system browser |
| TL-6 | Callouts, sections that collapse, tables with copy (N) | In | |
| TL-7 | Lifecycle lines (N) | In | |
| TL-8 | Tool results by type (N) | In | |
| TL-9 | Sent message display (N) | In | |
| TL-10 | The agent shows a message before the turn ends (N) (T) | In | `send_to_user` |
| TL-11 | Error row; usage limit row (N) | In | |
| TL-12 | Chat width, time format, word wrap (N) (S) | In | |
| SH-04 | Activity log, with live command output | In | |
| SH-05 | Tool calls in chat: show all, hide successful, hide all, Zen (S) | In | |
| SH-06 | Reasoning text | In | |
| SH-07 | Copy a message; export a table; copy a formula | In | |
| BR-10 | Visual replies (HTML renders) (T) | In | `html_preview`, `html_render` |
| BR-11 | MCP Apps | Later | Claude, Codex only |
| BR-12 | Mermaid diagrams and LaTeX math | In | |
