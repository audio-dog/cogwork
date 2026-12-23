# The end of a turn that did not go well, and how it continues

This area is about a turn that stops before its end, and about the way back to work. A person can end an
agent that does not react, and can continue a turn that stopped. Cogwork continues a turn by itself after
a restart, and it lets a person try again when no working folder could be made. The area also has two
commands that work on the full conversation: a goal that lasts for more than one turn, and a compaction
that makes the context smaller.

The words are those of the glossaries. A **Session** is the conversation of one Harness in a thread. The
process of a Harness can end and start again, and the Session stays. **Background work** is work that an
agent starts in a turn and that continues after the turn.

## Force stop

An agent can hang and give no answer to a Stop. This feature gives the person a way out of that state.

<!-- decisions:features TC-07 -->
<!-- decisions:end -->

## Resume

A person who stopped a turn, or whose turn failed, often wants the same work to continue. This feature
does it with one click, and with no new message.

<!-- decisions:features TC-08 -->
<!-- decisions:end -->

## Active threads continue after a restart

An update, a crash or a restart of the machine ends each turn that runs. A person who is not at the
machine loses hours when each thread then waits.

<!-- decisions:features TC-09 -->
<!-- decisions:end -->

## Retry when the preparation of the working folder fails

The first turn of a thread can need a worktree. When Git or a command of the Project fails, the person
corrects the cause and starts the turn from the same place.

<!-- decisions:features TC-10 -->
<!-- decisions:end -->

## Goals

A goal is a condition that the agent works to meet, over more than one turn.

<!-- decisions:features TC-11 -->
<!-- decisions:end -->

## Compact the conversation

A long conversation fills the context of the model, and each turn then costs more. A compaction replaces
the history with a summary.

<!-- decisions:features TC-12 -->
<!-- decisions:end -->
