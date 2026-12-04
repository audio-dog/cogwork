## 13. Where the docs are silent

- **No prose on how `scripts` reach the agent.** The `AGENTS.md` `## Workspace scripts` section
  and the `commandAliases` policy expansion are both undocumented; both are read from
  `@tanstack/ai-sandbox@0.3.4` source (§4).
- **`evaluateCommand`, `commandAliases`, `resolveApproval`** are public exports with no docs page.
  `policy.d.ts` calls `evaluateCommand` "Exported for adapter permission mappers and unit tests."
- **`agentSkill` has no working target.** Every mention says it is warned-and-skipped on Claude
  Code and on ACP harnesses; the docs never name a harness where it does work.
  `dist/esm/workspace.d.ts` calls it "Reference a named agent skill the harness should load."
- **No collective type or key** spanning `tools` + `skills` + `scripts` + `plugins` exists in any
  doc or any `.d.ts` read here.
- **The docs never discuss provisioning's git consequence.** Every provisioned artifact is written
  under the workspace root — the same directory as the cloned source checkout — and no page
  mentions `.gitignore`, untracked files, or keeping the checkout clean. The only acknowledgements
  are indirect: portable-snapshot exclusions for the projection marker / `CLAUDE.md` / harness
  skills dirs, and the observability note that "`git diff` ignores untracked files" (§5.4).
- **`projectWorkspace()` has no docs page.** The two-phase bootstrap/projection split, the
  `WorkspaceProjection` interface, and the `.tanstack-projected-<hash>` marker are described only
  in source comments and in one line of the snapshot-exclusions list (§5.3).
- **`WorkspaceProjection.scripts` has no reader.** The field is published to every harness
  projector but no shipped projector read here consumes it (§4).
- **`summarize()` is never connected to context compaction** anywhere in the docs.
- **Docs vs npm drift.** Docs describe `main`; npm `latest` is ahead of both the docs snapshot and
  this repo's installed versions. Re-verify any naming claim against the version cogwork pins.
