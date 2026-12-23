# The list of models, the context window, and the texts that a Harness writes

A Harness account gives a list of models, and a person makes that list fit their work. This area has the
section "Models" of the page Harnesses: which models the model picker shows, in which order, and which
are favourites. It has the marks of a new model and of an older model in the picker. It has the row that
shows how full the context window of a thread is, and the form in which the composer shows the effort.
It has the cause that shows when a Permission mode cannot run. It also has the short texts that a Harness
writes for the person: titles, branch names, commit messages and the text of a pull request. The model
picker itself, the effort, the Permission modes and the custom models are in the area of the picker.

The words are those of the glossaries. A **Harness account** is one sign-in of one Harness on this
machine (ADR 0069).

## Hide and order the models

A Harness can give many models, and a person uses only some of them.

<!-- decisions:features MO-09 -->
<!-- decisions:end -->

## Favourite models

A person who changes between a few models finds them in one place, with no search.

<!-- decisions:features MO-12 -->
<!-- decisions:end -->

## New models and older models

A person sees that a Harness has a new model, and the older models do not fill the list. This part of the
picker has no UI prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features MO-16 -->
<!-- decisions:end -->

## The context window of a thread

A thread with a full context window loses its older parts. The person sees how much space is left.

<!-- decisions:features MO-10 -->
<!-- decisions:end -->

## The effort as a word or as bars

Some persons read a word faster, and some persons read bars faster.

<!-- decisions:features MO-15 -->
<!-- decisions:end -->

## A Permission mode that cannot run

The settings of a Harness, or the work that a thread does now, can stop a Permission mode. The person
sees the cause, and not a control that does nothing.

<!-- decisions:features MO-14 -->
<!-- decisions:end -->

## The texts that a Harness writes

A person does not have to write the name of each thread and branch, or each commit message. A Harness
writes them, with a model that the person can select.

<!-- decisions:features MO-11a -->
<!-- decisions:end -->

### A row that a later row replaces

This row bears on no feature. The row that replaces it is with the texts that a Harness writes.

<!-- decisions:rows SP-MP-70 -->
<!-- decisions:end -->

## Not in this area

<!-- decisions:out-of-scope MO-11b -->
<!-- decisions:end -->
