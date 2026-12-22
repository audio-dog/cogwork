# The start of a thread, and the frame of the sidebar

This area is the way into the chat. It has the home screen, where a person starts a thread, and the two
kinds of thread: one with a Project, and one with no Project. It has the recovery of a thread whose
folder is gone from the disk. It also has the frame of the left sidebar: the sections of the thread
list, the footer, and the width of the sidebar. The rows of the list, their status and their actions are
in the other thread areas.

The words are those of the glossaries. A **Scratch folder** is the folder of a thread with no Project
(ADR 0060).

## New thread

The home screen is the place where a person writes the first message of a thread. This feature is the
start of each other feature of the chat.

<!-- decisions:features TH-01 -->
<!-- decisions:end -->

## A thread with no Project

A person can ask a question, or do small work, that belongs to no Project.

<!-- decisions:features TH-02 -->
<!-- decisions:end -->

## A thread with no Project becomes a Project

Work that started with no Project can grow, and a person then wants it as a Project.

<!-- decisions:features TH-03 -->
<!-- decisions:end -->

## Send, then write the next thread

A person with many tasks can start many threads one after the other.

<!-- decisions:features TH-04 -->
<!-- decisions:end -->

## The folder of a thread is gone

A person can move or remove a folder outside Cogwork. This feature lets the thread continue. The warning
and its dialogs have no UI prototype, so their lines come from the UI of t3code (CD-04).

<!-- decisions:features TH-07 -->
<!-- decisions:end -->

## The sections of the thread list

The sections are how a person finds a thread in a long list.

<!-- decisions:features TH-08 -->
<!-- decisions:end -->

## The width of the sidebar

The width of the sidebar decides how much space the main view has.

<!-- decisions:features TH-09 -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope TH-05, TH-06 -->
<!-- decisions:end -->

## Rows with no feature in this area

These rows come from the catalogs of the chat home prototype. Some are replaced. The others are about a
part of a different area.

<!-- decisions:rows LP-D1, LP-D11, LP-Q3, LP-45, LP-G2, LP-G4, LP-G5, LP-G9 -->
<!-- decisions:end -->
