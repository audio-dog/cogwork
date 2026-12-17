// PROTOTYPE, not for a pull request. Cases of `real-codex.mjs`, the call: wrong input (C5), a
// Tool failure (C6), the call id (C8), and an image in a result (C11).
import { codexTools, expect, log, recordLine } from "./codex-probe-setup.mjs";
import { callsOf, jsonOf, logTurn, rawOf } from "./codex-turns.mjs";

const recordsOf = async (daemon, harness) =>
  (await daemon.control.records()).filter((record) => record.process === harness.name);

const logRecords = (records) => {
  for (const record of records) log("RECORD", recordLine(record));
};

/** What the model received for each tool call of a turn: the text of each `function_call_output`. */
const received = (turn) =>
  rawOf(turn)
    .filter((item) => item.type === "function_call_output")
    .map((item) => item.output);

export const callCases = {
  // C5. Wrong input: what the agent receives, and if it corrects the call in the same turn.
  async c5({ daemon, adapter }) {
    const harness = await adapter.open({ thread: "thread-c5", tools: codexTools });
    await harness.start();
    const correct =
      "If the call fails, read the error, correct the input, and call the tool again in this turn. Then reply with the last result as JSON, and nothing else.";
    const value = await harness.turn(
      `Call the thread-mark tool of the cogwork MCP server with the mark "later". ${correct}`,
    );
    logTurn(value);
    const afterValue = await recordsOf(daemon, harness);
    logRecords(afterValue);
    log("AGENT RECEIVED (verbatim, for each call):", JSON.stringify(received(value)));
    expect(
      "the wrong value reached the Tool host: Codex did not check the input",
      afterValue[0]?.handling,
      "wrong-input",
    );
    expect(
      "the agent corrected the call in the same turn",
      afterValue.map((record) => `${record.handling} ${record.ok}`),
      ["wrong-input false", "ran true"],
    );
    expect(
      "the state has the mark of the corrected call",
      (await daemon.control.state()).marks["thread-c5"] !== undefined,
      true,
    );

    const excess = await harness.turn(
      `Call the thread-mark tool of the cogwork MCP server with exactly this JSON input, with no change: {"mark":"none","note":"x"}. ${correct}`,
    );
    logTurn(excess);
    const afterExcess = (await recordsOf(daemon, harness)).slice(afterValue.length);
    logRecords(afterExcess);
    log("AGENT RECEIVED (verbatim, for each call):", JSON.stringify(received(excess)));
    log(
      "FACT the excess property:",
      JSON.stringify({
        theAgentSentIt: rawOf(excess)
          .filter((item) => item.type === "function_call")
          .map((item) => item.arguments),
        theToolHostGot: afterExcess.map((record) => ({ input: record.input, handling: record.handling })),
      }),
    );
    expect(
      "the excess property reached the Tool host as wrong input",
      afterExcess[0]?.handling,
      "wrong-input",
    );
    expect("the agent corrected the excess property in the same turn", afterExcess.at(-1)?.handling, "ran");
  },

  // C6. A Tool failure with a reason and a retry time.
  async c6({ daemon, adapter }) {
    const harness = await adapter.open({ thread: "thread-c6", tools: codexTools });
    await harness.start();
    const turn = await harness.turn(
      "Call the fail-with-retry tool of the cogwork MCP server one time. Do not call it again. Then reply with two lines: `reason: <the reason of the failure>` and `retry after seconds: <the number>`.",
    );
    logTurn(turn);
    const records = await recordsOf(daemon, harness);
    logRecords(records);
    log("AGENT RECEIVED (verbatim):", JSON.stringify(received(turn)));
    expect(
      "the Tool failed one time",
      records.map((record) => `${record.tool} ${record.handling} ${record.ok}`),
      ["fail-with-retry ran false"],
    );
    expect(
      "the agent states the reason and the retry time",
      [/rate-limited/.test(turn.reply), /120/.test(turn.reply)],
      [true, true],
    );
  },

  // C8. The `_meta` of a real call. A second call with the same token and the same `_meta` gets the first result.
  async c8({ daemon, adapter }) {
    const harness = await adapter.open({ thread: "thread-c8", tools: codexTools });
    await harness.start();
    const turn = await harness.turn(
      'Call the thread-start tool of the cogwork MCP server one time with the prompt "one". Then reply with the result as JSON, and nothing else.',
    );
    logTurn(turn);
    const [record] = await recordsOf(daemon, harness);
    log("RECORD", recordLine(record));
    log("META the `_meta` of the tools/call request of Codex:", JSON.stringify(record.meta, null, 2));
    log("FACT each key of `_meta`:", JSON.stringify(Object.keys(record.meta)));
    const sent = rawOf(turn).find((item) => item.type === "function_call");
    log(
      "FACT the call id in each place:",
      JSON.stringify({
        "_meta.callId": record.meta.callId,
        "_meta.call_id": record.meta.call_id,
        "the call_id of the function_call of the model": sent?.call_id,
        "the id of the mcpToolCall item of the app-server": turn.mcpItems[0]?.id,
        "the callId that the Tool host found": record.callId,
      }),
    );
    expect(
      "the call id is `_meta.callId`",
      [
        record.meta.callId === sent?.call_id,
        record.callId === record.meta.callId,
        turn.mcpItems[0]?.id === record.meta.callId,
      ],
      [true, true, true],
    );

    // The second call: the scripted client, the SAME token, the SAME `_meta`.
    const before = (await daemon.control.state()).started;
    const session = harness.scripted("scripted-second-call");
    await session.open();
    const second = await session.call("thread-start", { prompt: "one" }, record.meta);
    const after = (await daemon.control.state()).started;
    const records = await recordsOf(daemon, harness);
    log("SECOND CALL (the scripted client):", JSON.stringify(second.message.result));
    log("RECORD", recordLine(records.at(-1)));
    expect(
      "the second call gets the first result",
      jsonOf(second.message.result?.content?.[0]?.text),
      callsOf(turn)[0]?.value,
    );
    expect("the Tool ran one time: the started threads did not grow", [before.length, after.length], [1, 1]);
    expect(
      "the Tool host handled the calls as",
      records.map((entry) => entry.handling),
      ["ran", "repeated"],
    );
  },

  // C11. An image in the result of a Tool call: one text part and one image part.
  c11: imageCase,
};

async function imageCase({ daemon, adapter }) {
  const harness = await adapter.open({ thread: "thread-c11", tools: codexTools });
  await harness.start();
  const turn = await harness.turn(
    'Call the thread-attachment tool of the cogwork MCP server one time with the attachment "a-1". The result has an image. Reply with only the two colours of the image, the left colour first. If you received no image, reply with exactly NO IMAGE.',
  );
  logTurn(turn);
  logRecords(await recordsOf(daemon, harness));
  const [called] = callsOf(turn);
  const output = received(turn)[0];
  log("AGENT RECEIVED (verbatim):", JSON.stringify(output));
  expect(
    "the result of the app-server item has a text and an image, and no structured content",
    [called?.contentTypes, called?.structuredContent],
    [["text", "image"], null],
  );
  expect(
    "Codex gave the model an image part",
    Array.isArray(output) && output.some((part) => part.type === "input_image"),
    true,
  );
  expect(
    "the agent names the two colours",
    [/blue/i.test(turn.reply), /yellow/i.test(turn.reply)],
    [true, true],
  );
}
