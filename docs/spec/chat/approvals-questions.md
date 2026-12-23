# Approval requests and questions of the agent

This area is the part of the chat in which the agent waits for the person. The agent asks for an
approval before it does an action, or it asks a question. The person answers in the open thread. The
area has the request in the timeline, the card of a Subagent, the drawer of a question, and the
question before a push that runs local Git hooks. The status of the thread row, the notifications and
the cards for a secret or for a sign-in are in other areas. So is a request whose Harness process is gone.

The words are those of the glossaries. An **approval request** and an **agent question** go from the
agent to the person.

## The approval request

The person decides about an action before the agent does it.

<!-- decisions:features AQ-01 -->
<!-- decisions:end -->

## A decline with a text

The person tells the agent what to do in place of the action.

<!-- decisions:features AQ-02 -->
<!-- decisions:end -->

## The approval request of a Subagent

A person answers a Subagent from the parent thread, with no change to a different thread.

<!-- decisions:features AQ-03 -->
<!-- decisions:end -->

## The question of the agent

The agent asks the person for a decision or for a fact that it cannot find.

<!-- decisions:features AQ-04 -->
<!-- decisions:end -->

## Files and images in an answer

A log or a picture can say more than a typed answer. No UI prototype shows this case, so its lines come from the
UI of t3code (CD-04).

<!-- decisions:features AQ-05 -->
<!-- decisions:end -->

## A question while the agent works

An answer can be useful and not necessary for the next step of the work.

<!-- decisions:features AQ-06 -->
<!-- decisions:end -->

## The question before a push that runs Git hooks

The hooks of a Repository are code that runs on the machine of the person.

<!-- decisions:features AQ-07 -->
<!-- decisions:end -->

## Rows that a later row replaced

These rows belong to no feature. The words of each one name the row that has its place.

<!-- decisions:rows HI-49, LP-136, LP-137 -->
<!-- decisions:end -->
