# The agent and a pull request, its status, and its cards

This area holds what a thread shows about its pull request, and what a person and an agent do with the
pull request from the chat. It has five features: a merge and a review by the agent, the start of a
thread on a pull request, the status of the pull request on the thread, the actions and the checks in
the details card, and the cards on links in messages. The connection to GitHub, the link of a pull
request to a thread and the watch are in the other file of the pull requests. The page of a pull request
stays on GitHub.

## The agent merges a pull request or submits a review

The agent completes the work on a pull request with the tools that it has in its shell.

<!-- decisions:features SC-11b -->
<!-- decisions:end -->

## Start a thread on a pull request

A person starts from the work of a pull request, and not from a new branch. The dialog has no UI
prototype, so its lines come from the UI of t3code (CD-04).

<!-- decisions:features SC-12 -->
<!-- decisions:end -->

## Pull request status on the thread

A person sees the state of the pull request in the thread list and in the open thread, with no visit to
GitHub.

<!-- decisions:features SC-13 -->
<!-- decisions:end -->

## The actions and the checks in the details card

The row of a pull request in the details card is the way to its next step. The buttons and the list of
the checks have no UI prototype, so their lines come from the UI of t3code (CD-04).

<!-- decisions:features SC-18a -->
<!-- decisions:end -->

## Cards on links in messages

A card tells a person what a link is about before the person opens it. The card has no UI prototype, so
its lines come from the UI of t3code (CD-04).

<!-- decisions:features SC-20 -->
<!-- decisions:end -->

## Not in this build

These features of the subject have a different answer than In.

<!-- decisions:out-of-scope SC-14, SC-15, SC-16, SC-17, SC-18b, SC-19, SC-21, SC-22 -->
<!-- decisions:end -->
