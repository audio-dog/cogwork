# Send, stream, queue and steer

This area is the heart of the chat: a person sends a message, and the reply of the agent streams into the
timeline. It also has what a person can do while the agent works. A message can go into the turn that runs,
which is a **steer**, or it can wait in the queue for the next turn. A person can change the queue, and can
stop the turn. Force stop, Resume, compaction and the usage limit are in the other areas of the turns. The
look of a sent message and of a completed turn is in the areas of the timeline.

The words are those of the glossaries. A **turn** is one input that the agent works on, to its end.

## Send and stream

This is the first full path through Cogwork: the composer, the daemon, the Harness process, the Thread
store, and the timeline. Each other feature of the chat stands on it, so its rows about the store, the
stream and the adapters are the base of many tickets.

<!-- decisions:features TC-01 -->
<!-- decisions:end -->

## Queue a message while the agent works

A person often thinks of the next task before the agent completes this one. The queue keeps that message.

<!-- decisions:features TC-02 -->
<!-- decisions:end -->

## Steer the turn that runs

A steer corrects the agent while it works, so that the person does not stop the turn and start again.

<!-- decisions:features TC-03 -->
<!-- decisions:end -->

## Queue or steer as the default

Some persons correct the agent often, and others plan ahead. A setting selects what a send does while the
agent works.

<!-- decisions:features TC-04 -->
<!-- decisions:end -->

## Actions on a queued message

A message that waits is not sent yet, so a person can still change it.

<!-- decisions:features TC-05 -->
<!-- decisions:end -->

## Stop the turn

Stop is how a person takes control back from the agent.

<!-- decisions:features TC-06 -->
<!-- decisions:end -->

## The two systems

This row is about the full product, and no feature lists it.

<!-- decisions:rows HI-08 -->
<!-- decisions:end -->

## The queue of the first prototype

These two rows gave the queue and the message that was not sent in the first prototype. Each one names the
row that replaced it, and the features list that row.

<!-- decisions:rows LP-141, LP-142 -->
<!-- decisions:end -->
