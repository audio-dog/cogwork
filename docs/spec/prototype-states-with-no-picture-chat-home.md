# Prototype states with no picture: the chat home layout

This file is one part of [Prototype states with no picture](./prototype-states-with-no-picture.md). That file explains the kinds of reason and the mark "(part)".

The prototype is the chat home layout ([#1535](https://github.com/audio-dog/cogwork/issues/1535)). Its address is `/layout-prototype`, with the default layout (D). Its catalog is [chat-home-layout-prototype-catalog.md](../research/chat-home-layout-prototype-catalog.md). A script is the fixed sequence of messages and tool calls that a thread of the prototype plays.

## The shell and the thread list

Catalog rows LP-1 to LP-127 and LP-147 to LP-153: the window, the sidebar, the thread list and its rows, the home screen, the right panel.

| Rows                               | State with no picture                                       | Reason                                                                                                  |
| ---------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| LP-11                              | The warning dot on the Workflows button                     | **Not in the merged prototype**: layout D shows the count on the "Needs you" chip.                      |
| LP-45                              | A Run thread is in the sidebar only when a person took part | **Not in the merged prototype**: layout D does not have the rule. Only layout A has it.                 |
| LP-83 (part)                       | "Turn into project" disabled while the thread works         | **No data**: no thread works and has no Project.                                                        |
| LP-98 (part)                       | "{n} terminal processes running" (plural)                   | **No data**: one thread has 1 process.                                                                  |
| LP-126                             | A disabled control with its cause in a tooltip              | **Other**: not on the home screen. The home composer has the Claude Harness.                            |
| LP-8 (part)                        | "Back" and "Forward" enabled                                | **Other**: the prototype replaces the history entry at each change of place.                            |
| LP-94 (part), LP-104 to LP-113     | The fade of the notice; the motion of the list              | **Motion**                                                                                              |
| LP-128 to LP-146, LP-154 to LP-161 | The first pass of the open thread; the Workflows page       | **Not in the merged prototype**: part 2 of the catalog and the Workflow editor prototype replaced them. |

- LP-126: the words are in the composer of an open thread.
- LP-129 is in the range of the last row, and it has a picture: `chat-home-right-panel-diff` and `chat-home-right-panel-terminal` show the three buttons at the top right.

## The open thread

Catalog rows LP-201 to LP-294, and the parts 28 to 30 of the catalog.

| Rows                         | State with no picture                                                                 | Reason                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| LP-206                       | A thread with no message ("Send a message to start the conversation.")                | **No data**: no thread is empty, and the home composer starts none.                     |
| LP-207                       | The first line "Subagent of {parent}"                                                 | **No data**: no thread has a subagent parent. "Context from" shows.                     |
| LP-208                       | The working row "Compacting for {time}"                                               | **No data**: no script has a compaction that runs.                                      |
| LP-221                       | "Compacting context" with a shimmer                                                   | **No data**: the same. "Context compacted 182K → 24K tokens" shows.                     |
| LP-211                       | "No output." of a command                                                             | **No data**: each scripted command has output.                                          |
| LP-223                       | "+N" after the stacked avatars                                                        | **No data**: it needs more than 3 subagents. The script has 3.                          |
| LP-229                       | "Steer · waiting to be read"                                                          | **Short time**: about 35 ms, until the scripted reply starts.                           |
| LP-232                       | Two or more images above a bubble, in two columns                                     | **No data**: the scripts have one image. A message that a person sends drops its files. |
| LP-237                       | "(empty response)"                                                                    | **No data**: no script has it. The row code drops an empty text.                        |
| LP-240, LP-245, LP-246       | "Copied" / "Copied!" after a copy                                                     | **Short time**: 1.2 to 2 s.                                                             |
| LP-247                       | A `<details>` with no summary ("Details")                                             | **No data**: not in the scripted reply.                                                 |
| LP-248                       | "Unable to render diagram: {message}" with "Retry"                                    | **No data**: no diagram fails.                                                          |
| LP-249                       | The lightbox buttons "Previous media" and "Next media"                                | **No data**: they need two images in one reply. Each reply has one.                     |
| LP-249                       | "Image unavailable"                                                                   | **No data**: no image fails.                                                            |
| LP-255                       | "File read approval", "App permission approval", "App access approval"                | **No data**: the scripts have a command, a file change and push hooks.                  |
| LP-255                       | The notes for a long approval text ("Scroll to read all of it." …)                    | **No data**: no script has a long text.                                                 |
| LP-257                       | A push hooks approval that waits (question, "Branch", "Hook file", "Configured hook") | **No data**: the script answers it at once. "Push hooks approval · Approved" shows.     |
| LP-261                       | The placeholders "Choose an option above" and "Type your answer"                      | **No data**: they need a first question with no own answer, or with no options.         |
| LP-264                       | The "Sign in to {server}" card with "Sign in"                                         | **No data**: the one sign-in of the scripts is done. "Signed in to Linear" shows.       |
| LP-270 (part)                | "Sending once image is ready" (one image)                                             | **No data**: the sample has 2 images: "Sending once 2 images are ready".                |
| LP-272 (part), LP-281 (part) | The status line "Stopping" with its time; the button "Stopping…"                      | **No data**: the scripted stream ends at once after Stop.                               |
| LP-274 (part)                | "Subagent needs approval" / "Open approval" (the status line)                         | **No data**: the script has "needs input" only. The approval card of LP-260 shows.      |
| LP-281                       | The primary button "Queue message"                                                    | **Other**: no control makes queue the default. ⌘-Enter queues, and that shows.          |
| LP-286                       | The image tile (64px) of an attachment; a pasted image                                | **Built app**: it blocks `blob:` images. File rows show.                                |
| LP-291                       | The ring while a sidebar row is dragged over the composer                             | **Other**: it shows between pointer down and pointer up. The chip after the drop shows. |
| LP-293                       | The "Side chats" section of the details card                                          | **No data**: no thread has a side chat.                                                 |
| LP-202                       | A new turn starts 24px below the top                                                  | **Other**: the built prototype keeps a new turn at the end.                             |

The table does not count three things, because the catalog says so. The catalog did not check a narrow window and the dark theme (part 30, "Not checked"). The catalog row LP-216 says that the prototype has no gallery. A queued Run has no thread. It is a place of the Workflows and the Runs in the main layout.
