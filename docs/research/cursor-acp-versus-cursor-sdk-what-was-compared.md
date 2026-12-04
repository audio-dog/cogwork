## What was compared

| Source               | Version                          | Files read                                                                                                                                                                                        |
| -------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@cursor/sdk`        | 1.3.1 (latest, 2026-11-03)       | npm tarball: `README.md`, `dist/esm/options.d.ts`, `agent.d.ts`, `run.d.ts`, `messages.d.ts`, `usage-types.d.ts`, `vendor/cursor-sdk-shared/delta-types.d.ts`, `tool-call-types.d.ts`.            |
| t3code Cursor driver | `@cursor/sdk` 1.2.0              | `.repos/t3code/packages/provider-cursor/src/server/`: `adapter.ts`, `CursorAgentSdk.ts`, `CursorSdk.ts`, `sdkModel.ts`, `auth.ts`, `textGeneration.ts`, `CursorSdkCatalog.ts`, `accountUsage.ts`. |
| `@tanstack/ai-acp`   | 1.0.0 (workspace catalog)        | `dist/esm/adapters/compatible.js`, `adapters/projection.js`, `session/acp-client.js`.                                                                                                             |
| Cursor CLI           | `2026.08.11-e8db854` (installed) | `agent --help`, and one live ACP probe.                                                                                                                                                           |
| Cogwork              | `main` at `7195ead5`             | `packages/cursor-acp/src/harness.ts`, `FINDINGS.md`, `FINDINGS-RESUME.md`, `packages/engine/src/external-harness-runtime.ts`, ADR 0004, 0024, 0025, engine ADR 0006.                              |

The t3code PR numbers in the work item are not in the t3code clone. The code covers the same
subjects, and this note cites the code.
