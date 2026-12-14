# Work items that waited with no Run: the tickets, patterns 2 of 2

Part of [Work items that waited with no Run: the tickets](./work-items-that-waited-with-no-run-tickets.md).

Each statement has a label: **read in issue** (the issue or pull request says it), **read in source** (an ADR or a source file says it), or **inference** (my conclusion from two or more facts).

## A change in one system that stopped a different system (C2)

18. **Eight rows are C2, and two more rows (#1037, #1030) have a named change as one of their causes.** The lock from the fix of #705 stopped the reconcile tick (#723). The change for #714 stopped all bot triggers (#733). The cut-over `f5deb1af` lost two worktree rules (#981, #1015). The Skills check of #959 parked each Cursor item (#985, 424 parks for 170 items by #1517). The move of state into memory by ADR 0043 broke Start over (#1539). The setup sandbox of #1604 and #1605 parked each writable Run that needed a new worktree (PR #1627, PR #1653). The change of Harness to Claude Code made `gh` fail in follow-up Runs (#1037). A recreated Control store lost the worktree settings of the Workspace (#1030, Notes). (read in issue)
19. **A closing keyword closed two issues before their fix.** PR #1255 closed #1031 ("It does not fix #1031"), and PR #1197 closed #1177. #1668 and #1678 show the opposite: their fix pull requests merged, and the issues are still open. (read in issue; the state of #1668 and #1678 is from `gh issue view` on 2026-12-14)
20. **In four cases the fault became active at a daemon restart, not at the merge.** PR #1627 ("Since the daemon restarted on that commit"), PR #1653 ("The daemon restart on 2026-12-07 made this live"), #1033 (the restart read nothing), #950 and #962 (the fix ran old plans at boot). (read in issue)

## A Run that ended while the item still needed work (C4)

21. **The engine records C4 only when the agent returns `stuck` or sets a label.** With `stuck` a park exists (#82, PR #876, PR #1208, PR #1232, #1301, #1574, the park comments on #1223, #1304 and #1646), and PR #720 has a `ready-for-human` label. With a success result nothing exists (#1037, #1680 case 2). (read in issue)
22. **The size of the silent part is known from one research ticket.** #1517: about 145 of 947 Runs "did less than the brief asked and reported success", 18 Runs stopped, 8 Runs "ended while Subagents ran", and 5 stopped because "an instruction in the Work item said "stop"". The same ticket says that 16 of the 47 `stuck` results of the last month were correct stops. (read in issue)
23. **The instruction change of PR #1232 is a probable source of #1680 case 2.** PR #1232 (2026-11-30) tells the follow-up agent, for a failure that occurs only in CI, to "push the merge of main (fresh CI run), or speak and ask for a re-run", and to return `stuck` only when the failure repeats. In #1680 case 2 (2026-12-08) the Run made no commit, asked "a maintainer" to run the job again, and ended as `succeeded`. (inference)
24. **A Run that ends while Subagents run is the same class on a different path.** #1572 (3 Runs of REC-4518 and 1 of REC-4497) and #1651 (REC-4515). ADR 0053 records the decision: "The end of a turn is not the end of the work". The mechanism is not built on `main` (#1572 is open). (read in issue, read in source)

## Waits and who corrected them

25. **The stated waits go from 3 minutes to 7 days.** About 3 minutes (#1387), 5.5 minutes (#396), 8 to 13 minutes by the issue text (#1262), 18 minutes with no work (#1651), 27.5 minutes (#1585), 58 minutes (#1680 case 1), 64 minutes or more (#723), 84 minutes at the wrong stage (#394), 15 hours (#1668), 19 hours (#962), about 21 hours (#1177), about 25 hours (#1033), about 7 days (#641). (read in issue; the values 18, 58 and 84 minutes, 25 hours and 7 days are my subtraction of two times in the issue)
26. **The long waits are the ones with no record at all.** The four item waits of 15 hours or more are #1668 (C7), #1177 (C13), #1033 (C8) and #641 (C10). Each of them had no park, and the item was in no list. The C3 and C5 cases end in a park in seconds or minutes, so a person sees them sooner. (inference)
27. **Only a person was able to correct most cases.** See the numbers below the count table. The engine corrected a case by itself only when a later event released the item: a failed Run that released a Claim (#394), a process that ended (#396), a rate limit that reset (#989). (read in issue)
28. **The agent was able to correct some environment faults, but not each time.** #1031 and #1307: "whether a Run can commit depends on what the agent tries". #1571: the agent found a workaround that cost about 30 minutes. #1573: a workaround. Fixes then gave the agent a Tool or a correct environment (`worktree-setup` in #1030, `XDG_CACHE_HOME` in #1307, the log excerpt in PR #1208, the checks in the Work Context in #1037). (read in issue)

## Decisions on record

29. **The ADRs already state three rules that the cases break.** ADR 0034: one Run for each Workflow and source revision, and a processed revision admits nothing. ADR 0043: a Run starts in about 5 seconds after a poll shows the work, and, by the amendment of 2026-12-05, in about 75 seconds from the provider change for a Workspace of about 500 open items. Engine ADR 0016, as #951 cites it: an accepted Run always settles. The cases #1680 case 1 (58 minutes), #1585 and #1668 came after these rules. (read in source; the ADR 0016 rule is read in issue)
30. **Three decisions for the rework change what a wait is.** ADR 0036 as amended by ADR 0055: a Run continues after a daemon restart, and after three restarts in a row it ends as failed. ADR 0053: a Run does not end while background work is pending. #1681 (comments of 2026-12-10): a Run that needs a person waits with no timer and shows that it needs the person. None of the three is built on `main`. (read in source, read in issue)
