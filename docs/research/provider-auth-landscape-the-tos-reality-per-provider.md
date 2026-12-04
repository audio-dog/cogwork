## 2. The ToS reality, per provider

### Anthropic — written prohibition, enforced

The authoritative statement is the Claude Code [Legal and compliance page](https://code.claude.com/docs/en/legal-and-compliance)
(fetched 2026-08-05):

> "**OAuth authentication** is intended exclusively for purchasers of Claude Free, Pro, Max, Team,
> and Enterprise subscription plans and is designed to support ordinary use of Claude Code and
> other native Anthropic applications. … **Developers** building products or services that
> interact with Claude's capabilities, including those using the Agent SDK, should use API key
> authentication through Claude Console or a supported cloud provider. **Anthropic does not permit
> third-party developers to offer Claude.ai login or to route requests through Free, Pro, or Max
> plan credentials on behalf of their users.** Anthropic reserves the right to take measures to
> enforce these restrictions and may do so without prior notice."

That sentence describes exactly what a "log in with your Anthropic account" feature in
cogwork would be. The enforcement timeline:

- **Jan 2026** — Anthropic blocked consumer OAuth tokens used by opencode, Roo Code, Goose, and
  OpenClaw, and "tightened safeguards against spoofing the Claude Code harness"; some user
  accounts were suspended (reported by [autonomee.ai](https://autonomee.ai/blog/claude-code-terms-of-service-explained/)).
- **Feb 2026** — the prohibition above was published as documentation, closing the Agent SDK
  loophole.
- **Apr 3–4, 2026** — Boris Cherny (Head of Claude Code) announced subscriptions "will no longer
  cover usage on third-party tools like OpenClaw"; third-party use now requires prepaid **usage
  bundles** billed at API rates, or an API key ([The Verge](https://www.theverge.com/ai-artificial-intelligence/907074/anthropic-openclaw-claude-subscription-ban)).
- **May–Jun 2026** — a broader plan to move Agent SDK / `claude -p` / third-party usage to a
  separate credit pool was announced for June 15 and then **paused** ([digitalapplied.com summary](https://www.digitalapplied.com/blog/anthropic-claude-credit-overhaul-june-15-2026)).

opencode's own docs are blunt about the outcome ([providers.mdx](https://github.com/anomalyco/opencode),
vendored at `.repos/opencode/packages/web/src/content/docs/providers.mdx`):

> "There are plugins that allow you to use your Claude Pro/Max models with OpenCode. Anthropic
> explicitly prohibits this. Previous versions of OpenCode came bundled with these plugins but
> that is no longer the case as of 1.3.0."

And indeed the vendored source has **no** Anthropic OAuth — `.repos/opencode/packages/core/src/plugin/provider/anthropic.ts`
is catalog/header tweaks only.

### OpenAI — technically open, formally unaddressed

- Codex supports "Sign in with ChatGPT for subscription access" and API keys
  ([developers.openai.com/codex/auth](https://developers.openai.com/codex/auth)). The docs speak
  of the ChatGPT desktop app, Codex CLI, and IDE extension; the [help center](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan)
  says the ChatGPT Terms of Use govern, and mentions the Compliance API covering "supported Codex
  clients" — there is no statement either permitting or prohibiting unaffiliated clients.
- In practice the flow is wide open: the Codex CLI is Apache-2.0 open source with the OAuth
  client ID visible, and opencode ships the identical flow (same `auth.openai.com` issuer, client
  `app_EMoamEEZ73f0CkXaXp7hrann`, localhost:1455 callback, plus a device-code variant) with an
  honest `originator: "opencode"` parameter — see
  `.repos/opencode/packages/core/src/plugin/provider/openai.ts`. opencode's docs advertise
  ChatGPT Plus as usable "with zero setup" and there has been no OpenAI enforcement action
  analogous to Anthropic's.
- Note: OpenAI's separate "Sign in with ChatGPT" partner beta (Notion, Vercel) is **identity
  only** — it shares name/email, not model access ([Apps SDK auth](https://developers.openai.com/apps-sdk/build/auth)
  is likewise about apps inside ChatGPT, not BYO-subscription inference).

Net: medium risk. The mechanism works, is tolerated, and OpenAI's posture has been the opposite of
Anthropic's — but a policy flip would be within their rights since nothing authorizes it in writing.

### Google — the consumer OAuth door closed

Gemini CLI's "Login with Google" rode on Gemini Code Assist licenses. As of **June 18, 2026**,
the individual/Google AI Pro/Ultra tiers stopped serving Code Assist and Gemini CLI requests, and
"you can no longer use the Login with Google option"
([deprecation notice](https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals));
consumers are pointed at the Antigravity product family. What remains:

- **Gemini API key** from [AI Studio](https://aistudio.google.com/app/apikey) — the documented
  path for headless/third-party use ([gemini-cli auth docs](https://github.com/google-gemini/gemini-cli/blob/main/docs/get-started/authentication.mdx)).
- **Vertex AI / enterprise Code Assist** — OAuth exists but requires a GCP project and is scoped
  to Google's own surfaces.

For cogwork: Google is API-key-only.

### OpenRouter — the one provider that wants this

OpenRouter's [OAuth PKCE flow](https://openrouter.ai/docs/guides/overview/auth/oauth) is built for
exactly the "log in with your account" UX: redirect to `https://openrouter.ai/auth` with a
`callback_url` + S256 code challenge, then POST the code to
[`/api/v1/auth/keys`](https://openrouter.ai/docs/api/api-reference/oauth/exchange-authorization-code-for-api-key),
which returns a **user-controlled API key** (`sk-or-…`). No client registration, no client secret,
no refresh-token lifecycle — the exchanged artifact is a durable key the user can revoke from
their OpenRouter dashboard. OpenRouter publishes an [agent skill](https://github.com/OpenRouterTeam/skills/blob/main/skills/openrouter-oauth/SKILL.md)
telling developers to add this to their apps. One login yields 300+ models across every major lab,
billed to the user's OpenRouter credits.

### GitHub Copilot — partnership-gated subscription OAuth

GitHub [officially supports opencode with Copilot subscriptions](https://github.blog/changelog/2026-01-16-github-copilot-now-supports-opencode/)
(Jan 2026) via a GitHub device-login flow — proof that "bring your subscription to a third-party
harness" can be a sanctioned, partnered arrangement. The mechanics: device flow under a GitHub
App, then exchange the `ghu_` user token for a short-lived Copilot session token via
`api.github.com/copilot_internal/v2/token`; session tokens are scoped to an integration and the
API 403s without matching `Copilot-Integration-Id` headers ([opencode PR #19350 discussion](https://github.com/anomalyco/opencode/pull/19350),
where a maintainer notes "we have our own oauth app and we are required to use it"). Unpartnered
access lives off the `copilot_internal` endpoint — functional but gray. GitHub also allows
fine-grained PATs with the "Copilot Requests" permission as a documented non-OAuth path
([Copilot CLI auth](https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli)).

---
