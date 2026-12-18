# Cursor: a second Harness account

Part of [the prototype result](./second-harness-account-prototype.md). Labels: **[R]** ran, **[S]** read
in source, **[D]** read in docs, **[I]** inference. The terms are in the first section of that file.

## Case 13: two keys, and the sign-in

- `Cursor.auth.login({ openBrowser: false, store: new InMemoryCredentialStore(), apiKeyName, onLoginUrl })`
  gave the address `https://cursor.com/loginDeepControl?...` to the callback and opened no browser.
  After the approval it returned `apiKey`, `apiKeyExpiresAtMs` and `email`. **[R]**
- The end date of the key is 90 days after the sign-in. **[R]**
- The SDK wrote no file: `~/.cursor/sdk/auth.json` did not exist before or after. **[R]**
- The call has no time limit of its own in 20 minutes. It takes an `AbortSignal`. **[R]**
- `Cursor.me({ apiKey })` gave `apiKeyName`, `userId`, `userEmail` and `createdAt` for each key, with
  the name of each key. The two keys are different keys of one user. **[R]**

## Case 14: resume with key B

`Agent.create` with key A and a `JsonlLocalAgentStore`, one turn ("remember the word"), `close`. Then
`Agent.resume(agentId, { apiKey: keyB, model, local })` with the same store, and one turn. The agent
gave the word. **[R]**

- `Agent.resume` needs `model` for a local agent. With no `model` it fails: "Local SDK agents require
  an explicit `model`". **[R]**
- The native conversation of a local agent is in the local store, not at the service of Cursor. The
  key pays for the model call. So the account of a thread can change with no handoff, when the two
  accounts use one store. **[R]** for two keys of one user, **[I]** for two users.
