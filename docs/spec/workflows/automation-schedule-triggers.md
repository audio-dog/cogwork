# Schedules and Triggers

This area is how work starts in Cogwork with no person there. A **Workflow** has one or more
**Triggers**, and each Trigger is an entry of the Trigger catalog. The area has the schedules, the
message that a schedule sends to a chat thread, the place where a chat thread shows its schedules, and
the Tool with which an agent makes a schedule. It also has the section "When" of the Workflow editor.

In t3code, a scheduled task and a workflow are two things. In Cogwork they are one thing (WM-04). The
other parts of the Workflow editor, the life of a Run, and the queue "Needs you" are in the other areas
of this spec. The words are those of the glossaries.

## Scheduled tasks

A person wants the same work each morning, or one time at a later moment. This feature is the Workflow
that has a schedule, in its two forms, and the acts of a person on it.

<!-- decisions:features AU-01 -->
<!-- decisions:end -->

## Scheduled tasks of a thread

A person who opens a chat thread sees which Workflows send a message to it, and which message came from
a Workflow.

<!-- decisions:features AU-03 -->
<!-- decisions:end -->

## The agent schedules a task

A person can ask the agent of a chat thread for a schedule, in place of the editor. The agent uses the
Tool `workflows`, and the thread shows what the agent changed.

<!-- decisions:features AU-04 -->
<!-- decisions:end -->

## The Triggers of a Workflow

The Triggers decide when a Workflow starts a Run, and for which Work item. This feature has the
section "When" of the editor and the observation of each Trigger source.

<!-- decisions:features AU-07a -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope AU-02, AU-07b -->
<!-- decisions:end -->
