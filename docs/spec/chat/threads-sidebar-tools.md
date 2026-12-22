# Tools of the thread list

This area holds the tools that help a person to find and to arrange threads. Four of them are in the
sidebar: the search field, the Project scope, the Worktree view, and the editor for what a thread row
shows. Two are in the open thread: the minimap of the timeline and the thread lineage. One shortcut
goes from the composer to the next thread. The Settings pages have the confirmations, the snooze
options and the instructions for titles. The agent has a Cogwork Tool for the same actions on a thread.

## Timeline minimap

The minimap is a small map of the turns at the left edge of the timeline. A person uses it to find a message in a long thread.

<!-- decisions:features TH-32 -->
<!-- decisions:end -->

## The agent organizes threads

The agent organizes the threads of the person with the Cogwork Tool `thread-update`. The Tool gives the agent the actions that the person has in the sidebar.

<!-- decisions:features TH-34a -->
<!-- decisions:end -->

## Send, then go to the next thread

A person who answers many threads sends a message and goes on to the next thread with one shortcut.

<!-- decisions:features TH-36 -->
<!-- decisions:end -->

## Search in the sidebar

The search field is the first control above the thread list. A person uses it to find a thread from the text that they remember.

<!-- decisions:features TH-38 -->
<!-- decisions:end -->

## Project scope of the sidebar

The Projects menu gives the thread list a Project scope. The Workflow editor uses the same menu for the Projects of a Workflow (WE-G3).

<!-- decisions:features TH-39 -->
<!-- decisions:end -->

## Editor for the thread rows

The row "Sidebar thread rows" of the Appearance page opens an editor. A person uses it to arrange the thread rows of the sidebar.

<!-- decisions:features TH-40 -->
<!-- decisions:end -->

## Thread lineage

The thread lineage connects a thread to its parent, its forks, its Subagents and its side chats. A person uses it to go from one of them to a different one.

<!-- decisions:features TH-42 -->
<!-- decisions:end -->

## Confirmations

Three switches on the General page of Settings set which action on a thread asks the person first. The switch for a terminal is in TE-09.

<!-- decisions:features TH-44 -->
<!-- decisions:end -->

## Snooze options and title instructions

The feature has two settings of the Threads page: the options of each snooze menu, and the instructions for the titles of threads.

<!-- decisions:features TH-46 -->
<!-- decisions:end -->

## Worktree view

The Worktree view is one of the three views of the View menu. It is for a person who works on more than one branch at a time. t3code does not have it.

<!-- decisions:features TH-47 -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope TH-30, TH-31, TH-33, TH-34, TH-35, TH-41, TH-43, TH-45 -->
<!-- decisions:end -->

## Rows with no feature of this area

LP-164 is about the footer of the sidebar. LP-168 is about the buttons of a row in the shelves "Snoozed"
and "Settled".

<!-- decisions:rows LP-164, LP-168 -->
<!-- decisions:end -->
