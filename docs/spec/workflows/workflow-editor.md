# The Workflow editor and the Run

This area is one feature: a **Workflow** that starts a **Run**. It has the place where a person writes
the Workflow, and what Cogwork does with it. The first half is the editor: the header, the composer with
the instructions and the settings of the agent, the view of the text, the conversation with the chat
agent beside it, and the import of a file. The second half is the life of a Run, from its first message
to its end: the holds before the start, the waits for a person, the limits, the continuations, and the
check of the result. The area also has the templates that Cogwork ships and the settings of the Runs.

In t3code, a workflow is a program with steps. In Cogwork it is one agent with its Triggers (WM-01).
The section "When" of the editor, the form that sends a message, and the agent of a chat thread that
writes a Workflow are in [Schedules and Triggers](./automation-schedule-triggers.md). The list of the Runs
and the queue "Needs you" are in a different area of this spec. The words are those of the glossaries.

## Workflows that start a Run

A person wants an agent to do a kind of work each time it arrives, with nobody at the screen. This
feature is how the person says what the agent does, and how Cogwork brings each Run to an end that the
person can trust.

<!-- decisions:features AU-05 -->
<!-- decisions:end -->
