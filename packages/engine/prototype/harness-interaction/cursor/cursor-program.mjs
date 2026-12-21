// PROTOTYPE (#1781), not for a pull request. The Cursor program: the process
// of Cogwork that imports `@cursor/sdk`. The agent loop and the shell of the
// agent run in this process, so the driver starts it in the work folder.
//
// It speaks JSON-RPC 2.0 with the driver, one JSON object on each line.
//   driver -> program, requests:  open, send, cancel
//   program -> driver, notices:   delta, runDone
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
const live = { agent: undefined, sending: undefined };

const cancelRun = async () => (await live.sending)?.cancel();

const rejectEachTool = async () => ({ kind: "rejected", reason: "This run approves no tool call." });

const methods = {
  open: async ({ apiKey, model, cwd, stateDir }) => {
    const sdk = await loadSdk({ work: cwd, state: stateDir, secrets: [apiKey] });
    live.agent = await sdk.Agent.create({
      apiKey,
      model: { id: model },
      local: {
        cwd,
        store: new sdk.JsonlLocalAgentStore(stateDir),
        // TS-27: a live run loads no settings file, hook, rule or MCP server of the person.
        settingSources: [],
        onToolApproval: rejectEachTool,
      },
    });
    return { agentId: live.agent.agentId };
  },

  send: async ({ prompt }) => {
    const sending = live.agent.send(prompt, {
      onDelta: ({ update }) => tell({ method: "delta", params: { update } }),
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

  cancel: async () => {
    await cancelRun();
    return null;
  },
};

const onMessage = (message) => {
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
  await live.agent?.close();
  // The SDK keeps handles open, so the program must end itself, after the last line is out.
  writeLine("", () => process.exit(0));
});
