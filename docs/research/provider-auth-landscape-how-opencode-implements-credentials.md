## 3. How opencode implements credentials (vendored source)

All paths relative to `.repos/opencode`.

**Storage.** Credentials live as rows in opencode's global SQLite database
(`packages/core/src/credential.ts`, table in `packages/core/src/credential/sql.ts`), not a JSON
file. The value is a tagged union (`packages/schema/src/credential.ts`):

- `Credential.OAuth` — `{ type: "oauth", methodID, access, refresh, expires, metadata? }`
- `Credential.Key` — `{ type: "key", key, metadata? }`

One credential per integration: `Credential.create` deletes any existing row for the integration
inside the same transaction before inserting.

**Integration registry.** `packages/core/src/integration.ts` defines three method kinds — `oauth`,
`key`, `env`. Plugins register an `OAuthImplementation` with `authorize()` (returns a URL +
instructions + a `callback` effect that resolves to a `Credential.OAuth`) and an optional
`refresh()`. `connection.resolve()` returns usable credential material and transparently runs
`refresh` when `expires` has passed, persisting the rotated token.

**Auto-generated key/env methods.** `packages/core/src/plugin/models-dev.ts` walks the models.dev
catalog and registers a `key` method plus an `env` method (with the provider's documented env-var
names) for *every* provider — so "paste an API key" support for ~150 providers costs zero
provider-specific code. OAuth is opt-in per provider plugin.

**Shipped OAuth implementations** (this snapshot ships exactly two in core):

- **OpenAI ChatGPT** (`packages/core/src/plugin/provider/openai.ts`): browser PKCE against
  `https://auth.openai.com/oauth/authorize` with a localhost:1455 callback server, and a headless
  device-code variant against `/api/accounts/deviceauth/*`. Extracts `chatgpt_account_id` from
  the JWT claims into credential metadata; refresh via `grant_type=refresh_token`.
- **OpenCode Console** (`packages/core/src/plugin/provider/opencode.ts`): RFC 8628 device flow
  (`/auth/device/code` → poll `/auth/device/token`, handling `authorization_pending` /
  `slow_down`), then fetches user + org for metadata. Also the pattern for their hosted gateway:
  after OAuth, provider/model config is fetched server-side from `/api/config`.
- Anthropic OAuth: **absent** (removed in 1.3.0 per their docs, § 2 above). GitHub Copilot OAuth
  in the current release goes through a partner OAuth app (see PR #19350); the copilot plugin in
  this snapshot (`packages/core/src/plugin/provider/github-copilot.ts`) is catalog/endpoint
  routing only.

**Model catalog.** `packages/core/src/models-dev.ts` fetches `${source}/api.json` where source
defaults to `https://models.opencode.ai` (their mirror of models.dev), caches to
`~/.cache/opencode/models.json` with a 5-minute TTL and hourly background refresh, uses a
cross-process file lock to prevent racing CLIs, and falls back to a bundled snapshot
(`OPENCODE_MODELS_DEV`) when offline. Env overrides: `OPENCODE_MODELS_URL`,
`OPENCODE_MODELS_PATH`, `OPENCODE_DISABLE_MODELS_FETCH`.

---
