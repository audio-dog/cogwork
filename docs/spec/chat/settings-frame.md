# Settings, the command palette and the keyboard focus

This area is the way to the settings of Cogwork, and the way through the window without a pointer. It has
the Settings window: its sidebar, its search, and the parts that each page uses (a section, a row, a
control, a reset button). It has the Settings files on the disk, which a person can edit by hand, and the
display of a problem in one of them. It has the Tool with which an agent reads and changes the settings.
It also has the command palette and the keys that move the focus between the areas of the window. The
rows of each page are in the specs of the features that they change.

The words are those of the glossaries. A **Setting definition**, a **Settings file**, the **Project file**,
an **App command** and a **Keybinding rule** are terms of ADR 0062 and ADR 0069.

## Settings with search

A person opens Settings to change how Cogwork works, and finds a setting by its page or by its name. This
feature is the frame that each page of Settings uses.

<!-- decisions:features ST-01 -->
<!-- decisions:end -->

## The Settings files

Each setting is in a file that a person can read, edit and keep. The pages of Settings are a second way to
the same files.

<!-- decisions:features ST-32 -->
<!-- decisions:end -->

## The agent reads and changes the settings

A person asks an agent to find or change a setting, in the place of a search through the pages.

<!-- decisions:features ST-31 -->
<!-- decisions:end -->

## The command palette

The palette is one field for the actions, the threads, the Projects and the settings. Its surface has no UI
prototype, so its lines come from the UI of t3code (CD-04). The search in the messages of a thread is in the
spec of the search.

<!-- decisions:features ST-04 -->
<!-- decisions:end -->

## The keyboard focus

A person who does not use a pointer moves between the areas of the window, and through the thread list,
with keys.

<!-- decisions:features ST-05 -->
<!-- decisions:end -->

## The messages of a Harness process

This is a diagnostic setting. A person turns it on to give the cause of a problem to the people who build
Cogwork. The two diagnostic rows of the page General, which `main` has today, are here also.

<!-- decisions:features ST-33 -->
<!-- decisions:end -->

## Rows with nothing to build

These rows are about the tools and the fixtures of the Settings prototype, or about a question that a later
decision removed. They belong to no feature.

<!-- decisions:rows SP-FR-157, SP-FR-158, SP-FR-159, SP-FR-198, SP-FR-205, SP-FR-235, SP-FR-236, SP-FR-262, SP-Q10, SP-Q11, SP-Q10a, SP-Q11a -->
<!-- decisions:end -->

## Not in this version

<!-- decisions:out-of-scope ST-02, ST-13, ST-30 -->
<!-- decisions:end -->
