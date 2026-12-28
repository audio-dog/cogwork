## Amendment (2026-12-28) — one request reads 50 blocked GitHub issues

The amendment
[a blocked issue can wait for its first read](./0043-trigger-observation-holds-condition-state-and-writes-only-decisions-amendment-2026-12-28-a-blocked-issue-can-wait.md)
let a poll read 50 blocked issues, with two REST reads for each. After a start, a pass of 2,000 blocked
issues took about 110 minutes, and a stacked item could wait for all of it.

**One GraphQL request gives the label times and the open blockers of 50 blocked issues.** The REST list
read still finds the issues that need a read, so a quiet poll sends no such request.

**One poll reads at most 1,000 blocked issues with these requests.** The limit stays because a poll
reports only when its read ends: without it, the issues that can start wait for the full pass. The poll
reads the issues that can start before it sends the first of these requests.

**An issue that the request does not show whole keeps its own REST reads, at most 50 in one poll.** This
is an issue with more than 100 blockers or label events, with a blocker or an event that GitHub gives as
null, or with a Trigger label that changed after it was applied. GraphQL gives an old event the new name
of a renamed label, and REST keeps the old name. Two times for one application of a label are two source
revisions, and the second one starts a second Run. GitHub does not say what changed in a label, so a new
color can also cause these reads.

**The first request that fails ends the requests of that poll.** Each failed request uses all its
retries. The poll reads 50 of the issues that are left with REST, and the others wait. Linear has no such
request, so its limit stays 50.

Measured on audio-dog/cogwork on 2026-12-28, with 100 blockers and 100 label events for each issue:

| Issues in one request | Median time | Longest time | Points | Full pass of 2,021 issues |
| --------------------- | ----------- | ------------ | ------ | ------------------------- |
| 25                    | 1.1 s       | 1.4 s        | 1      | not measured              |
| 50                    | 1.8 s       | 4.4 s        | 1      | 41 requests, 82 s         |
| 100                   | 2.8 s       | 6.3 s        | 2      | 21 requests, 64 s         |

- The most blockers on one issue was 22, and the most label events was 1. No request failed.
- For 25 issues, the label times and the open blockers were the same as in REST.
- The Trigger source itself, against GitHub with no Run active: one poll read 1,000 blocked issues in about
  70 seconds, and the next poll read the other 1,000 about 2 minutes 40 seconds later. The first poll waited
  3 minutes for the REST quota to reset, after earlier test runs had used it.

Considered options:

- **A GraphQL list of the labelled issues in place of the REST list.** Rejected. It costs about 41 points
  on each poll, also when nothing changed, and that cost grows with open items. A REST page that did not
  change gives a `304`, which is free.
- **100 issues in one request.** Rejected. It costs the same points for each issue, and its longest
  request took 6.3 s against 4.4 s for 50, so a timeout on it would cost more.
- **No limit for one poll.** Rejected. A poll reports only when it ends, so with 2,000 blocked issues the
  issues that can start would wait for about 80 seconds of reads, and that grows with open issues.
