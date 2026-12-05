## Proposed follow-up ticket

**Title:** Move the Cursor Harness from ACP to the Cursor SDK

**Body:**

> ## Goal
>
> Replace the ACP transport in the Cursor descriptor with a Cogwork-owned TanStack text adapter over
> `@cursor/sdk`. Keep the `HarnessRunner` seam and the External Harness runtime unchanged. Retire ACP.
>
> ## Gate
>
> First run the three probes in `docs/research/cursor-acp-versus-cursor-sdk.md` § Live probes in a
> scratch directory, and record the results in that note. Apply the decision table in its
> Recommendation. If it says stay on ACP, stop and report.
>
> ## Acceptance criteria
>
> - The Cursor descriptor's `makeAdapter` returns a Cogwork-owned adapter that runs `@cursor/sdk` in a
>   child process through the Run's local-process Sandbox. `structuredOutput` rejects, as ACP does.
> - Engine tools reach the agent through the TanStack tool bridge as an HTTP MCP server.
> - Each `RUN_FINISHED` carries metered usage, and the profile says `usageQuality: "metered"`. The
>   `chars/4` estimate is deleted.
> - Resume uses `Agent.resume` and resends the Operation profile's tool lists. A missing agent is a
>   typed failure.
> - The descriptor declares `mcpProjection: "native"`, `instructionProjection: "system-prompt"`, and
>   `runtimeFileDiffFeed: true`. No Run writes `AGENTS.md` into the checkout.
> - If probe 2 passes, provisioned Skills reach the agent through `local.dirs`, outside the checkout.
> - If probe 3 passes, a new ADR amends ADR 0025 and Cursor declares Read only with
>   `policyFidelity: "profile-only"`.
> - An error after `turn-ended` completes the Run.
> - Readiness reports login state from `Cursor.auth.status()`. The desktop app and the CLI have a
>   sign-in path.
> - Every control in the note's § Security controls holds, with a test where the control is code.
> - `@tanstack/ai-acp`, `@agentclientprotocol/sdk`, `interceptCursorTelemetry`, and the estimate code
>   leave the tree.
> - The shared public-Harness conformance suite passes for Cursor.
