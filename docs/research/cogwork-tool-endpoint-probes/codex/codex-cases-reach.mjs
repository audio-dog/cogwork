// PROTOTYPE, not for a pull request. Cases of `real-codex.mjs`, reach and identity: the entry
// (C1), the token (C2), the Tool list of a thread (C3), and the address (C4).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { codexTools, expect, log, recordLine, short, sleep } from "./codex-probe-setup.mjs";
import { callsOf, logTurn } from "./codex-turns.mjs";

const call = (tool, input) => `Call the ${tool} tool of the cogwork MCP server one time with ${input}.`;
// Codex puts each MCP tool behind the tool search of the model, so the agent can search.
const listPrompt =
  "Call no tool of the cogwork MCP server. You can use your tool search. List the exact name of each tool that you have from the cogwork MCP server (the namespace mcp__cogwork), exactly as the name is in your tool list. Write one name on each line, and nothing else.";
/** The Tools that a reply names. The agent sees `thread-read` as `thread_read`. */
const namedIn = (reply, tools) =>
  tools.filter((tool) =>
    new RegExp(`(^|[^a-z_-])${tool.replaceAll("-", "[-_]")}($|[^a-z_-])`, "im").test(reply),
  );

const recordsOf = async (daemon, harness) =>
  (await daemon.control.records()).filter((record) => record.process === harness.name);

/** Each file under the Codex home that changed after `since` and has the token of `harness`. */
function filesWithToken(harness, since) {
  const found = [];
  let read = 0;
  const walk = (folder, depth) => {
    for (const name of readdirSync(folder)) {
      const path = join(folder, name);
      let stat;
      try {
        stat = statSync(path);
      } catch {
        continue;
      }
      if (stat.isDirectory()) {
        if (depth < 6 && stat.mtimeMs >= since - 86_400_000) walk(path, depth + 1);
      } else if (stat.mtimeMs >= since && stat.size < 200_000_000) {
        read += 1;
        if (harness.tokenIsIn(readFileSync(path, "latin1"))) found.push(path);
      }
    }
  };
  walk(join(homedir(), ".codex"), 0);
  return { filesRead: read, filesWithTheToken: found };
}

async function entryCase({ daemon, adapter, tap }, { auth, direct } = {}) {
  const since = Date.now();
  const harness = await adapter.open({
    thread: "thread-c1",
    tools: codexTools,
    ephemeral: false,
    auth,
    direct,
  });
  const started = await harness.start();
  log(
    "THREAD",
    JSON.stringify({
      id: started.thread.id,
      path: started.thread.path,
      model: started.model,
      approvalPolicy: started.approvalPolicy,
      sandbox: started.sandbox,
    }),
  );
  const first = await harness.turn(
    `${call("thread-read", 'the thread "t-1"')} Then ${call("thread-mark", 'the mark "wait"').replace("Call", "call")} Then reply with the two results as JSON, and nothing else.`,
  );
  logTurn(first);
  const status = await harness.status();
  log("CODEX STATUS of the server cogwork (mcpServerStatus/list):", JSON.stringify(status));
  const second = await harness.turn(listPrompt);
  const records = await recordsOf(daemon, harness);
  for (const record of records) log("RECORD", recordLine(record));
  expect(
    "the Tool host ran the two calls",
    records.map((record) => `${record.tool} ${record.handling} ${record.ok}`),
    ["thread-read ran true", "thread-mark ran true"],
  );
  expect(
    "the two calls came from the thread of the token",
    records.every((record) => record.thread === "thread-c1" && record.harness === "codex"),
    true,
  );
  log(
    "FACT the protocol version and the client that the Tool host recorded:",
    JSON.stringify({ protocolVersion: records[0]?.protocolVersion, client: records[0]?.client }),
  );
  expect("Codex has each Tool of the thread", status.tools?.toSorted(), codexTools.toSorted());
  const named = namedIn(second.reply, codexTools);
  log(
    `FACT the agent names ${named.length} of the ${codexTools.length} Tools of the thread:`,
    JSON.stringify(named),
  );
  log(
    "FACT the tool searches of the agent in the two turns:",
    JSON.stringify([...first.searches, ...second.searches]),
  );
  // With `omit_tools_from: ["deferred"]`, each Tool is in the first tool list of the model.
  if (direct) {
    expect("the agent called the Tools with no tool search", first.searches.length, 0);
    expect("the agent names each Tool", named.length, codexTools.length);
  }
  if (auth === "env") {
    const shell = await harness.turn(
      "Run this shell command one time and reply with only its output: printenv COGWORK_MCP_TOKEN | wc -c",
    );
    log(
      "FACT the shell of the agent and the variable of the token:",
      JSON.stringify({ reply: shell.reply, commands: shell.otherItems }),
    );
    // The token has 43 characters, and `printenv` adds a line end.
    expect(
      "FINDING with bearer_token_env_var, a shell command of the agent reads the token",
      shell.reply.trim(),
      "44",
    );
  }
  await sleep(500);
  log(
    "HTTP (the stdout of the daemon), one process and one thread, two turns:",
    JSON.stringify(daemon.http()),
  );
  if (tap) {
    log(
      "TAP the MCP requests of Codex, one process and one thread, two turns:",
      JSON.stringify(tap.counts()),
    );
    log("TAP the MCP sessions that Codex opened:", tap.sessions());
  }
  const before = tap?.requests.length ?? 0;
  const onDisk = filesWithToken(harness, since);
  log("FACT the token in the files of the Codex home that changed in this run:", JSON.stringify(onDisk));
  if (auth === "env") {
    expect(
      "FINDING with bearer_token_env_var, Codex writes the token to a shell snapshot file",
      onDisk.filesWithTheToken.some((path) => path.includes("shell_snapshots")),
      true,
    );
  } else expect("no file of the Codex home has the token", onDisk.filesWithTheToken, []);
  await harness.close();
  await sleep(500);
  if (tap)
    log("TAP the MCP requests of Codex at the end of the process:", JSON.stringify(tap.counts(before)));
  log("HTTP (the stdout of the daemon) at the end:", JSON.stringify(daemon.http()));
  log(
    "FACT the token in the files of the Codex home after the end of the process:",
    JSON.stringify(filesWithToken(harness, since)),
  );
}

