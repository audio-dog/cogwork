# The groups of features that Cogwork cut or moved

t3code has groups of features for a second machine, for a built-in browser, and for a UI that a person
makes. Most of them are not in this spec: the map moved them out, or they come later. Each one is listed
here, so an agent that finds one in the files of t3code knows the answer. Four features of these groups
are In: the error screen, a thread that continues with no window, HTML pages in a reply, and diagrams and
math in a reply.

The words are those of the glossaries.

## The error screen

A page can fail, and an address can be wrong. The person then has a way to continue and a text to report.
The two screens have no UI prototype, so their lines come from the UI of t3code (CD-04).

<!-- decisions:features XX-3 -->
<!-- decisions:end -->

## A thread continues when the window is closed

A person closes the window and does different work while the agents continue.

<!-- decisions:features RM-10a -->
<!-- decisions:end -->

## Visual replies

The agent can show a chart, a diagram or a mockup in the thread, in place of a description.

<!-- decisions:features BR-10 -->
<!-- decisions:end -->

## Diagrams and math

Agents write diagrams as Mermaid code and formulas as LaTeX. This feature draws them.

<!-- decisions:features BR-12 -->
<!-- decisions:end -->

## Not in this spec: remote access, mobile and Windows backends

<!-- decisions:out-of-scope RM-01, RM-02, RM-03, RM-04, RM-05, RM-06, RM-07, RM-08, RM-08a, RM-09, RM-10, RM-11, RM-12, RM-13, RM-14, RM-15, RM-16, RM-17, RM-18, RM-19, RM-20, RM-21, RM-22, RM-24, RM-25, RM-26, RM-27, RM-28, RM-29, RM-30 -->
<!-- decisions:end -->

## Not in this spec: the built-in browser and MCP Apps

<!-- decisions:out-of-scope BR-01, BR-02, BR-03, BR-04, BR-05, BR-06, BR-07, BR-08, BR-09, BR-11, BR-13, BR-14, BR-15, BR-16, BR-17, BR-18, BR-19, BR-20, BR-21 -->
<!-- decisions:end -->

## Not in this spec: a custom frontend

<!-- decisions:out-of-scope CF-01, CF-02, CF-03, CF-04, CF-05 -->
<!-- decisions:end -->

## Not in this spec: other features

<!-- decisions:out-of-scope XX-5, XX-6, XX-7 -->
<!-- decisions:end -->
