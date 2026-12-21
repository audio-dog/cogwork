# Settings pages catalog: Worktrees, cleanup

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

Part of [Worktrees](./settings-pages-catalog-worktrees.md). That file says how to read the rows, and it has the facts for each setting row (reset button, read-only states, select, the value for a Project).

Terms. "Cleanup": the daemon deletes worktree folders that a rule selects. It never deletes a branch or the history of a thread. "Rule": one setting that says when a worktree folder can go. "Settled": a thread whose work is done (the Threads page has the settings for it). "Report": the list of results of the last cleanup run.

The card of the section has these lines, in this order: three rule rows, "Delete now", the fold "Last run", the fold "Advanced" with two more rule rows and "Keep worktrees with local changes".

## The parts of this file

The file is in parts, because one file has a size limit.

| Part                                                                                                                                | Holds   | Rows                 |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------- | -------------------- |
| [settings-pages-catalog-worktrees-cleanup-sp-wt-25-to-sp-wt-38](./settings-pages-catalog-worktrees-cleanup-sp-wt-25-to-sp-wt-38.md) | Cleanup | SP-WT-25 to SP-WT-38 |
| [settings-pages-catalog-worktrees-cleanup-sp-wt-39-to-sp-wt-52](./settings-pages-catalog-worktrees-cleanup-sp-wt-39-to-sp-wt-52.md) | Cleanup | SP-WT-39 to SP-WT-52 |
| [settings-pages-catalog-worktrees-cleanup-sp-wt-53-to-sp-wt-54](./settings-pages-catalog-worktrees-cleanup-sp-wt-53-to-sp-wt-54.md) | Cleanup | SP-WT-53 to SP-WT-54 |