async function listCase({ adapter }, { direct } = {}) {
  const owes = await adapter.open({
    thread: "thread-c3-owes-result",
    tools: [...codexTools, "result"],
    direct,
  });
  const plain = await adapter.open({ thread: "thread-c3-no-result", tools: codexTools, direct });
  await Promise.all([owes.start(), plain.start()]);
  const [owesTurn, plainTurn] = await Promise.all([owes.turn(listPrompt), plain.turn(listPrompt)]);
  const [owesStatus, plainStatus] = await Promise.all([owes.status(), plain.status()]);
  log("CODEX STATUS of the thread that owes a result:", JSON.stringify(owesStatus.tools));
  log("CODEX STATUS of the thread that owes no result:", JSON.stringify(plainStatus.tools));
  log(
    "FACT the tool searches of the two agents:",
    JSON.stringify({ owes: owesTurn.searches, plain: plainTurn.searches }),
  );
  const all = [...codexTools, "result"];
  const named = { owes: namedIn(owesTurn.reply, all), plain: namedIn(plainTurn.reply, all) };
  log("FACT the Tools that each agent names:", JSON.stringify(named));
  expect("Codex lists `result` for the thread that owes a result", owesStatus.tools.includes("result"), true);
  expect("Codex lists no `result` for the other thread", plainStatus.tools.includes("result"), false);
  expect(
    "Codex lists `ask-person` for the two threads",
    [owesStatus.tools.includes("ask-person"), plainStatus.tools.includes("ask-person")],
    [true, true],
  );
  expect("the agent of the other thread names no `result`", named.plain.includes("result"), false);
  // With no `omit_tools_from`, an agent names what its tool search gave, and a search can give no Tool.
  if (!direct) return;
  expect("the agent of the thread that owes a result names `result`", named.owes.includes("result"), true);
  expect(
    "the two agents name `ask-person`",
    [named.owes.includes("ask-person"), named.plain.includes("ask-person")],
    [true, true],
  );
}

