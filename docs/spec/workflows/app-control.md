# The app without the hand of a person

This area is what an agent, the daemon and the clock do in Cogwork when no person touches the window. The
agent of a thread controls the app with the **Cogwork Tools**: it works on Runs, on Projects and on the
other threads. The agent of a Run gives its result with a Tool. The daemon works while the window is
closed, and it keeps the computer awake. After a number of days, it removes the conversation of a Run
that ended. The area also has the command that starts an agent on a problem of Cogwork itself.

The Tool `workflows` is in the feature AU-04 of [Schedules and Triggers](automation-schedule-triggers.md).
The Tools for settings, for MCP servers, for the search of threads and for Subagents are in the chat spec.
The words are those of the glossaries.

## Tools that control the app

A person can ask the agent of a chat thread for a thing that the person can do in the window. This
feature has the Tool for Runs, the Tool for Projects, and the Tools that read, message and stop a thread.

<!-- decisions:features AU-14 -->
<!-- decisions:end -->

## An agent drafts a bug report

A person for whom Cogwork does not work well starts an agent that reads the logs of Cogwork and writes
the report. The command palette has no UI prototype for this command, so its UI comes from t3code (CD-04).

<!-- decisions:features AU-15 -->
<!-- decisions:end -->

## The daemon with no window

Work that a Trigger starts has no person beside it. This feature is the daemon that works with no window,
the computer that stays awake, and the message after a time with no daemon.

<!-- decisions:features AU-16 -->
<!-- decisions:end -->

## The result of a Run

A Run and a child thread give data to the thing that started them. This feature is the Tool for that
result, the check of the value, and the reminder when the result is missing.

<!-- decisions:features AU-17 -->
<!-- decisions:end -->

## The days of a conversation

Workflows make many threads that nobody opens again. This feature is the setting for the days that Cogwork
keeps the conversation of the thread of a Run, and the removal.

<!-- decisions:features AU-22 -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope AU-09, AU-10, AU-11 -->
<!-- decisions:end -->
