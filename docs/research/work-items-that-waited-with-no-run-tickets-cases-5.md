# Work items that waited with no Run: the tickets, cases 5 of 5

Part of [Work items that waited with no Run: the tickets](./work-items-that-waited-with-no-run-tickets.md).

Cases PR #997 to PR #1686, 6 rows. The classes are in the [tickets index](./work-items-that-waited-with-no-run-tickets.md).

- **[PR #997 fix(engine): accept null addedLabels in Linear label history](https://github.com/audio-dog/cogwork/pull/997)** Class: C10. Opened 2026-11-18. Closed: 2026-11-18 (merged).
  - Cause: The Linear label history schema refused `addedLabels: null`, each labelled issue was skipped with a log line, and the Trigger did not fire.
  - Wait: not stated (colony GRO-7022 "never got triage")
  - Who was able to correct it: only a person
  - Seen in the UI: no. Only the engine log: "provider item read failed".
  - Fix: this pull request (#997)
- **[PR #1208 fix(engine): put the log excerpt of each failed Actions job in follow-up Work Context](https://github.com/audio-dog/cogwork/pull/1208)** Class: C4. Opened 2026-11-23. Closed: 2026-11-23 (merged).
  - Cause: The Work context had no failure details for a failed Actions job, so the follow-up on PR #1183 reported `stuck`, and the engine parked the item.
  - Wait: not stated
  - Who was able to correct it: only a person
  - Seen in the UI: partly. A `Stuck` park showed.
  - Fix: this pull request (#1208)
- **[PR #1232 docs(engine): merge main and report a CI-only failure instead of parking stuck](https://github.com/audio-dog/cogwork/pull/1232)** Class: C4. Opened 2026-11-30. Closed: 2026-11-30 (merged).
  - Cause: A test failed only in CI (PR #1228), the agent was not able to fix it or prove a baseline failure, and it parked the PR `stuck`.
  - Wait: not stated
  - Who was able to correct it: agent after the fix (push a merge of `main`, "or speak and ask for a re-run")
  - Seen in the UI: partly. A `Stuck` park showed.
  - Fix: this pull request (#1232)
- **[PR #1627 fix(cli): point pnpm's store, cache, state, and home into the worktree for setup](https://github.com/audio-dog/cogwork/pull/1627)** Class: C2 (also C3). Opened 2026-12-07. Closed: 2026-12-07 (closed, no merge).
  - Cause: The Worktree setup sandbox from #1604 refused writes to `~/Library/pnpm`, so each writable Run that needed a new worktree parked `Exhausted` in the two Workspaces.
  - Wait: From the daemon restart on 2026-12-07 (parks at 11:13 to 11:14: #1587, #1618, REC-4512).
  - Who was able to correct it: only a person
  - Seen in the UI: partly. `Exhausted` parks with the raw pnpm error.
  - Fix: Closed with no merge. See PR #1653.
- **[PR #1653 fix(cli): let Worktree setup write pnpm 12's lock directories](https://github.com/audio-dog/cogwork/pull/1653)** Class: C2 (also C3). Opened 2026-12-08. Closed: 2026-12-08 (merged).
  - Cause: #1605 removed the `/private/tmp` grant, pnpm 12 keeps its locks there, so each install in Worktree setup failed and each item that it prepared parked.
  - Wait: From the daemon restart on 2026-12-07 until the merge on 2026-12-08 at 00:22 UTC (#1620, #1559, #1651, #1554, #1624, and colony items).
  - Who was able to correct it: only a person
  - Seen in the UI: partly. Parks with `ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK`.
  - Fix: this pull request (#1653)
- **[PR #1686 fix(engine): sync a worktree to a rewritten remote branch and start a new round when a re-run job fails again](https://github.com/audio-dog/cogwork/pull/1686)** Class: C5 (also C6, C8). Opened 2026-12-08. Closed: 2026-12-09 (merged).
  - Cause: A teammate rebased a stack of 18 pull requests and force pushed each branch, each worktree held the old commits, and each pull request parked as `worktree-blocked`.
  - Wait: not stated ("No follow-up Run started.")
  - Who was able to correct it: only a person before the fix
  - Seen in the UI: yes. `worktree-blocked` parks showed.
  - Fix: this pull request (#1686)
