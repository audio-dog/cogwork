# Projects

A **Project** is a folder that a person registers in Cogwork. It holds one Repository, many, or none
(ADR 0049). This area has the ways to get a Project: add a folder, start a new one, and clone one. It
also has the publish of a local Repository to GitHub. The other parts are on the page Projects of
Settings: the Repositories of a Project, its pin and its archive mark, its icon, and its actions. The
last part is the Project file, which the people of a Project commit with the code. The name, the
removal and the import of Projects are in the area of the Project settings.

The words are those of the glossaries. An **External folder** is a folder outside the Project folder
that a person added to the Project (ADR 0060). A **Project action** is a named shell command
(ADR 0069).

## Add a Project

A person gives Cogwork a folder, and the agents can then work in it. The Add Project browser has no UI
prototype, so its UI comes from t3code.

<!-- decisions:features PJ-01 -->
<!-- decisions:end -->

## A new Project

A person starts work that has no folder yet.

<!-- decisions:features PJ-02 -->
<!-- decisions:end -->

## Clone a Project

A person gets the code of a repository and writes the first message at the same time.

<!-- decisions:features PJ-03 -->
<!-- decisions:end -->

## Publish a Repository

A person puts a Repository that is only on the disk on GitHub.

<!-- decisions:features PJ-04 -->
<!-- decisions:end -->

## A Project with many Repositories

A Project can cover more than one Repository. The section "Repositories" of the page Projects shows
them.

<!-- decisions:features PJ-05 -->
<!-- decisions:end -->

## Pin and archive

A person with many Projects keeps the important ones first, and hides those that are done.

<!-- decisions:features PJ-06 -->
<!-- decisions:end -->

## Project icon

The icon helps a person to know a Project in the lists and in the pickers.

<!-- decisions:features PJ-07 -->
<!-- decisions:end -->

## Project actions

A person gives a name to a command that they use often, and runs it from a thread. An action can also
start by itself.

<!-- decisions:features PJ-08 -->
<!-- decisions:end -->

## The Project file

The people who commit to a Project share its settings and its actions in one file.

<!-- decisions:features PJ-09 -->
<!-- decisions:end -->

## Rows for the full product

These rows apply to each feature and to each document of the rework.

<!-- decisions:rows FS-A1, FS-A7 -->
<!-- decisions:end -->
