# The timeline: lines, Tool results, sent messages and error rows

This area is about the single parts of the timeline of a thread. A line marks a change of the thread
itself: a new model, a new Harness, a stop. A Tool call opens to a result that fits its type. A sent
message shows who sent it and if the agent read it. A row shows a failure or a usage limit. Three
settings change how each part looks.

The folds of a turn, the scroll position and the parts of a reply are in a different file of this
folder. The banner above the composer at a usage limit is with the feature that owns it.

## Lifecycle lines

A person reads in the timeline where the model or the Harness changed, where the conversation was
compacted, and where the work stopped.

<!-- decisions:features TL-7 -->
<!-- decisions:end -->

## Tool results by type

A person opens a Tool call and reads its result in the form that fits it.

<!-- decisions:features TL-8 -->
<!-- decisions:end -->

## Sent message display

A person finds their own messages in a long thread, and sees which messages came from a Trigger, from
an agent or from Cogwork.

<!-- decisions:features TL-9 -->
<!-- decisions:end -->

## The agent shows a message before the turn ends

The agent shows a text that the person needs to read in full while the work continues.

<!-- decisions:features TL-10 -->
<!-- decisions:end -->

## Error row and usage limit row

A person sees that a turn failed, and why.

<!-- decisions:features TL-11 -->
<!-- decisions:end -->

## Chat width, time format and word wrap

A person sets the width of the chat, the form of each time and the wrap of long lines.

<!-- decisions:features TL-12 -->
<!-- decisions:end -->

## Rows with no feature

These rows describe the first form of a sent message, of a work group and of a line between rules.
Later rows of the prototype replace them, and the features above list those rows.

<!-- decisions:rows LP-131, LP-134, LP-135 -->
<!-- decisions:end -->
