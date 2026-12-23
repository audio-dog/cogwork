# The commands of the CLI

`cogwork` is the command line tool of Cogwork. A person types a command in a terminal, and a script or
an agent runs the same command. The CLI is a client of the daemon that runs, and it is also the daemon
host for a machine with no window. This area has the commands for Workflows and Runs, for threads, and
for the daemon and the Projects.

The CLI has no UI prototype. Its commands, its flags and its words come from the rows, and then from the
CLI of t3code. The command that drafts a bug report, the daemon as a service, and the flag for structured
output are in the area of the control of the app. The words are those of the glossaries.

## Workflow commands

A person or a script reads and changes the Workflows, starts and stops a Run, follows a Run, and starts a
Work item over, with no window.

<!-- decisions:features AU-08 -->
<!-- decisions:end -->

## Thread commands

A script gives work to an agent and gets the reply. It starts a thread, sends a message, and reads the
threads of a Project.

<!-- decisions:features AU-12 -->
<!-- decisions:end -->

## Daemon and Project commands

A person starts the daemon with no window, sees its state, adds and removes a Project, opens a folder in
the desktop app, and inspects the Data folder.

<!-- decisions:features AU-13 -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope AU-20, AU-21 -->
<!-- decisions:end -->
