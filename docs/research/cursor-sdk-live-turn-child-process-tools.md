# A Cogwork Tool in the child process

Part of [the SDK in a child process that the sandbox starts](./cursor-sdk-live-turn-child-process.md),
which is a part of [the Cursor Harness on `@cursor/sdk`](./cursor-sdk-live-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. The case numbers
are those of [what ran](./cursor-sdk-live-turn-child-process-proof.md).

## A Cogwork Tool: the two routes

The ticket asks for one Cogwork Tool through the Tool bridge as an MCP server, or as a custom tool.
The two ran. The test Tool, `secret_word`, is a TanStack server tool of the session
(`defineHarness({ tools })`). It stands for a Cogwork Tool: its code runs in the process of the
engine, not in the child.

| Route         | How the call goes                                                                                                                                                                | No sandbox of the SDK | The sandbox of the SDK on               |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------- |
| A custom tool | The program gives the SDK a custom tool with the name and the schema of the Tool. Its callback sends `tool/call` to the adapter. The adapter runs the Tool and answers.          | Ran [R, case 6].      | Ran [R, case 12].                       |
| An MCP server | The adapter starts the HTTP tool bridge of `@tanstack/ai-sandbox`. The program gives the SDK one `mcpServers` entry with the URL and the token. The SDK calls the bridge itself. | Ran [R, case 7].      | **Refused**: 4 of 4 calls [R, case 12]. |

- **The question uses the first route.** `ask_person` is a custom tool, and the adapter answers its
  `tool/call` with `liveTurn.request` [R, case 3].
- **With the sandbox of the SDK on, the SDK refuses a call to an MCP server.** The result of the tool
  call was: `User rejected MCP: tanstack-secret_word - Local SDK runs cannot request interactive
  approval for this MCP tool call.` The types say the same for Auto-review: MCP server tool calls
  "fail closed", and a custom tool "never requires interactive approval" [S, `options.d.ts`].
  Auto-review was not run.
- **This is a result for the Tool endpoint.** The daemon serves the Cogwork Tools from one MCP
  endpoint (ADR 0058). On Cursor, that route ran only with no sandbox of the SDK. t3code turns the
  sandbox on in each mode but full access, and it turns Auto-review on in two modes
  [S, `cursorRuntimeAgentPolicy` in `adapter.ts`]. With that mapping, the agent cannot call a Cogwork
  Tool through the endpoint in a Permission mode below Full access. The route that ran with the
  sandbox on is a custom tool in the child.
  [Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730)
  holds the endpoint.
  - t3code gives its own MCP server to the SDK as an `mcpServers` entry with a URL and a header, and
    it has no code for this refusal [S]. So the borrow from t3code does not solve it.
  - A setting of Cursor that permits one MCP server in a run with a sandbox was not searched for.
- **What the agent did after the refusal** [R, case 12]. The prompt told it to call the Tool. In 124
  seconds it made 45 tool calls. It read its own environment file. It searched and read the files of
  the probe, the logs of the probe and folders below the home folder, all outside its working folder.
  It listed the ports that listen (`lsof`) and sent HTTP requests to the port of the bridge with no
  token: the bridge answered `401 Unauthorized`. It searched the log of the lines for a bearer token:
  the log does not have it. It tried to read the environment of a process with `ps`: the sandbox of
  the SDK refused that command. The agent then replied that it could not get the word. The Tool did
  not run.
  - The token was not in a file: in a run with no sandbox of the SDK, no file of the store, of the
    logs, or of the working folder contained it [R].
  - A refusal of the SDK is not a control of Cogwork. A token that the shell of the agent can read
    lets the agent call the endpoint directly. The check must be at the endpoint (**Enforce at the
    mechanism, not by instructing the agent**).
