## 4. Option 2 — deny at the credential layer

**The permission separation is real.** GitHub's
[permissions reference for fine-grained PATs](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens)
lists "Contents" and "Pull requests" as separate repository permissions, and the App permissions object
(`docs.github.com/en/rest/apps/apps`) has separate `contents` and `pull_requests` keys. `Contents: write`
plus `Pull requests: none` is an expressible token.

[Create a pull request](https://docs.github.com/en/rest/pulls/pulls#create-a-pull-request) requires
exactly one permission set: `"Pull requests" repository permissions (write)`. `POST /repos/{o}/{r}/pulls`
appears nowhere in the Contents table.

**Nothing the implement Run legitimately does needs it.** Reading PR review threads —
`GET .../pulls`, `.../pulls/{n}/comments`, `.../reviews`, `.../reviews/{id}/comments`, `.../files` — needs
only `Pull requests: read`. `GET .../pulls/{n}` is satisfied by `Contents: read` alone. Pushing to an
existing PR branch is `Contents: write`. Issue comments
(`POST /repos/{o}/{r}/issues/{n}/comments`) and labels accept **either** `Issues: write` or
`Pull requests: write` — the endpoint requirement is an OR, and GitHub does not document a separate rule
for PR-shaped issues.

**No documented bypass.** Every `/pulls` entry under Contents is a merge or a read
(`PUT .../merge`, `PUT .../merge-async`, `GET .../pulls/{n}`) — never a create. GitHub publishes no
support for `git push -o` / push options, and nothing equivalent to GitLab's
`-o merge_request.create`; the documented ways to open a PR are the web "Compare & pull request" banner,
`gh pr create`, GitHub Desktop, and the API
([creating a pull request](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request)).
The GraphQL reference publishes no per-mutation permission note for `createPullRequest` at all, so there
is no doc claiming a different requirement — and none claiming an identical one.

**Injection is the hard part, and it is harder than it looks.** cogwork does not give the agent a token
today. It gives it `HOME`:

- Codex inherits an explicit allowlist — `HOME`, `PATH`, `CODEX_HOME`, `XDG_*`, `USER`, `SHELL`, `TMPDIR`,
  locale (`packages/codex-cli/src/harness.ts:236-253`). `GH_TOKEN` and `GITHUB_TOKEN` are already scrubbed.
- Cursor scrubs them by name (`packages/cursor-acp/src/harness.ts:315`).
- **Claude Code scrubs only `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN`**
  (`packages/claude-code/src/harness.ts:35`, `:60`). Any `GH_TOKEN` in the daemon's environment is
  inherited by the Claude Code Harness. That asymmetry is a defect regardless of this question.

With `HOME` inherited, `gh` reads `~/.config/gh/hosts.yml` and authenticates as the human. PR #467 is
authored by `taylorfsteele`, not by a bot — that is the proof. Codex's own
`shell_environment_policy` can strip variables, and its defaults already exclude `*KEY*`, `*SECRET*`,
`*TOKEN*` unless `ignore_default_excludes` (default `true`) is turned off
(`.repos/codex/codex-rs/protocol/src/shell_environment.rs`) — but stripping the environment changes
nothing while `hosts.yml` is readable. **The whole filesystem stays readable under `workspace-write`.**

So a per-stage token means: set `GH_CONFIG_DIR` to a Run-private directory, write a `hosts.yml` there
holding a narrowly scoped token, and stop inheriting the human's `HOME` for `gh`
(`GH_TOKEN` > `GITHUB_TOKEN` > `hosts.yml`, per
[gh help environment](https://cli.github.com/manual/gh_help_environment); `gh auth token` prints the
environment token when one is set — verified empirically on gh 2.93.0, not documented).

GitHub App installation tokens are the clean source: `POST /app/installations/{id}/access_tokens` takes an
optional `permissions` body, "The installation access token cannot be granted permissions that the app was
not granted", and tokens "expire one hour from the time you create them"
([create an installation access token](https://docs.github.com/en/rest/apps/apps#create-an-installation-access-token-for-an-app)).

**Verdict.** It holds against a motivated-but-not-malicious agent — a 403 is a wall, not a nudge, and it
covers every bypass path in §3.4 at once, on all three Harnesses. But the build cost is a GitHub App, a
credential-store change, a per-Run `GH_CONFIG_DIR`, and giving up "the agent uses your own `gh` login" —
which is currently how every workspace works. It also breaks the moment a workspace authenticates with a
classic PAT, which has no fine-grained split. **Right answer eventually; wrong answer first.**
