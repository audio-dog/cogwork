# Part 2: the open thread

Part of the [catalog of the chat home layout prototype](./chat-home-layout-prototype-catalog.md). Read "How to read a row" there first.

Added 2026-12-14, after the session that refined the open thread. The same text is
[a comment on the ticket](https://github.com/audio-dog/cogwork/issues/1535#issuecomment-7715376958). Part 2 has the
format of part 1: the ID columns, **Sys** (C chat only, S shared, A AFK), **Serves**, **Source**, and **State**.

**It replaces rows LP-121 to LP-146** (parts 13 and 14 above, the first pass of the composer and the open thread). The home screen rows LP-114 to LP-120 stay. Two words of part 16 change: the placeholder now changes with the state of the thread (LP-287), because the maintainer accepted F9 in the list below.

The prototype is on the branch `prototype/1535-chat-home-layout`, not committed on this date. The new files are `layout-prototype-chat-*`, `-timeline*`, `-messages`, `-work-log*`, `-requests`, `-notices`, `-composer*`, `-chrome*`, `-markdown*`, `-tool-cards`, `-pending`, `-bar`, and `store/layout-prototype-*.ts`.

### How the prototype runs

Each thread is a real TanStack AI `useChat` session on a scripted connection (`@shadcn/helpers/tanstack-ai`). Text, reasoning and tool calls stream as AG-UI events. A tool call with no output runs, or waits for the person. A message that the person types gets a scripted reply of about 10 seconds, so steer, queue and Stop work against the real client. The prototype bar has "Play next turn", "Notices" (adds any banner or status line to the open thread) and "Tool calls" (LP-224).

| Thread                              | What it shows                                                      |
| ----------------------------------- | ------------------------------------------------------------------ |
| Chat Home Layout                    | Most rows of parts 20 to 23, and one live turn ("Play next turn")  |
| Reply Formatting                    | Every format of part 23 in one reply                               |
| Flaky Banner Scenario               | A command approval, then a push hooks approval                     |
| Project Term Rename                 | Three questions in the question drawer                             |
| Cursor Publish Tool                 | Error banner, "Run interrupted", an agent process that is gone     |
| Electron Cache Bisect               | Background work, a subagent that needs input, a subagent approval  |
| Lint Rule Pack                      | Secret request and usage limit                                     |
| Steer Scenario                      | Goal line and a ready worktree                                     |
| Minimap Left Side                   | A fork (parent divider), and Compact/Keep (a stale Claude session) |
| Welcome Card Order (Workflows page) | A worktree setup that runs                                         |

### The decision on each feature

An agent read t3code and listed each UI feature of the open thread (about 400 facts in five areas). The maintainer then decided Add, Defer or Reject for each. All rows below are Add. Deferred: screen reader announcements of the status, system notifications and the dock count (NO-01, NO-02), and the right panel with side chat and the terminal drawer (TH-25, TH-27, TE-01: their own prototype). Rejected, because the feature decisions say Later or Out: read aloud and dictation, prompt stash, suggested prompt, one prompt to many models, model mention, MCP Apps, Codex template cards, draw on an image, SnapShots, pop-out window, merge a fork back, guest share, prompt links, the T3 feedback card, moving or linking a thread to another machine, the environment and server update banners, ChatGPT admin requests, machine load, and the mobile composer that folds.

## 28. Corrections of the maintainer (2026-12-14)

| Correction                                                            | Now                                                                                |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| The composer was grey while empty and white while the thread worked.  | A bug: `InputGroup` greys itself while a control in it is disabled. LP-278, LP-G9. |
| The model button showed bars for the effort.                          | The word, the default of t3code. LP-280.                                           |
| A "Compact / Keep" toggle showed on most threads.                     | The rule of t3code. LP-288.                                                        |
| Banners above the composer did not line up, and covered the question. | One dock, and the rule for an open question. LP-266, LP-267.                       |
| Chips and links sat off the line of text.                             | On the baseline, with the punctuation glued. LP-251.                               |
| The minimap showed only on hover, and too high.                       | In view at all times, centred on the window. LP-225.                               |

## 29. What `@cogwork/ui` needs (adds to part 18)

| ID    | Gap                                                                                                                                                                                | Used by |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| LP-G9 | A composer surface. `InputGroup` greys and fades itself (`has-disabled:bg-input/50 has-disabled:opacity-50`) while any control in it is disabled, so it cannot hold a send button. | LP-278  |

Added to `@cogwork/ui` in this session with the shadcn CLI: `questionnaire` (LP-261) and `kbd`. `message-scroller` was already there.

## 30. Notes for the build

- **`MessageScroller` and the item count.** When a change leaves the count of items the same, the primitive scrolls to the first turn start that it has not anchored, which is the oldest one. A Stop swapped the working row for a fold row and moved the view to the top. The prototype keeps the working row inside the footer item. Its own position keeping on a prepend (`preserveScrollOnPrepend`) took an open fold for a prepend, so the prototype turns it off and keeps the place itself for "Load earlier turns".
- **Prototype dependencies of `apps/desktop`:** `@shadcn/helpers` (its TanStack AI peer is 0.40, the workspace has 1.12; it works, with a warning), `@tanstack/ai-react`, `@tanstack/ai-client`. Remove them with the prototype. `pele` and `katex` serve LP-248, which the build keeps.
- **Not built, or shown only:** the names of attached files (the helper drops them), the times of tool calls and of background work, "Set up {Harness}", "Stop run", the MCP sign-in dialog, a real rewind for "Edit from here".
- **Prototype limit:** a message that the person types before "Play next turn" in "Chat Home Layout" gets the scripted reply of that turn.
- **Not checked:** the dark theme and a narrow window.
