# Issues: GitHub Issues, Linear, and Work items in a thread

This area is about the issues that Cogwork reads from an Issue tracker. A Project gets its Work items
from GitHub Issues or from Linear, and the person connects Linear in Settings. A person or the agent
links a Work item to a thread, so that the thread shows it. The agent reads what Cogwork knows about a
Work item with a Cogwork Tool.

The tab that shows the linked items, the cards on issue links, and the Triggers that start a Run for an
issue are with the features that own them, in other files. The agent writes to a tracker with a general
tool, and Cogwork has no page for an issue.

## GitHub Issues

A Project with a Repository on GitHub gets its Work items from the issues of that Repository.

<!-- decisions:features IS-03a -->
<!-- decisions:end -->

## Linear

A person connects Linear with a key and gives each Project its Linear teams.

<!-- decisions:features IS-04 -->
<!-- decisions:end -->

## Link a Work item to a thread

A link shows, beside the thread, the issue that the thread is about.

<!-- decisions:features IS-06 -->
<!-- decisions:end -->

## Work item Tools for the agent

The agent finds out who works on an item and why an item waits, and it can start an item over.

<!-- decisions:features IS-07 -->
<!-- decisions:end -->

## Rows that no feature needs

Two rows of the grill on relations were replaced later. One row asks for a ticket about the Workflows
that the maintainer has today.

<!-- decisions:rows WI-06, WI-09, WI-11 -->
<!-- decisions:end -->

## Not in this version

These features have a different answer than In.

<!-- decisions:out-of-scope IS-01, IS-02, IS-03b, IS-05 -->
<!-- decisions:end -->
