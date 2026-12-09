# Sign-in and terms: the facts, and the answers of the maintainer

Part of [the Claude Code adapter on the Claude Agent SDK](./claude-agent-sdk-adapter.md).

This part gives the texts of Anthropic, what Cogwork does, what t3code does, the two questions, and
the answers that the maintainer gave on 2026-12-09. The agent did not decide them. It is not legal
advice.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs on 2026-12-09, **[I]** inference,
**[disk]** read in the files of the T3 Code app that is installed on this machine.

## What Anthropic writes

From the [Agent SDK overview](https://docs.claude.com/en/api/agent-sdk/overview) [D]:

1. "Unless previously approved, Anthropic does not allow third party developers to offer claude.ai
   login or rate limits for their products, including agents built on the Claude Agent SDK. Use the
   API key authentication methods described in the Quickstart instead."
2. "Use of the Claude Agent SDK is governed by Anthropic's Commercial Terms of Service, including when
   you use it to power products and services that you make available to your own customers and end
   users".
3. Branding, for a partner that integrates the SDK. Allowed: "Claude Agent", "Claude" in a menu that
   has the label "Agents", and "{YourAgentName} Powered by Claude". Not permitted: "'Claude Code' or
   'Claude Code Agent'". "Your product should maintain its own branding and not appear to be Claude
   Code or any Anthropic product."

From [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance) of Claude Code [D]:

4. "preinstalling or running Claude Code in your products or services (e.g. in hosted sandboxes or
   other agent infrastructure) requires agreeing to our Commercial Terms of Service". The conditions:
   the binary "must not be modified", no authentication method is removed or restricted, and the
   customer "may not pay for, resell, or intermediate Claude usage on their end users' behalf".
5. "You can accurately say, in plain text, that your product has Claude Code preinstalled or that it
   runs Claude Code."
6. "Developers building products or services that interact with Claude's capabilities, including those
   using the Agent SDK, should use API key authentication through Claude Console or a supported cloud
   provider. Anthropic does not permit third-party developers to offer Claude.ai login into their own
   applications, or to route requests through Free, Pro, Max, or Ultra plan credentials on behalf of
   their users. Moreover, developers may not collect, store, or intermediate Claude.ai credentials or
   session tokens — sign-in to a Claude account must complete through Anthropic's own flow."
7. "Nor does it prevent an end user from signing in to the unmodified Claude Code binary with their own
   Claude subscription, including where a platform hosts Claude Code as described under Can customers
   offer Claude Code in their products? above."
8. "Advertised usage limits for Pro, Max, and Ultra plans assume ordinary, individual usage of Claude
   Code and the Agent SDK."
9. "For questions about permitted authentication methods for your use case, please contact sales."
   "Anthropic reserves the right to take measures to enforce these restrictions and may do so without
   prior notice."

The earlier research of Cogwork,
[the ToS reality, per provider](./provider-auth-landscape-the-tos-reality-per-provider.md) (2026-08-05),
quotes an earlier text of point 6 and gives the dates when Anthropic enforced it. Point 7 and the
sentence "Moreover, …" of point 6 are not in that quote [S].

## What Cogwork does

- **Host login** is the default mode of the Claude Code Harness. The glossary says: "Authentication
  owned by the Claude Code installation on the Runtime Host. Cogwork never injects an API key or auth
  token." The person signs in with `claude auth login` [S, `packages/claude-code`].
- The two other modes use an API key: Anthropic BYOK and Ramp Router [S].
- Cogwork starts the `claude` binary that the person installed. It does not change the binary [S].

## What changes with the SDK, and what does not

| Subject                       | The CLI route today                                                | An adapter on the SDK                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| The binary                    | The installed `claude`, not changed.                               | The same binary, through `pathToClaudeCodeExecutable` [R].                                                              |
| The sign-in                   | The CLI reads its own sign-in. No credential goes through Cogwork. | The same. The CLI process got no token variable from the probe or the SDK [R].                                          |
| Code of Anthropic in Cogwork  | None.                                                              | The SDK package, 5.3 MB, under the Commercial Terms (point 2) [S]. It runs in the daemon process.                       |
| The text that names the route | Points 4, 5 and 7 are about a product that runs Claude Code.       | Points 1, 2, 3 and 6 name the Agent SDK.                                                                                |
| The name in the product       | "runs Claude Code" is permitted in plain text (point 5).           | "Claude Code" is not permitted for an SDK integration (point 3). The Harness has the name "Claude Code" in Cogwork now. |

