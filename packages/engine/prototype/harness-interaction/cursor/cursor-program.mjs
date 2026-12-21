// PROTOTYPE (#1781), not for a pull request. The Cursor program: the process
// of Cogwork that imports `@cursor/sdk`. The agent loop and the shell of the
// agent run in this process, so the driver starts it in the work folder.
//
// It speaks JSON-RPC 2.0 with the driver, one JSON object on each line.
//   driver -> program, requests:  open, send, steer, cancel
//   program -> driver, notices:   delta, runDone, background
//   program -> driver, requests:  approval, toolCall (the id starts with `program-`)
//   the end of stdin:             the stop of the program
//
// The API key comes in the params of `open`, on stdin: the shell of the agent
// gets the environment and the command line of this process.
import { createInterface } from "node:readline";

import { loadSdk } from "./sdk-seam.mjs";
import { errorOf, toJson } from "./sdk-surface.mjs";

// stdout carries the lines of the protocol only, and the SDK can print.
const writeLine = process.stdout.write.bind(process.stdout);
process.stdout.write = process.stderr.write.bind(process.stderr);
console.log = console.info = console.debug = console.warn = console.error;

const tell = (message) => writeLine(`${JSON.stringify({ jsonrpc: "2.0", ...message }, toJson)}\n`);

/** `sending`: the promise of the run in progress, so that a cancel also reaches a run that `send` did not return yet. */
const live = { sdk: undefined, agent: undefined, sending: undefined };

const cancelRun = async () => (await live.sending)?.cancel();

const asks = new Map();
const askDriver = (method, params) => {
  const id = `program-${asks.size + 1}`;
  const answer = Promise.withResolvers();
  asks.set(id, answer);
  tell({ id, method, params });
  return answer.promise;
};

const askApproval = async (request) => {
  const { approved, reason } = await askDriver("approval", { request });
  return approved ? { kind: "approved" } : { kind: "rejected", reason };
};

/** TE-02: each Cogwork Tool is a custom tool, and its callback sends the call to the adapter. */
const customToolsOf = (tools) =>
  Object.fromEntries(
    tools.map(({ name, description, inputSchema }) => [
      name,
      {
        description,
        inputSchema,
        execute: (input, context) => askDriver("toolCall", { tool: name, input, toolCallId: context?.toolCallId }),
      },
    ]),
  );

/** With no approval callback, the SDK asks for nothing: that is the mode `bypassPermissions`. */
const approvalOf = (permissionMode) => (permissionMode === "bypassPermissions" ? {} : { onToolApproval: askApproval });

const methods = {
  open: async ({ apiKey, model, cwd, stateDir, permissionMode, tools = [] }) => {
    const sdk = await loadSdk({ work: cwd, state: stateDir, secrets: [apiKey] });
    live.sdk = sdk;
    // No return value in a callback: see `onDelta`.
    await sdk.backgroundShells.watch({
      onStarted: (shell) => {
        tell({ method: "background", params: { event: "started", ...shell } });
      },
      onEnded: (shell) => {
        tell({ method: "background", params: { event: "ended", ...shell } });
      },
    });
    live.agent = await sdk.Agent.create({
      apiKey,
      model: { id: model },
      local: {
        cwd,
        store: new sdk.JsonlLocalAgentStore(stateDir),
        // TS-27: a live run loads no settings file, hook, rule or MCP server of the person.
        settingSources: [],
        ...approvalOf(permissionMode),
        ...(tools.length > 0 ? { customTools: customToolsOf(tools) } : {}),
      },
    });
    return { agentId: live.agent.agentId };
  },

  send: async ({ prompt }) => {
    const sending = live.agent.send(prompt, {
      // No return value: the answer of a callback goes into a Recording when it is not `undefined`.
      onDelta: ({ update }) => {
        tell({ method: "delta", params: { update } });
      },
    });
    live.sending = sending;
    const run = await sending;
    const done = (outcome) => {
      if (live.sending === sending) live.sending = undefined;
      tell({ method: "runDone", params: { runId: run.id, ...outcome } });
    };
    run.wait().then(
      (result) => done({ result }),
      (error) => done({ error: errorOf(error) }),
    );
    return { runId: run.id };
  },

  steer: async ({ text }) => ({ outcome: await (await live.sending).steer(text) }),

  cancel: async () => {
    await cancelRun();
    return null;
  },
};

const onAnswer = ({ id, result, error }) => {
  const answer = asks.get(id);
  if (error) return answer?.reject(new Error(error.message));
  answer?.resolve(result);
};

const onMessage = (message) => {
  if (message.method === undefined) return onAnswer(message);
  const method = methods[message.method];
  if (!method) return tell({ id: message.id, error: { code: -32601, message: `No method ${message.method}` } });
  // Not awaited: a cancel comes while `send` waits.
  method(message.params ?? {}).then(
    (result) => tell({ id: message.id, result }),
    (error) => tell({ id: message.id, error: { code: -32000, message: errorOf(error).message, data: errorOf(error) } }),
  );
};

const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
lines.on("line", (line) => onMessage(JSON.parse(line)));
lines.on("close", async () => {
  await cancelRun().catch(() => undefined);
  await live.sdk?.backgroundShells.stopAll();
  await live.agent?.close();
  // The SDK keeps handles open, so the program must end itself, after the last line is out.
  writeLine("", () => process.exit(0));
});
