# Pull requests: GitHub as the host, a pull request from a thread, links and watches

This area is about how a thread and a pull request go together. A person connects GitHub on the page
"Source control & issues" of Settings, and opens a pull request from a thread. A thread holds links to
its pull requests. The agent of a thread can watch a pull request and continue its work when the pull
request changes. An agent uses GitHub with the sign-in of the person.

The status of a linked pull request, its cards and the start of a thread on a pull request are in the
area of the pull request cards. The buttons of the Git actions and the commit dialog are in the areas
of Git.

## GitHub as the source control host

A person gives Cogwork the access to GitHub, and selects the account for each GitHub host.

<!-- decisions:features SC-01a -->
<!-- decisions:end -->

## A pull request from a thread

A person opens a pull request for the work of a thread, and selects how a Harness writes its text.

<!-- decisions:features SC-02 -->
<!-- decisions:end -->

## Links from a thread to a pull request

A person sees in a thread the pull requests that belong to it, and corrects the list by hand.

<!-- decisions:features SC-09 -->
<!-- decisions:end -->

## A watch on a pull request

A person does not have to look at the checks and the comments of a pull request: the agent gets them.

<!-- decisions:features SC-10 -->
<!-- decisions:end -->

## The agent and a pull request

The agent does the usual work on a pull request with the tools that the person also has.

<!-- decisions:features SC-11a -->
<!-- decisions:end -->

## Not in this version

These features belong to the other hosts, or to the review of a pull request in the app.

<!-- decisions:out-of-scope SC-01b, SC-03, SC-04, SC-05, SC-06, SC-07, SC-08 -->
<!-- decisions:end -->

## The check of the rework after its first use

These rows are about a measurement on the finished build. No feature builds them.

<!-- decisions:rows NW-64, NW-A6, MA-1105, MD-03, MD-10, AS-4911 -->
<!-- decisions:end -->
