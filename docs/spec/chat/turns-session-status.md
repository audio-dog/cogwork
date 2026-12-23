# A new session, the usage limit, the status line and the queue of the agent

This area holds five features of a turn and of its Session: a new Session in the same thread, the
recovery at a usage limit, the status line, the restart of the agent session, and the queue Tool of
the agent. The queue of the person, the Stop and the Resume are in the other areas of the turns.
A usage limit also has parts in the areas of the Usage page and of the timeline lines.

## New session in the same thread

A person who changes the subject gives the agent an empty context with `/clear` and keeps the thread.

<!-- decisions:features TC-13 -->
<!-- decisions:end -->

## Recovery at a usage limit

A turn that stops at a usage limit is not lost. A person selects how the thread continues.

<!-- decisions:features TC-14 -->
<!-- decisions:end -->

## Status line and elapsed time

A person who waits for the agent sees what it does, and for how long.

<!-- decisions:features TC-15 -->
<!-- decisions:end -->

## Restart the agent session

A person uses the command after a change of the Skills, the plugins or the MCP servers, so that the agent gets them.

<!-- decisions:features TC-16 -->
<!-- decisions:end -->

## The agent manages the queue

The agent works on the queued messages of a thread with the Cogwork Tool `thread-queue`.

<!-- decisions:features TC-17 -->
<!-- decisions:end -->
