## 6. Policy / permissions

`defineSandboxPolicy({ commands, capabilities, default })`, attached via
`defineSandbox({ policy })` ([sandbox/policy](https://tanstack.com/ai/latest/docs/sandbox/policy)).

- **Decisions** are `PolicyDecision = 'allow' | 'ask' | 'deny'`. The docs' table: `allow` = "runs
  it without interruption"; `ask` = "The agent pauses; the harness emits an approval request the
  client answers"; `deny` = "blocked outright."
- **`commands`** is `CommandRules { allow?, ask?, deny? }` — glob/prefix patterns (`curl *`,
  `sudo *`).
- **`capabilities`** is `CapabilityRules { fileWrite?, network? }` — "coarse, non-command
  capability gates," "the broad backstop."
- **Precedence** is stated as a heading: "**Precedence: deny > ask > allow**", then `default`
  (itself defaulting to `'ask'`).
- **Portability** is the point: "A policy is portable. Each harness adapter translates the same
  `allow` / `ask` / `deny` description into its own native permission system." Degradation again:
  "the unsupported rule is skipped (with a warning) instead of throwing." A documented sharp edge:
  "A deny-only list with `default: 'allow'` stays permissive on Grok Build and Codex … Use Claude
  Code when you need command-level deny."
- **Evaluator exports** (not in the prose docs): `evaluateCommand`, `commandAliases`, and from
  `approvals.js`, `resolveApproval`, `approvalId`, `buildApprovalRequestedEvent`,
  `APPROVAL_REQUESTED_EVENT`. Capabilities the sandbox layer provides to middleware:
  `SandboxCapability`, `SandboxPolicyCapability`, `ToolBridgeProvisionerCapability`,
  `SandboxDurabilityCapability`, `SandboxInstanceStoreCapability`, `ProjectionCapability`.

**Secrets channel.** `createSecrets({ ... })` returns opaque `SecretRef` tokens; `bearer(ref)`
wraps one into a `Bearer <value>` header value at resolution time. The mechanism is named: "The
real strings are held in a **non-enumerable, symbol-keyed registry**," so "`Object.keys(secrets)`,
spreads, and `JSON.stringify(secrets)` never expose the values" and "The values are **never
written to snapshots, the sandbox store, or the event log**"
([sandbox/provisioning](https://tanstack.com/ai/latest/docs/sandbox/provisioning)). Related
exports: `isSecretRef`, `resolveSecret`, `resolveBearer`, `resolveAllSecrets`, types `SecretRef`,
`Secrets`, `BearerRef`.
