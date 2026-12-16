# Codex: a call of a Cogwork Tool in each Permission mode, and `ask-person`

A part of [the Codex findings](./FINDINGS.md). Labels: **[R]** ran (the log file is in `out/`),
**[S]** read in source (file and line), **[D]** read in docs, **[I]** inference.

## Case E: a call of a Cogwork Tool in each Permission mode

The tool bridge of `@tanstack/ai-sandbox` cannot send MCP tool annotations: `listTools` gives `name`,
`description` and `inputSchema` only
(`packages/codex-cli/node_modules/@tanstack/ai-sandbox/src/tool-bridge.ts` 181–187 [S]). So the Tools
of this case come from `annotated-mcp-server.mjs` (plain Node.js, streamable HTTP), as the
`mcp_servers` entry `cogwork`.

| Mode                                                | The Tool and its annotations                                                          | Approval request to the client | Who answers                 | Server name | Message                                                   |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------ | --------------------------- | ----------- | --------------------------------------------------------- |
| Supervised (`untrusted`, `read-only`)               | `list_notes`: `readOnlyHint: true`                                                    | no                             | —                           | —           | —                                                         |
| Supervised                                          | `post_review`: `readOnlyHint: false`, `destructiveHint: false`, `openWorldHint: true` | yes                            | the person                  | `cogwork`   | `Allow the cogwork MCP server to run tool "post_review"?` |
| Auto-accept edits (`on-request`, `workspace-write`) | `post_review`                                                                         | yes                            | the person                  | `cogwork`   | the same                                                  |
| Full access (granular, `danger-full-access`)        | `post_review`                                                                         | **yes**                        | the adapter (it accepts)    | `cogwork`   | the same                                                  |
| Full access with `approvalPolicy: "never"`          | `post_review`                                                                         | no                             | —                           | —           | —                                                         |
| Auto (`on-request`, `auto_review`)                  | `post_review`                                                                         | no                             | the reviewer agent of Codex | —           | —                                                         |

- The request is `mcpServer/elicitation/request` with `mode: "form"`, `serverName`, `message`, an
  empty `requestedSchema`, the `threadId` and the `turnId`. The `_meta` has
  `codex_approval_kind: "mcp_tool_call"`, `tool_name`, `tool_description`, `tool_annotations`,
  `tool_params` and `tool_params_display` [R, `e2-supervised-open-world.log`]. So an adapter can show
  the name of the Tool and its input, not only the message.
- A Tool of the bridge has no annotations, so Codex asks for it in each mode that asks
  [R, `mark.log`: the server name is `tanstack`, the message is
  `Allow the tanstack MCP server to run tool "mark"?`].
- **With no live turn, the adapter accepts the request itself in Full access.** The request is a
  server request of the connection, and the answer is one JSON-RPC response. On the published
  packages with no patch, Codex sent the request for `mark` and for `ask-person`, the adapter
  answered `accept`, and the Tool ran [R, `no-patch-mark.log`, `no-patch-ask-person.log`: the line
  `ELICITATION the adapter accepts it itself (Full access), with no live turn`]. Below Full access
  the person must answer, and that needs the live turn (`liveTurn.request`).
- **Full access.** The granular policy of ADR 0052 has `mcp_elicitations: true`. Codex does not
  approve an MCP tool itself unless the policy is `never` and the sandbox gives full disk write
  (`.repos/codex/codex-rs/codex-mcp/src/mcp/mod.rs` 98–117 [S]). So Codex sends the request, and the
  adapter must accept it. t3code accepts it in Full access when the Tool itself did not ask for the
  person (`CodexAdapterV2.ts` 6968–6975 [S]). The rule for the annotations is in
  `core/src/mcp_tool_call.rs` 2805–2832 [S].
- **Auto.** The client gets `item/autoApprovalReview/started` and
  `item/autoApprovalReview/completed` with `review.riskLevel`, `review.userAuthorization` and
  `review.rationale`, and one `guardianWarning` [R, `e4-auto-open-world.log`].
- The session shows the wait with `kind: "question"`, not `approval` [R]. This is a known candidate
  of the patch rules.
- The two `ask-person` logs of 330 s and of 300 s are from the code before the split into modules.
  The other logs are from the code as it is now.

## The time limits of `ask-person`

- **Codex, one MCP tool call:** `tool_timeout_sec` of the `mcp_servers` entry. The default is 300 s
  (`.repos/codex/codex-rs/codex-mcp/src/rmcp_client.rs` 126 [S]). With the default, the call fails
  after 300 s [R, `ask-person-default-timeout.log`]. With `600`, a call of 330 s passes
  [R, `ask-person.log`]. t3code sets 3900 s for its own server (`CodexAdapterV2.ts` 1745 and 1790
  [S]).
- **The HTTP bridge:** it sets no time limit on a response (`tool-bridge.ts` 395–434 [S]). The call
  of 330 s passed through it [R].
- **The turn:** it stays open during the wait, and the app-server stays alive [R].
- **With no patch:** a wait of 20 s passed on the published packages [R, `no-patch-ask-person.log`].
  The wait of 330 s did not run on them.
- No other limit stopped the call. The limits above 330 s did not run.
