# The settings of a Project

This area holds what a person sets for a Project after the Project is in the app. Settings has two
levels: the machine and one Project. A picker at the top of a page selects the level. The area also holds
the acts on the Project itself: the import from the history of a Harness, the rename and the remove. Three
settings of the machine belong here, because they are about Projects or about new threads: the order of
the Projects, the fallback model, and the folder for new and cloned Projects. How a person adds a Project,
its icon, its actions and its Project file are in the spec of the Projects themselves.

## The machine and one Project

A person who works on many Projects needs one place for the values that are the same in each Project, and
a way to change a value for one Project.

<!-- decisions:features PJ-10 -->
<!-- decisions:end -->

## A Harness for one Project

A person can keep an account of a Harness away from one Project, or use it in one Project only.

<!-- decisions:features PJ-11 -->
<!-- decisions:end -->

## Import from the history of a Harness

A person who used Claude Code or Codex before gets the folders and the conversations of that time. The
import has no UI prototype, so its lines come from the UI of t3code (CD-04). The other parts of the
Welcome page are in the spec of the setup of a Harness.

<!-- decisions:features PJ-12 -->
<!-- decisions:end -->

## Remove a Project

A remove takes a Project out of the app. The folder of the person is not a part of it.

<!-- decisions:features PJ-13 -->
<!-- decisions:end -->

## The name of a Project

The name is how a person finds a Project in each list.

<!-- decisions:features PJ-14 -->
<!-- decisions:end -->

## The order of the Projects

A person with many Projects wants the ones in use at the top of the list.

<!-- decisions:features PJ-16 -->
<!-- decisions:end -->

## The fallback model

A usage limit of one account does not stop the work of a person who has a second model.

<!-- decisions:features PJ-17 -->
<!-- decisions:end -->

## The folder for new and cloned Projects

A person who keeps all code in one folder sets it one time.

<!-- decisions:features PJ-18 -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope PJ-15, PJ-19 -->
<!-- decisions:end -->