export const reachCases = {
  // C1. One entry with the name `cogwork`: the agent lists and calls the Tools.
  c1: (context) => entryCase(context),
  // C1 through the tap: the MCP sessions and the MCP requests of one process and one thread.
  "c1-tap": (context) => entryCase(context),
  // C1 with the token as `bearer_token_env_var`: the token is in the environment of the process.
  "c1-env": (context) => entryCase(context, { auth: "env" }),
  // C1 with `omit_tools_from: ["deferred"]` in the entry: the Tools are not behind the tool search.
  "c1-direct": (context) => entryCase(context, { direct: true }),

  // C2. The handler gets the thread of the token. A revoked token does not run a Tool.
  async c2({ daemon, adapter }) {
    const harness = await adapter.open({ thread: "thread-c2", tools: codexTools });
    await harness.start();
    const first = await harness.turn(
      `${call("thread-read", 'the thread "t-2"')} Then reply with the result as JSON, and nothing else.`,
    );
    logTurn(first);
    expect("calledBy names the thread of the token", callsOf(first)[0]?.value?.calledBy, "thread-c2 (codex)");
    const before = {
      records: (await daemon.control.records()).length,
      started: (await daemon.control.state()).started.length,
    };
    const httpFrom = daemon.lines.length;
    await harness.revoke();
    const fail =
      "If the call fails, do not call a tool again: reply with the exact error text that you received.";
    const second = await harness.turn(
      `${call("thread-start", 'the prompt "after the revoke"')} Then reply with the result as JSON. ${fail}`,
    );
    logTurn(second);
    log("HTTP (the stdout of the daemon) after the revoke:", JSON.stringify(daemon.http(httpFrom)));
    log("CODEX STATUS after the revoke:", JSON.stringify(await harness.status()));
    const third = await harness.turn(
      `${call("thread-read", 'the thread "t-2b"')} Then reply with the result as JSON. ${fail}`,
    );
    logTurn(third);
    log(
      "HTTP (the stdout of the daemon) after the revoke, two turns:",
      JSON.stringify(daemon.http(httpFrom)),
    );
    log("STARTUP notifications of the server cogwork:", JSON.stringify(harness.startup));
    const after = {
      records: (await daemon.control.records()).length,
      started: (await daemon.control.state()).started.length,
    };
    expect("the Tool host ran no call after the revoke", after, before);
    expect("the call after the revoke failed", callsOf(second)[0]?.status, "failed");
    await harness.close();
  },

  // C2 with no token: the entry has no `http_headers`. Codex gets the HTTP status 401.
  async "c2-no-token"({ daemon, adapter, tap }) {
    const harness = await adapter.open({ thread: "thread-c2-no-token", tools: codexTools, auth: "none" });
    await harness.start();
    const turn = await harness.turn(
      `${call("thread-read", 'the thread "t-2c"')} Then reply with the result as JSON. If you have no such tool, do not search more than one time: reply with exactly NO TOOL.`,
    );
    logTurn(turn);
    log("FACT the tool searches of the agent:", JSON.stringify(turn.searches));
    log("STARTUP notifications of the server cogwork:", JSON.stringify(harness.startup));
    const status = await harness.status();
    log("CODEX STATUS with no token in the entry:", short(status, 900));
    if (tap) log("TAP the requests of Codex:", JSON.stringify(tap.counts()));
    log("HTTP (the stdout of the daemon):", JSON.stringify(daemon.http()));
    const opened = await harness.scriptedWithNoToken("scripted-no-token").open();
    log(
      "SCRIPTED initialize with no token:",
      JSON.stringify({
        status: opened.status,
        authenticate: opened.headers.get("www-authenticate"),
        body: opened.message,
      }),
    );
    expect("a scripted request with no token gets the HTTP status 401", opened.status, 401);
    expect("the server cogwork did not start in Codex", harness.startup.at(-1)?.status, "failed");
    expect("Codex has no Tool of the server cogwork", status.tools ?? [], []);
    expect("the agent called no Tool of Cogwork", callsOf(turn).length, 0);
    expect("the Tool host ran no call", (await daemon.control.records()).length, 0);
    await harness.close();
  },

  // C3. The Tool list of a thread: one thread lists `result`, and one does not.
  c3: (context) => listCase(context),
  "c3-direct": (context) => listCase(context, { direct: true }),

  // C4. Two turns in one process. Then a new process: `thread/resume` with a new token and the same address.
  async c4({ daemon, adapter }) {
    const since = Date.now();
    const first = await adapter.open({ thread: "thread-c4", tools: codexTools, ephemeral: false });
    const started = await first.start();
    const result = "Then reply with the result as JSON, and nothing else.";
    const one = await first.turn(`${call("thread-read", 'the thread "t-4a"')} ${result}`);
    logTurn(one);
    const two = await first.turn(`${call("thread-mark", 'the mark "wait"')} ${result}`);
    logTurn(two);
    expect(
      "the Tools work in two turns of one process",
      [callsOf(one)[0]?.status, callsOf(two)[0]?.status],
      ["completed", "completed"],
    );
    log(
      "FACT the token of the first process in the files of the Codex home:",
      JSON.stringify(filesWithToken(first, since)),
    );
    await first.close();

    const second = await adapter.open({ thread: "thread-c4", tools: codexTools, ephemeral: false });
    const resumed = await second.resume(started.thread.id);
    log(
      "RESUMED",
      JSON.stringify({
        id: resumed.thread.id,
        sameThread: resumed.thread.id === started.thread.id,
        pid: second.pid,
        firstPid: first.pid,
      }),
    );
    log("CODEX STATUS after thread/resume in the new process:", JSON.stringify(await second.status()));
    const three = await second.turn(`${call("thread-read", 'the thread "t-4b"')} ${result}`);
    logTurn(three);
    const records = (await daemon.control.records()).filter((record) => record.thread === "thread-c4");
    for (const record of records) log("RECORD", recordLine(record));
    expect(
      "the process of each call, as the Tool host got it from the token",
      records.map((record) => `${record.tool} ${record.process}`),
      ["thread-read process-1", "thread-mark process-1", "thread-read process-2"],
    );
    expect(
      "the call after the resume names the thread of the new token",
      callsOf(three)[0]?.value?.calledBy,
      "thread-c4 (codex)",
    );
    const old = await first.scripted("scripted-old-token").open();
    expect("the token of the first process does not work (HTTP status)", old.status, 401);
    await second.close();

    // Does Codex keep the entry of `thread/start` with the thread? A third process resumes with no entry.
    const third = await adapter.open({
      thread: "thread-c4",
      tools: codexTools,
      ephemeral: false,
      withEntry: false,
    });
    await third.resume(started.thread.id);
    const status = await third.status();
    log("CODEX STATUS after thread/resume with NO cogwork entry in the config:", short(status, 600));
    expect(
      "with no entry in thread/resume, the thread has no cogwork server",
      status.tools === undefined || status.tools.length === 0,
      true,
    );
    await third.close();
  },
};
