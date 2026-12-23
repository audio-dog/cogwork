# Diffs and files: the diff pane, comments, the file viewer and checkpoints

This area is about how a person looks at the work of an agent. The tab "Diff" of the right panel shows
what changed. The tab "Files" and the file picker open the files of the working folder. A person reads
or edits a file beside the conversation, and writes comments on lines for the agent. Under the turn
diff is the checkpoint that Cogwork takes at each turn.

The rewind, the ref to compare with, the diff toolbar, the file actions and the search in a rendered
file are in the area `diffs-rewind-toolbar`. The right panel that holds these tabs is in
[threads-panel.md](threads-panel.md).

## Diff pane with its sources

A person sees the changes of a turn, of the working folder, of the branch or of one commit.

<!-- decisions:features DI-01 -->
<!-- decisions:end -->

## Diff navigation

A person finds one file or one word in a large diff.

<!-- decisions:features DI-02 -->
<!-- decisions:end -->

## Diff settings

A person selects how each diff looks, and which panel opens by itself when a turn ends.

<!-- decisions:features DI-03 -->
<!-- decisions:end -->

## Comments on diff lines and file lines

A person collects remarks on many lines and sends them to the agent in one message.

<!-- decisions:features DI-04 -->
<!-- decisions:end -->

## File viewer and editor

A person reads or corrects a file and keeps the conversation in view.

<!-- decisions:features DI-05 -->
<!-- decisions:end -->

## File browser and quick file picker

A person opens a file from the tree of the working folder, or by a part of its name.

<!-- decisions:features DI-06 -->
<!-- decisions:end -->

## Views for Markdown, HTML, CSV, TSV, images, PDF

A person sees a document as its reader sees it, and not only its source.

<!-- decisions:features DI-07a -->
<!-- decisions:end -->

## Checkpoint of the files at each turn

Cogwork keeps the state of the files at each turn. The turn diff and the rewind come from it.

<!-- decisions:features DI-08 -->
<!-- decisions:end -->

## Out of scope

<!-- decisions:out-of-scope DI-07b -->
<!-- decisions:end -->
