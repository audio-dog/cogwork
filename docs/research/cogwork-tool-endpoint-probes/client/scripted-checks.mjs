// PROTOTYPE, not for a pull request. The checks of the endpoint that need no Harness. Each line of
// the output is one check: `PASS` or `FAIL`, then the fact. Run the daemon first:
//   COGWORK_PROBE_PORT=47730 node endpoint/daemon.ts
//   node client/scripted-checks.mjs http://127.0.0.1:47730
import { control, mcpSession } from "./mcp-client.mjs";

const origin = process.argv[2] ?? "http://127.0.0.1:47730";
const url = `${origin}/mcp`;
const daemon = control(origin);
const failures = [];

const check = (passed, fact, detail) => {
  if (!passed) failures.push(fact);
  console.log(
    `${passed ? "PASS" : "FAIL"} ${fact}${detail === undefined ? "" : `\n     ${JSON.stringify(detail)}`}`,
  );
};

const names = (listed) => listed.message.result.tools.map((tool) => tool.name).toSorted();
const base = [
  "thread-read",
  "thread-mark",
  "thread-start",
  "wait-seconds",
  "fail-with-retry",
  "outside-write",
];

const claudeToken = await daemon.issue({
  thread: "thread-claude",
  harness: "claude",
  process: "process-1",
  tools: [...base, "result"],
});
const codexToken = await daemon.issue({
  thread: "thread-codex",
  harness: "codex",
  process: "process-2",
  tools: [...base, "ask-person"],
});

// --- Case 2: the token ---
const noToken = await mcpSession({ url }).open();
check(noToken.status === 401, "a request with no token gets the HTTP status 401", {
  status: noToken.status,
  challenge: noToken.headers.get("www-authenticate"),
});
const wrongToken = await mcpSession({ url, token: "not-a-token" }).open();
check(wrongToken.status === 401, "a request with an unknown token gets the HTTP status 401");

const claude = mcpSession({ url, token: claudeToken, name: "scripted-claude" });
const codex = mcpSession({ url, token: codexToken, name: "scripted-codex" });
const opened = await claude.open();
await codex.open();
check(opened.status === 200, "a request with a token opens a session", opened.message.result);

// --- Case 3: the Tool list of each thread ---
const claudeList = await claude.list();
const codexList = await codex.list();
check(
  names(claudeList).includes("result") && !names(codexList).includes("result"),
  "one thread lists `result`, and one does not",
);
check(
  names(codexList).includes("ask-person") && !names(claudeList).includes("ask-person"),
  "one thread lists `ask-person`, and one does not",
  { claude: names(claudeList), codex: names(codexList) },
);
const read = claudeList.message.result.tools.find((tool) => tool.name === "thread-read");
check(read.annotations.readOnlyHint === true, "a Tool sends its annotations and its two schemas", read);
const empty = claudeList.message.result.tools.find((tool) => tool.name === "fail-with-retry");
check(empty.inputSchema.type === "object", "a Tool with no input is in the list", empty.inputSchema);

// --- Case 2: the thread of the caller ---
const readByClaude = await claude.call("thread-read", { thread: "thread-9" });
const readByCodex = await codex.call("thread-read", { thread: "thread-9" });
check(
  readByClaude.message.result.structuredContent.calledBy === "thread-claude (claude)" &&
    readByCodex.message.result.structuredContent.calledBy === "thread-codex (codex)",
  "the handler gets the thread of the caller as a service",
  [readByClaude.message.result, readByCodex.message.result],
);
const notListed = await claude.call("ask-person", { question: "?" });
check(
  notListed.message.result?.isError === true,
  "a call of a Tool that the thread does not list does not run it",
  notListed.message,
);

// --- Case 5: wrong input, on each protocol version ---
for (const protocolVersion of ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]) {
  const session = mcpSession({ url, token: claudeToken, protocolVersion });
  const negotiated = (await session.open()).message.result.protocolVersion;
  const wrong = await session.call("thread-mark", { mark: "later", extra: 1 });
  // Protocols before 2025-06-18 have no structured content: the agent gets the text only.
  const text = wrong.message.result?.content?.[0]?.text ?? "{}";
  check(
    wrong.message.result?.isError === true && JSON.parse(text).reason === "wrong-input",
    `wrong input gives a result with isError on protocol ${negotiated} (structured content: ${wrong.message.result?.structuredContent === undefined ? "no" : "yes"})`,
    wrong.message.result ?? wrong.message.error,
  );
}

// --- Case 6: a Tool failure with a reason and a retry time ---
const failure = await claude.call("fail-with-retry", {});
check(
  failure.message.result.isError === true &&
    failure.message.result.structuredContent.retryAfterSeconds === 120 &&
    failure.message.result.content[0].text === JSON.stringify(failure.message.result.structuredContent),
  "a Tool failure has the same content as text and as structured content",
  failure.message.result,
);

// --- Case 8: a second call with the same call id ---
const meta = { "claudecode/toolUseId": "toolu_scripted_1" };
const first = await claude.call("thread-start", { prompt: "one" }, meta);
const second = await claude.call("thread-start", { prompt: "one" }, meta);
const third = await claude.call(
  "thread-start",
  { prompt: "one" },
  { "claudecode/toolUseId": "toolu_scripted_2" },
);
const { started } = await daemon.state();
check(
  first.message.result.structuredContent.started === second.message.result.structuredContent.started &&
    third.message.result.structuredContent.started !== first.message.result.structuredContent.started &&
    started.length === 2,
  "a second call with the same call id gets the first result, and the Tool runs one time",
  { first: first.message.result.structuredContent, second: second.message.result.structuredContent, started },
);
const secondSession = mcpSession({ url, token: codexToken });
await secondSession.open();
const sameId = { callId: "call_scripted_1" };
const [inFirstSession, inSecondSession] = await Promise.all([
  codex.call("thread-start", { prompt: "two" }, sameId),
  secondSession.call("thread-start", { prompt: "two" }, sameId),
]);
check(
  inFirstSession.message.result.structuredContent.started ===
    inSecondSession.message.result.structuredContent.started,
  "two calls with the same call id at the same time, in two sessions of one thread, run the Tool one time",
);

// --- Case 2: a revoked token ---
const before = await daemon.state();
await daemon.revoke(claudeToken);
const revoked = await claude.call("thread-start", { prompt: "after the revoke" });
const after = await daemon.state();
check(
  revoked.status === 401 && after.started.length === before.started.length,
  "a call with a revoked token gets the HTTP status 401, and the Tool does not run",
  { status: revoked.status, started: after.started },
);

const records = await daemon.records();
console.log(`\nThe Tool host recorded ${records.length} calls:`);
for (const record of records) {
  console.log(
    `  ${record.thread} ${record.tool} ${record.handling} ok=${record.ok} protocol=${record.protocolVersion} client=${record.client} callId=${record.callId ?? "-"}`,
  );
}
console.log(failures.length === 0 ? "\nEach check passed." : `\n${failures.length} checks failed.`);
process.exitCode = failures.length === 0 ? 0 : 1;
