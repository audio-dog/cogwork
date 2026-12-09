# The sign-in

Part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference.

## What the SDK accepts

- **An API key only** [S, `options.d.ts`, `auth/login.d.ts`]. Each call takes an `apiKey` option.
  When it is absent, the SDK looks in the environment (`CURSOR_API_KEY`), then in the file of its own
  sign-in.
- **It does not use the sign-in of the Cursor CLI or of the editor** [R]. On this machine the CLI was
  signed in, and `Cursor.auth.status()` answered `logged-out`.
- **`Cursor.auth.login()` is a browser sign-in** [S, R]. The person signs in on a page of Cursor. The
  SDK then makes a user API key with a name, and drops the session of the browser. The default life
  of the key is 90 days. The default store is the file `~/.cursor/sdk/auth.json`; the caller can
  give its own store.
- **`Cursor.auth.logout()` deletes the local credential only** [S]. The key is valid until it
  expires, unless the person deletes it on the API keys page of the Cursor dashboard.

## What t3code does

Read in `packages/provider-cursor/src/server/auth.ts`, `credentialStore.ts`, `driver.ts`, and
`src/client.ts`, and in `docs/user/providers-grok.md` of t3code [S, D].

| Part         | t3code                                                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Methods      | A browser sign-in, or a pasted API key. The key is a secret field, `CURSOR_API_KEY`, in the settings of the provider.                                                                 |
| Precedence   | The pasted key overrides the sign-in. While a key is set, t3code refuses the sign-in and the sign-out.                                                                                |
| Sign-in call | `Cursor.auth.login` with `openBrowser: false`, a key name `T3 Code - <name>`, the default life of 90 days, and a limit of 5 minutes. t3code shows the page address in its own window. |
| Store        | A store of t3code for each provider instance. Not the file of the SDK. The sign-in goes to memory first, and t3code saves it only when the sign-in completes.                         |
| Check        | After the save, t3code asks the service about the key. If the service rejects it, t3code clears the store.                                                                            |
| Use          | t3code gives the key to each SDK call. The SDK never looks for a key by itself.                                                                                                       |
| Expiry       | A key that expired counts as "not signed in".                                                                                                                                         |
| Sign-out     | Stops the running threads of the instance and clears the store. The user document tells the person to delete the key on the dashboard to revoke it early.                             |

## The answer of the maintainer, 2026-12-09

The probe could not run with no credential. The first plan was one sign-in of the SDK with a short
key life. The maintainer answered:

> I think we should emulate how t3code also handles this. In t3code you can either sign in or paste a
> cursor API key.

So the Cursor Harness of Cogwork has the two methods of t3code: a browser sign-in, and a pasted API
key. This is a product decision of the maintainer. The strength of the borrow is **a borrow**: one
application chose it, and the SDK is made for the two methods.

## What the probe does

`cursor-credential.mjs` follows each row of the table [R]:

- `sign-in` ran one time, with the default key life. The service made the key "Cogwork - live-turn
  probe" for the account of the maintainer. It expires on 2027-03-09.
- The store is `~/.cogwork-probe/cursor-sdk/sign-in.json`: a file with mode `0600` in a folder with
  mode `0700`, outside each repository. The store class is `FileCredentialStore` of the SDK, with a
  path of the probe.
- `paste` reads a key with no echo, or from stdin. A key that the service rejects is not saved: a
  false key got `AuthenticationError: Invalid User API Key`. A real key was not pasted.
- The adapter gives the key to `Agent.create`. No case set `CURSOR_API_KEY`, and no case used the
  file of the SDK.

To remove the credential of the probe: `node cursor-credential.mjs sign-out`, then delete the key
"Cogwork - live-turn probe" on the API keys page of the Cursor dashboard.

## What it means in Cogwork

- **Host login is not possible for this Harness on the SDK** [R]. Cogwork has two authentication modes
  for a Harness: `host` and `byok` [S, `packages/engine/src/harness.ts:78`]. The Cursor Harness of
  today declares `host` only [S, `packages/cursor-acp/src/harness.ts:386`]. For Claude Code and
  Codex, the maintainer decided that Host login stays. For Cursor, the SDK leaves no such choice.
- **The key belongs in the Credential store** [I]. Cogwork has this path for a provider key: the
  person stores the key, and the runner gives it to the sandbox of the Run as a `SecretRef`
  [S, `packages/claude-code/GLOSSARY.md`, "Anthropic BYOK"]. A Cursor key from a paste, and a Cursor
  key from a browser sign-in, are the same kind of secret. This is **A bundle names a secret; the
  engine holds it**.
- **Cogwork gives the key explicitly** [I]. The child process that loads the SDK gets the key as the
  `apiKey` option. It does not set `CURSOR_API_KEY`, and it does not use `~/.cursor/sdk/auth.json`.
  This is **Explicit over ambient**: a key that the SDK finds on the machine must not decide which
  account a Run uses.
- **The readiness check asks the service** [I]. `Cursor.me({ apiKey })` gives the name of the key and
  the account [R]. A key of a sign-in has an expiry date, so the check can tell the person before the
  key expires.

## Not decided here

- Where the person signs in: the settings of the desktop app, `cogwork login`, or the two. This
  belongs to the chat feature set.
- The name of the mode in the glossary. `byok` fits a pasted key. A browser sign-in that makes a key
  is a new case for that term.
- A team key or a service account key (`teamId`). No feature asks for it.
