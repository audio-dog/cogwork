# The versions and the options of a Harness

This area is about a Harness after a person set it up. It has the version of each Harness CLI, the notice
of a newer or bad version, and the update. It has the compaction options of Claude, and the MCP servers and
the plugins that Cursor takes from the configuration of the person. It also has the button of the model
picker that adds a Harness account. The list of accounts, the sign-in and the other fields of an account are
in the area `harness-setup-accounts`.

The words are those of the glossaries. A **Harness account** is one sign-in of one Harness on this machine
(ADR 0069).

## Update a Harness CLI

The person installs the CLI of Claude and of Codex on the machine, and a new version comes often. This
feature brings the new version from the page Harnesses, with no terminal.

<!-- decisions:features PS-07 -->
<!-- decisions:end -->

## The notice of a version

A person sees which version of a CLI the machine has, and if that version is a problem.

<!-- decisions:features PS-14 -->
<!-- decisions:end -->

## The compaction options of Claude

A long conversation costs more tokens in each turn. These options set when Claude makes the context smaller.

<!-- decisions:features PS-10a -->
<!-- decisions:end -->

## The MCP servers and the plugins of Cursor

A person who already uses Cursor has MCP servers and plugins in its configuration. A thread on Cursor uses
them.

<!-- decisions:features PS-12 -->
<!-- decisions:end -->

## Add an account from the model picker

A person can see in the model picker that an account is missing. This feature adds it from that place. The
button has no UI prototype, so its lines come from the UI of t3code (CD-04), with the words of HA-01.

<!-- decisions:features PS-13 -->
<!-- decisions:end -->

## Not in this spec

These features have a different answer than In.

<!-- decisions:out-of-scope PS-08, PS-09, PS-10b, PS-11, PS-15 -->
<!-- decisions:end -->
