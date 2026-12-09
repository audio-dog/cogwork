# Sign-in and terms: the facts, and the answer of the maintainer

Part of [the Codex adapter on `codex app-server`](./codex-app-server-adapter.md).

This part gives the text of OpenAI, what Cogwork does, what t3code does, the question, and the answer
that the maintainer gave on 2026-12-09. The agent did not decide it. It is not legal advice.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs on 2026-12-09, **[I]** inference.

## What OpenAI writes

From [Codex App Server](https://developers.openai.com/codex/app-server) [D]:

1. "Codex app-server is the interface Codex uses to power rich clients (for example, the Codex VS
   Code extension). Use it when you want a deep integration inside your own product:
   authentication, conversation history, approvals, and streamed agent events."
2. At the start of the part "Auth endpoints": "If you’ve built a local or open-source application
   using Codex app-server authentication, you can continue using it, though we recommend migrating
   to Sign in with ChatGPT so users have greater control over and visibility into their usage."
3. In the same paragraph: "App-server authentication has never been permitted for commercial or
   hosted services. We launched Sign in with ChatGPT to support these use cases".
4. The sign-in modes of the app-server: an API key; "ChatGPT managed", where "Codex owns the ChatGPT
   OAuth flow, persists tokens, and refreshes them automatically"; and "ChatGPT external tokens",
   "experimental and intended for host apps that already own the user’s ChatGPT auth lifecycle".
5. "Use `clientInfo.name` to identify your client for the OpenAI Compliance Logs Platform. If you
   are developing a new Codex integration intended for enterprise use, please contact OpenAI to get
   it added to a known clients list."

The Codex source has the Apache License 2.0 [S, `.repos/codex/LICENSE`].

The earlier research of Cogwork,
[the ToS reality, per provider](./provider-auth-landscape-the-tos-reality-per-provider.md)
(2026-08-05), does not have points 2 and 3. It says that the partner program "Sign in with ChatGPT"
gives the identity only. t3code now gets a token for model use from that sign-in (see below) [S].

## What Cogwork does

- **Host login** is the one mode of the Codex Harness. The glossary says: "Codex CLI owns
  authentication through its host login; Cogwork's credential store is not consulted"
  [S, `packages/codex-cli/GLOSSARY.md`]. The person signs in with `codex login`.
- Cogwork starts the `codex` binary that the person installed. It does not change the binary [S].

## What changes with the app-server, and what does not

| Subject                                                        | `codex exec` today                                                                 | An adapter on the app-server                                                                                                                                                |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The binary                                                     | The installed `codex`, not changed.                                                | The same binary, with the argument `app-server` [R].                                                                                                                        |
| The sign-in                                                    | The CLI reads its own sign-in in `CODEX_HOME`. No credential goes through Cogwork. | The same. The probe sent no sign-in request, and the process got no token variable [R].                                                                                     |
| The sign-in requests of the app-server (`account/login/start`) | Not present.                                                                       | Present in the protocol. The probe does not use them. An adapter of Cogwork does not need them: `account/read` reads the state, and the person signs in with `codex login`. |
| The text that names the route                                  | None in the page above.                                                            | Points 2 and 3 name "Codex app-server authentication".                                                                                                                      |
| What OpenAI sees                                               | The client of `codex exec`.                                                        | `clientInfo.name` of `initialize`, which Cogwork sets (point 5). The probe sent `cogwork_live_turn_probe`.                                                                  |

The runs of this ticket used the Codex configuration of this machine, which has the model provider
`ramp-router`. No run used a ChatGPT sign-in as the model provider.

## What t3code does

t3code is a product with an MIT license.

- Its README says: install the Codex CLI "and run `codex login`". "If an agent is set up on your
  computer, T3 Code can control it." [S, `.repos/t3code/README.md`]
- For the Codex of the person, it starts `codex app-server` and reads the sign-in with
  `account/read`. It can start the sign-in of the CLI through `account/login/start`, with the types
  `chatgpt`, `chatgptDeviceCode` and `apiKey` [S, `apps/server/src/provider/CodexCliAuth.ts`].
- It has a second Codex provider with its own "Sign in with ChatGPT": an OAuth flow at
  `auth.openai.com` with the scope `chatgpt.tokens.use.direct`
  [S, `apps/server/src/provider/CodexChatGptAuth.ts`, `Drivers/CodexManagedProvider.ts`]. This is
  the route that point 3 names for a commercial or hosted service. The agent read only the
  constants of these files.

## The question, and its answer

**OpenAI writes that "app-server authentication has never been permitted for commercial or hosted
services", and that a local or open-source application can continue to use it. Does the Codex
Harness keep Host login as its mode when Cogwork drives `codex app-server`?**

The text does not answer it for the case of Cogwork. Cogwork is a local application. It does not
sign a person in through the app-server: the person signs in to the CLI, and Cogwork starts that
CLI. If "app-server authentication" means the sign-in requests of the protocol, Cogwork does not
use it. If it means each use of a ChatGPT sign-in through the app-server, the answer depends on
what Cogwork is: a local application, or a commercial service. The maintainer knows that.

**Answer of the maintainer, 2026-12-09: yes, as t3code does for the installed Codex. Cogwork is a
local application.** The Codex Harness keeps Host login on `codex app-server`.

The answers that were possible, and what each one does to the transport:

| Answer                                                                         | Result for the transport                                                                                                                                                                                               |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep Host login on the app-server, as t3code does for the Codex of the person. | **Chosen.** The adapter of Cogwork uses the app-server. The spec says that Cogwork is a local application, that the person signs in with `codex login`, and that Cogwork does not read, store or send the credentials. |
| Ask OpenAI first, or join the partner program for Sign in with ChatGPT.        | The technical result does not change. The Codex part of the chat waits for the answer, or uses an API key until then.                                                                                                  |
| Do not use the app-server with a ChatGPT sign-in.                              | The chat on Codex needs an API key. `codex exec` has no steer and no wait, so it is not a second route for the chat.                                                                                                   |

What the answer asks of the build [I, from points 2, 3 and 5 and from t3code]:

- Cogwork starts the Codex CLI that the person installed, and does not change it.
- The sign-in is `codex login` of that CLI. Cogwork does not read, store or send its credentials,
  and does not give a token to the app-server (`chatgptAuthTokens`).
- `clientInfo.name` of `initialize` names Cogwork, with one fixed value.
- The answer depends on the fact that Cogwork is a local application. If Cogwork becomes a
  commercial or hosted service, point 3 applies, and the question opens again.
