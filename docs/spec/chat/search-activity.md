# Search, the activity log and the reasoning text

This area is about how a person finds a thing, and how a person sees what the agent did. There are
three searches: the command palette finds a thread, the bar "Find in thread" finds a text in the open
thread, and a dialog finds a text in the files of a Project. The activity log is the part of the
timeline with the tool calls of the agent. A setting makes it shorter. The reasoning text is the text
that a Harness gives while the model thinks.

The search field of the sidebar is with the tools of the thread list, and the search in Settings is
with the frame of Settings. The other parts of the command palette are with the command palette. The
rows about the store and the stream of a thread, which the search and the timeline read, are in
[search-activity-2.md](search-activity-2.md).

## Thread search

A person uses the command palette to open a thread from the words that they remember.

<!-- decisions:features SH-01 -->
<!-- decisions:end -->

## Find in a thread

A person uses the bar to go to a word in a long thread.

<!-- decisions:features SH-02 -->
<!-- decisions:end -->

## Search in project files

A person uses the dialog to find a line of a file and to open the file beside the conversation. The
dialog has no UI prototype, so its lines come from the UI of t3code.

<!-- decisions:features SH-03 -->
<!-- decisions:end -->

## Activity log

A person reads in the timeline what the agent did, and opens a call to see its input and its result.

<!-- decisions:features SH-04 -->
<!-- decisions:end -->

## Tool calls in chat

A person who does not want to see each call selects how much of the activity log shows.

<!-- decisions:features SH-05 -->
<!-- decisions:end -->

## Reasoning text

A person reads why the agent does a thing, when the Harness gives that text.

<!-- decisions:features SH-06 -->
<!-- decisions:end -->