## What t3code does

t3code is a product with an MIT license. The maintainer asked how it handles the two points.

**The sign-in.** t3code builds on the SDK and keeps the subscription sign-in as its default.

- Its sign-in methods are "Claude subscription", "Anthropic Console" and "Single sign-on", with
  `defaultMethodId: "claudeai"` [S, `apps/server/src/provider/ClaudeAuth.ts`].
- It runs `claude auth login --claudeai`, shows the link that the CLI wants to open, and gives only
  the one-time code to the CLI. "Sign-in runs the unmodified `claude auth login` and only passes the
  one-time code from claude.ai to its stdin. T3 Code never reads, stores, or sends Claude's
  credentials: success is the CLI's exit code plus `claude auth status`." [S]
- It gives the SDK the CLI that the person installed. "The SDK always receives the user's Claude
  executable, so its bundled binaries are unused." [S, `pnpm-workspace.yaml`]
- "Your subscriptions. T3 Code does not resell tokens. It drives the agents you are already signed in
  to." [S, `README.md`]
- T3 Code (Beta) 0.1.13 has the SDK 0.3.321 in its server bundle and no Claude binary. Its settings
  for the Claude instance hold `binaryPath`, `homePath`, `customModels` and `launchArgs`: no key and
  no token [disk].
- The repository has no statement that Anthropic approved this [S, `README.md` and `docs`]. So it is
  the position of one product, not evidence of a permission.

**The name.** t3code uses two names, each for a different thing [S].

- "Claude" is the agent that a person picks: `PROVIDER_DISPLAY_NAMES` maps the driver `claudeAgent` to
  "Claude" (`packages/contracts/src/model.ts`). A comment in the contracts says: "The agent, as the
  user knows it: "Claude", "Codex", "Grok Build"".
- "Claude Code" is the installed CLI that t3code drives: the install and setup steps, the session
  import, the usage label, the README, and the user document ("T3 Code drives your Claude Code
  installation, login, skills, and plugins").

## The first question, and its answer

**Does the Claude Code Harness keep Host login as its default mode when Cogwork builds on the Claude
Agent SDK?**

**Answer of the maintainer, 2026-12-09: yes, as t3code does.** Cogwork builds on the SDK, starts the
unmodified CLI of the person, and keeps Host login as the default mode.

The texts do not answer it for the case of Cogwork. Point 1 and point 6 say that a product on the SDK
uses an API key. Point 7 says that a person can sign in to the unmodified binary with a subscription
where a platform runs Claude Code. On the SDK route Cogwork does the two things at the same time: it
builds on the SDK, and it starts the unmodified binary with the sign-in of the person.

The answers that were possible, and what each one does to the transport:

| Answer                                                         | Result for the transport                                                                                                                                 |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep Host login on the SDK, as t3code does.                    | The adapter of Cogwork uses the SDK.                                                                                                                     |
| Ask Anthropic first (point 9).                                 | Until the answer, the adapter of Cogwork talks to the CLI directly. The wire is the same, so the adapter changes its client later and not its shape [R]. |
| Do not build on the SDK.                                       | The adapter of Cogwork talks to the CLI directly. Cogwork writes the control requests itself.                                                            |
| Host login only on the CLI, and the SDK for the API-key modes. | Two clients for one Harness. This note does not recommend it: it doubles the code and the tests [I].                                                     |

## The second question, and its answer

**Point 3 does not permit the name "Claude Code" for a product that integrates the SDK. What does
Cogwork do with the name of the Harness?**

**Answer of the maintainer, 2026-12-09: two names, as t3code does.** "Claude" is the agent that a
person picks. "Claude Code" is only the installed CLI that Cogwork drives: its installation, its
version, and its sign-in. The chat spec and the glossary of `packages/claude-code` must use the two
names in this way.

What the two answers ask of the build [I, from points 4, 6 and 7 and from t3code]:

- Cogwork starts the Claude Code that the person installed, and does not change it. It does not use
  the binary that the SDK can bring.
- The sign-in is `claude auth login` of that CLI. Cogwork does not read, store or send its
  credentials.
- Cogwork does not remove a sign-in method of the CLI, and does not pay for or resell usage.
