# Subagents, and the background work of the agent

This area is about the work that an agent gives away. A Subagent works for the agent of a thread: the
Harness starts it, or the agent starts it with a Cogwork Tool. Background work is a Subagent, a command
or a Monitor that continues after the turn that started it.

A person sees this work in four places: a row in the timeline, a line at the end of the timeline, the
section "Lineage" of the details card, and the tab "Subagents" of the right panel. The section and the
panel that hold it are in [threads-sidebar-tools.md](threads-sidebar-tools.md) and
[threads-panel.md](threads-panel.md). The status on the row of the thread in the sidebar is also there.

The approval request of a Subagent, and the question that an agent answers for a second thread, are with
the requests of the agent. The Stop of a turn is with the turns.

## Subagents that the Harness starts

A Harness has its own Subagents. A person follows one in the timeline of the thread and reads its work.

<!-- decisions:features SA-01 -->
<!-- decisions:end -->

## A Subagent that the agent starts with a Tool

An agent gives a task to a second agent, on the same Harness or on a different one. The two work in
threads of their own.

<!-- decisions:features SA-02 -->
<!-- decisions:end -->

## The Permission mode of such a Subagent

A Tool is not a way around the Permission mode that the person selected.

<!-- decisions:features SA-05 -->
<!-- decisions:end -->

## The list of the Subagents

A person finds each Subagent of a thread in one list, and opens its timeline from there.

<!-- decisions:features SA-03 -->
<!-- decisions:end -->

## The tab "Subagents"

The right panel has the list of the Subagents beside the conversation.

<!-- decisions:features SA-08 -->
<!-- decisions:end -->

## Stop of a Subagent and of background work

A person ends the work that an agent started, all of it or one part.

<!-- decisions:features SA-04 -->
<!-- decisions:end -->

## Background work

The line at the end of the timeline shows a person the background work of the thread, and the report of
that work reaches the agent.

<!-- decisions:features SA-06 -->
<!-- decisions:end -->

## The agent waits for its background work

An agent tells Cogwork which command, Monitor or thread it waits for.

<!-- decisions:features SA-06b -->
<!-- decisions:end -->

## Background work that needs the person

Some work ends only when the person does something, for example a sign-in. The thread then asks for the
person.

<!-- decisions:features SA-09 -->
<!-- decisions:end -->

## Not in this build

These features of the subject have a different answer than In.

<!-- decisions:out-of-scope SA-07, SA-10 -->
<!-- decisions:end -->

## The terms that go

This row removes glossary entries. It bears on no feature.

<!-- decisions:rows MA-1013 -->
<!-- decisions:end -->
