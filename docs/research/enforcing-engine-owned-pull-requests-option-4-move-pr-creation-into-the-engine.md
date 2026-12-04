## 6. Option 4 — move PR creation into the engine

### What exists

| Piece                                                             | Status | Evidence                                                           |
| ----------------------------------------------------------------- | ------ | ------------------------------------------------------------------ |
| Exactly-one structured result per Run                             | exists | `packages/engine/src/executor.ts:972`                              |
| `ImplementStageResult` tagged class, `opened-pr` / `stuck`        | exists | `packages/contracts/src/triage.ts:30-36`                           |
| Decode + branch on outcome                                        | exists | `packages/engine/src/executor.ts:1041`, `:1050`                    |
| Success path → `issueTracker.implemented`                         | exists | `packages/engine/src/executor.ts:1026`                             |
| Failure path → attempt record + hand-off                          | exists | `packages/engine/src/executor.ts:896`, `:937`                      |
| Authenticated GitHub `POST` with retry, rate limits, 401 handling | exists | `packages/engine/src/github/client.ts:436`, `:509`, `:518`, `:540` |
| List open PRs, resolve head branch, closing references            | exists | `packages/engine/src/github/client.ts:658`, `:634`                 |
| Engine owns the branch name and the base                          | exists | ADR 0004; `INSTRUCTIONS.md:12`                                     |
| Token resolution per workspace (connection or `GITHUB_TOKEN`)     | exists | `packages/engine/src/github/client.ts:436-464`                     |

### What must be built

1. **`createPull` on the GitHub client.** `POST /repos/{o}/{r}/pulls` with `title`, `head`, `base`,
   `body`. `sendAcceptedJsonOnce` (`packages/engine/src/github/client.ts:518`) already returns the decoded
   response body; `createIssue` at `:540` is the shape to copy. Perhaps thirty lines with its schema.
2. **A write on the source control provider.** This is the only genuinely contentious part.
   `SourceControlProviderService` today has `observe` and `comment` and nothing else
   (`packages/engine/src/source-control.ts:14`, `:22`), and ADR 0004 states the position outright:
   _"The provider is read-only: coordination stays on the tracker, and PR writes (open, push, rebase) stay
   with the agent in the worktree, where they already were."_ `packages/engine/CONTEXT.md:159` repeats it:
   "it writes nothing." **Adding `openPullRequest` needs an ADR that supersedes that sentence and says why:
   because "the agent opens the PR" turned out to be unenforceable, and an unenforceable rule is not a
   boundary.** Note the `comment` method already writes, so the port is not literally read-only today;
   the honest framing is that it does not write _pull requests_.
3. **The contract change.** `ready-for-pr` with `title` and `body` on `ImplementStageResult`. Both are
   `TrimmedNonEmptyString`. The engine supplies `head` (its own branch) and `base` — the agent never names
   either, which also closes the "agent picks the wrong base" class of error.
4. **The engine's gate in `completeImplement`.** At minimum: the branch is the engine's,
   the head is ahead of the base, and `listPulls` shows no open PR for that head. A PR that already exists
   becomes a push, not a second PR — which is what the advisory footer was asking for and could not enforce.
5. **`stuck` reconciliation.** Before `applyFailure`, ask the provider whether a PR exists on the branch.
   If one does, that is a different state from "stuck", and the item must not be parked as a plain failure.
   Today `classifyOne` returns `NeedsHuman` on the `ready-for-human` role at
   `packages/engine/src/classify.ts:170` before it ever reaches `observedStage`'s PR branch at `:143`, so
   an open PR behind a hand-off is invisible to the daemon.
6. **Prompt surgery.** `packages/engine/src/playbook.ts:24` and `:123-127`, plus
   `INSTRUCTIONS.md:18-21`, `:76`, `:89-124`. The Operating Instructions still author the PR _body_ —
   that content moves into the structured result instead of into `gh`.

### Why this is the one that does the most work

- It is **harness-independent**. It is the only control in this document that covers Cursor ACP.
- It **survives the observation gap** proved in §1. The engine does not need to see the agent's commands;
  it needs the agent not to have a reason to run them.
- It **fixes the state-machine damage directly**, not as a side effect. The PR number is known to the
  engine at the moment of creation, so the link key stops being a heuristic for daemon-opened PRs.
- It makes every other control cheap and honest. A deny rule that contradicts the brief invites the model
  to reason its way around it. A deny rule that matches the brief is just a backstop.
- It **removes the double-PR question entirely**, and with it the footer at `playbook.ts:125` that the
  maintainer correctly calls advisory.

### What it costs and what it breaks

- The agent loses the ability to write a PR against a base it chose. That is intended.
- A workspace whose issue tracker is Linear and whose code is on GitHub now needs its `sourceControl`
  token to carry `Pull requests: write`. ADR 0004 already made that block explicit and optional, so this
  is a config requirement, not a new concept.
- The engine now writes something a human sees. The PR body comes from the model, so the
  `communicationStyle` block at `packages/engine/src/playbook.ts:92-104` has to survive the move into the
  structured-output schema description.
- `opened-pr` becomes a lie in flight. Keep both outcomes for one release, or accept a hard cutover; the
  Control store holds no long-lived structured results, so a cutover is cheap.
