## Amendment (2026-12-28) — a blocked issue can wait for its first read

On 2026-12-28, the cogwork Workspace had 2,047 open issues with the label of one Trigger, and 2,040 of
them had an open blocker. After a start, the issue Trigger source keeps no reads, so it read the
label time and the blockers of each issue, one at a time, at about 70 issues a minute. It reports
nothing until the last read ends, which is about 30 minutes at that rate, and each restart began again. The 7 issues
that could start waited for the 2,040 that could not.

**One poll reads at most 50 blocked issues in detail.** The source reads each issue that has no open
blocker on every poll that needs it. The blocked issues that remain wait for a later poll, the
longest wait first, and an issue that changed after its last read goes before them. An issue that
waits is unread, so its Condition state does not end. This replaces "There are no batches" for the
blocked issues of this source.

**An issue that a comment Trigger watches does not wait.** The window of `catch-up-at-most` can close
before a later poll, and the comment would be lost.

**A new observation gets each Condition state again when the source reads it.** Before, only the
first poll of an observation sent the states that did not change, so an issue that the first poll did
not read stayed unsent.

The cost is on a stacked item. After a start, a blocked issue that can start on the pull requests of
its blockers can wait for the full pass. With 5 Runs active, a poll and its interval took about 2 minutes
and 45 seconds, so a pass of 2,000 blocked issues takes about 110 minutes. An issue whose last blocker
closes does not wait, because the list read shows it.
