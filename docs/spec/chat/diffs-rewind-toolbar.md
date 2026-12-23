# The rewind, the counts of lines, and the actions on a diff and a file

This area has the ways back and the small controls around a change. A **rewind** takes the conversation
of a thread back to a sent message, and a person can take the files back also. The area also has the
counts of lines of a turn, the ref that a branch is compared with, the toolbar of the tab "Diff", the
actions on a file in the file tree and in the file viewer, and the find in a file. The diff pane, the
file browser and the file viewer are in the area `diffs-files`. A **checkpoint** is the copy of the files
that a rewind restores, and that area has it too.

The tab "Diff", the file tree and the file viewer have no UI prototype. Their lines come from the UI of
t3code (CD-04), with a link to the source.

## Edit from here

A person sees that a turn went in a wrong direction, and wants to write the message again with the
conversation, and maybe the files, as they were before it.

<!-- decisions:features DI-09 -->
<!-- decisions:end -->

## A rewind across Repositories

A Project can have more than one Repository, and one turn can change files in each of them.

<!-- decisions:features DI-10 -->
<!-- decisions:end -->

## Open diff from the activity log

The activity log shows that the agent edited a file. This feature is the way from that row to the change
itself.

<!-- decisions:features DI-11 -->
<!-- decisions:end -->

## The counts of added and removed lines

The counts tell a person how large a change is before the person reads it.

<!-- decisions:features DI-12 -->
<!-- decisions:end -->

## The ref to compare with

A branch can start from a branch that is not the default one. A person then wants to see the changes
against that branch.

<!-- decisions:features DI-13 -->
<!-- decisions:end -->

## The diff toolbar and the header of a file

These are the controls of a person who reads a long diff.

<!-- decisions:features DI-14 -->
<!-- decisions:end -->

## The actions on a file

A person takes a file, its path or its text from the file tree or the file viewer to a different place.

<!-- decisions:features DI-15 -->
<!-- decisions:end -->

## Find in a file

A person looks for a word in a rendered Markdown file or in a PDF.

<!-- decisions:features DI-16 -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope DI-17 -->
<!-- decisions:end -->
