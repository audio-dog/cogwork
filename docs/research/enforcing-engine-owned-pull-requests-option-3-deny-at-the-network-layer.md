## 5. Option 3 — deny at the network layer

Under `workspace-write` on macOS, Codex runs commands under `/usr/bin/sandbox-exec` with a base profile
that starts `(deny default)` and then allows `process-exec` and `process-fork`
(`.repos/codex/codex-rs/sandboxing/src/seatbelt_base_policy.sbpl`). The whole filesystem is readable;
project roots, `/tmp` and `$TMPDIR` are writable; `.git`, `.agents` and `.codex` are carved back out as
read-only inside project roots (`.repos/codex/codex-rs/protocol/src/permissions.rs`, `fn workspace_write`).
`--add-dir` only adds writable roots — it never revokes. The sandbox does restrict real syscalls; this
project already recorded that FSEvents dies under it. But **Seatbelt places no restriction on which
executable runs**, so it cannot be the control here.

`network_access = true` layers on a second profile granting `AF_SYSTEM` sockets, DNS and the mach lookups
`gh` needs (`.repos/codex/codex-rs/sandboxing/src/seatbelt_network_policy.sbpl`). It is binary. There is
no per-host or per-route filter in that path.

Codex does have a real egress filter, in `codex-rs/network-proxy/`: allowlist-first domain rules,
deny-wins, a `limited` mode restricted to `GET`/`HEAD`/`OPTIONS`, and per-route MITM hooks that can match
`host = "api.github.com"`, `methods = ["POST"]`, `path_prefixes = [...]`. That is precisely the shape the
question asks for. Three reasons not to take it: it is behind `features.network_proxy`, it is beta, and
permission profiles "do not compose with the older sandbox settings" — adopting it means abandoning
`sandbox_mode` / `sandbox_workspace_write`, which is the contract cogwork's Operation policy currently
projects. It is also Codex-only. Its own README concedes that DNS rebinding is hard to prevent.

**Verdict: real, and not supported in a form cogwork should adopt today.** Say so plainly rather than
listing it as an option.
