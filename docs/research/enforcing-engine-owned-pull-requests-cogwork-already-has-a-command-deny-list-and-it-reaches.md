## 2. cogwork already has a command deny list, and it reaches neither external Harness

`packages/engine/src/tools/policy.ts:16-30` defines `hardDenyCommands` — force-pushes to `main`,
`curl … | sh`, `rm -rf /`. `fullProfile` at `:38` carries them. `Tools.policyForProfile` is handed to
both external Harness runners (`packages/codex-cli/src/harness.ts:389`,
`packages/claude-code/src/harness.ts:489`).

They do not survive the trip.

**Codex.** The adapter's policy map reads three things and discards the rest
(`node_modules/.pnpm/@tanstack+ai-codex@0.5.3_patch…/…/dist/esm/adapters/policy-map.js`):

```js
function mapPolicyToCodexFlags(policy) {
  if (policy.capabilities?.fileWrite === "deny") flags.sandboxMode = "read-only";
  if (policy.capabilities?.network === "allow") flags.networkAccessEnabled = true;
  ...
  else if (policy.default === "allow") flags.approvalPolicy = "never";
}
```

`policy.commands.deny` is never read.

**Claude Code.** The adapter forwards a deny pattern only when the pattern is *exactly* a built-in tool
name (`@tanstack/ai-claude-code/dist/esm/adapters/policy-map.js`):

```js
for (const pattern of policy.commands?.deny ?? [])
  if (BUILTIN_TOOL_NAMES.has(pattern)) disallowedTools.push(pattern);
```

`"*rm*-rf /*"` is not in `BUILTIN_TOOL_NAMES`, so it is dropped silently.

This is what `policyFidelity: "profile-only"` means in practice (`packages/engine/src/harness.ts:108`,
declared at `packages/codex-cli/src/harness.ts:324` and `packages/claude-code/src/harness.ts:425`). The
`SandboxPolicy` handed to `defineSandbox` (`packages/engine/src/external-harness-runtime.ts:598`) governs
the sandbox's *own* `process.exec` calls. The Harness CLI is one child process; every command it runs
internally is invisible to that policy. Only the owned provider runner enforces the deny list, through
`decideTool` / `gateDecision` (`packages/engine/src/tools/policy.ts:67-79`,
`packages/engine/src/provider-runner.ts:219`).

**So the belief that cogwork has a command deny list is currently true for one runner out of four.**
That is worth fixing on its own, independently of pull requests.
