// PROTOTYPE, not for a pull request. The cases of reach and identity: C1 (the entry), C2 (the
// token), C3 (the Tool list of a thread) and C4 (the address).
import { mcpSession } from "../client/mcp-client.mjs";
import {
  agent,
  logRecords,
  name,
  recordsOf,
  skipAgentPart,
  usedToolSearch,
  useTool,
  way,
} from "./case-parts.mjs";
import { baseTools, startClaude } from "./claude-process.mjs";
import { check, countHttp, fact, log, sleep } from "./probe-setup.mjs";
import { startWireTap } from "./wire-tap.mjs";

const cogworkTools = (claude) =>
  (claude.init?.tools ?? []).filter((tool) => tool.startsWith("mcp__cogwork__"));
const httpSince = (daemon, start) =>
  daemon.owned ? countHttp(daemon.owned.http.slice(start)) : "ORIGIN is set: no lines";

/** C1: with the one `cogwork` entry, the agent lists and calls the Tools. */
async function entry(daemon) {
  const httpStart = daemon.owned?.http.length ?? 0;
  const direct = await startClaude({ label: "c1-direct", daemon, thread: "c1-thread" });
  const status = await direct.waitConnected();
  check(
    "Claude Code connected to the endpoint with the three keys of the entry",
    status?.status === "connected",
    status,
  );
  check(
    "Claude Code lists each Tool of the grant",
    baseTools.every((tool) => status?.tools?.includes(tool)) && status?.tools?.length === baseTools.length,
    status?.tools,
  );
  const read = await useTool(
    direct,
    "thread-read",
    { thread: "t-1" },
    { after: "Then reply with the title that it returns, and nothing else." },
  );
  check(
    `${way()} called thread-read through the one entry`,
    read.ok && read.value?.title === "The title of t-1",
    read.text,
  );
  if (agent.ready)
    check("the reply of the agent has the title", /The title of t-1/.test(read.said), read.said);
  else {
    // The account refuses the turn after the init frame. The init frame has the names of the Tools.
    await direct.turn("Reply with exactly: PONG");
    skipAgentPart("the agent did not call the Tool");
  }
  const records = logRecords(await recordsOf(daemon, "c1-thread"));
  check("the Tool host recorded one call that ran", records.length === 1 && records[0].handling === "ran");
  fact("the protocol version that the Tool host recorded", records[0]?.protocolVersion);
  fact("the client name that the Tool host recorded", records[0]?.client);
  fact("the names of the Tools in the init frame of the turn", cogworkTools(direct));
  check(
    "the init frame names each Tool of the grant as mcp__cogwork__<name>",
    baseTools.every((tool) => cogworkTools(direct).includes(name(tool))),
    direct.init?.mcp_servers,
  );
  check("no approval request came", direct.approvals.length === 0, direct.approvals);
  await direct.close();
  fact("the HTTP lines of the daemon for this process", httpSince(daemon, httpStart));

  // The same call through the wire tap: the count of the sessions and of the list requests.
  const tap = await startWireTap(daemon.origin);
  const tapped = await startClaude({ label: "c1-tap", daemon, thread: "c1-tap-thread", url: tap.url });
  await tapped.waitConnected();
  const second = await useTool(tapped, "thread-read", { thread: "t-2" });
  const third = await useTool(tapped, "thread-mark", { mark: "wait" });
  check("the two calls through the wire tap ran", second.ok && third.ok, [second.text, third.text]);
  await tapped.close();
  await sleep(500);
  for (const { at: _at, params, ...rest } of tap.records) {
    const shown = rest.rpc === "initialize" || rest.rpc === "tools/call" ? { ...rest, params } : rest;
    log(`TAP ${JSON.stringify(shown)}`);
  }
  await tap.close();
  const count = (rpc) => tap.records.filter((record) => record.rpc === rpc).length;
  const sessions = new Set(tap.records.map((record) => record.newSession ?? record.session).filter(Boolean));
  fact("one process with two calls: the requests of Claude Code", {
    requests: tap.records.length,
    "server/discover": count("server/discover"),
    initialize: count("initialize"),
    "notifications/initialized": count("notifications/initialized"),
    "tools/list": count("tools/list"),
    "tools/call": count("tools/call"),
    GET: tap.records.filter((record) => record.method === "GET").length,
    DELETE: tap.records.filter((record) => record.method === "DELETE").length,
    sessions: sessions.size,
    withNoToken: tap.records.filter((record) => !record.hasToken).length,
  });
  check("one process makes one MCP session", sessions.size === 1 && count("initialize") === 1);
  check("one process makes one tools/list request", count("tools/list") === 1);
  check(
    "each request of Claude Code has the token",
    tap.records.every((record) => record.hasToken),
  );
}

/** C2: the token names the thread. A revoked token stops the calls. */
async function token(daemon) {
  const [a, b] = await Promise.all([
    startClaude({ label: "c2-a", daemon, thread: "c2-thread-a", debug: true }),
    startClaude({ label: "c2-b", daemon, thread: "c2-thread-b" }),
  ]);
  const after = "Then reply with the value of calledBy, and nothing else.";
  const [readA, readB] = await Promise.all([
    useTool(a, "thread-read", { thread: "t-9" }, { after }),
    useTool(b, "thread-read", { thread: "t-9" }, { after }),
  ]);
  check(
    "the process of thread a got calledBy of thread a",
    readA.value?.calledBy === "c2-thread-a (claude)",
    readA.text,
  );
  check(
    "the process of thread b got calledBy of thread b",
    readB.value?.calledBy === "c2-thread-b (claude)",
    readB.text,
  );
  if (agent.ready) fact("what the two agents said", [readA.said, readB.said]);
  await b.close();

  // Revoke the token of a while its process lives, then ask for one more call.
  const before = await recordsOf(daemon, "c2-thread-a");
  const httpStart = daemon.owned?.http.length ?? 0;
  await a.revoke();
  const refused = await useTool(
    a,
    "thread-mark",
    { mark: "wait" },
    {
      after:
        "Then tell me exactly what you got. If you cannot call the tool, tell me exactly why, with each error text that you see.",
    },
  );
  check("after the revoke, the call did not give a result", !refused.ok, refused.text);
  fact(`after the revoke: what ${way()} got`, refused.text);
  if (agent.ready) {
    fact("after the revoke: the tool calls of the agent", refused.turn.toolUses);
    fact("after the revoke: what the agent said", refused.said);
  } else skipAgentPart("what the agent sees and says after the revoke did not run");
  const records = logRecords(await recordsOf(daemon, "c2-thread-a"));
  check("after the revoke, the Tool did not run", records.length === before.length, {
    before: before.length,
    after: records.length,
  });
  const marks = (await daemon.control.state()).marks;
  check("the mark of thread a did not change", marks["c2-thread-a"] === undefined, marks);
  fact("after the revoke: the HTTP lines of the daemon", httpSince(daemon, httpStart));
  await a.status();
  // One more call, and a reconnect request: does Claude Code try again?
  const again = await useTool(
    a,
    "thread-mark",
    { mark: "wait" },
    { after: "Then tell me exactly what you got." },
  );
  fact(`a second call after the revoke: what ${way()} got`, again.text);
  await a.reconnect();
  await a.status();
  fact("after the second call and the reconnect: the HTTP lines of the daemon", httpSince(daemon, httpStart));
  check(
    "the Tool did not run after the second call",
    (await recordsOf(daemon, "c2-thread-a")).length === before.length,
  );
  await a.close();
}

/** C3: the Tool list differs for each thread. */
async function list(daemon) {
  const [owes, plain] = await Promise.all([
    startClaude({
      label: "c3-owes-result",
      daemon,
      thread: "c3-thread-result",
      tools: [...baseTools, "result"],
    }),
    startClaude({ label: "c3-plain", daemon, thread: "c3-thread-plain" }),
  ]);
  const [statusOwes, statusPlain] = await Promise.all([owes.waitConnected(), plain.waitConnected()]);
  check(
    "Claude Code lists result for the thread that owes a result",
    statusOwes?.tools?.includes("result"),
    statusOwes?.tools,
  );
  check(
    "Claude Code lists no result for the second thread",
    statusPlain?.tools && !statusPlain.tools.includes("result"),
    statusPlain?.tools,
  );
  const prompt =
    "Call no tool. Write the exact name of each tool that you have whose name starts with mcp__cogwork__, one name on each line, and nothing else.";
  const [turnOwes, turnPlain] = await Promise.all([owes.turn(prompt), plain.turn(prompt)]);
  fact("the thread that owes a result: the init frame", cogworkTools(owes));
  fact("the thread that owes no result: the init frame", cogworkTools(plain));
  check(
    "the init frame of the thread that owes a result has mcp__cogwork__result",
    cogworkTools(owes).includes(name("result")),
  );
  check(
    "the init frame of the second thread has no mcp__cogwork__result",
    !cogworkTools(plain).includes(name("result")),
  );
  check(
    "no Claude thread lists ask-person",
    ![...cogworkTools(owes), ...cogworkTools(plain)].includes(name("ask-person")),
  );
  if (agent.ready) {
    check(
      "the agent of the thread that owes a result names result",
      turnOwes.text.includes(name("result")),
      turnOwes.text,
    );
    check(
      "the agent of the second thread does not name result",
      !turnPlain.text.includes(name("result")),
      turnPlain.text,
    );
    check("no agent names ask-person", !`${turnOwes.text}${turnPlain.text}`.includes("ask-person"));
    check(
      "the agent names each Tool of its grant",
      baseTools.every((tool) => turnPlain.text.includes(name(tool))),
      turnPlain.text,
    );
  } else {
    skipAgentPart("the agents did not name their tools; the init frame of each refused turn has the names");
  }

  // A call of a Tool that the thread does not list.
  const forced = await useTool(
    plain,
    "result",
    { value: "x" },
    { after: "If you do not have that tool, reply with exactly: NO SUCH TOOL." },
  );
  fact(`the second thread, asked to call result: what ${way()} got`, {
    ok: forced.ok,
    text: forced.text,
    said: forced.said,
  });
  const records = logRecords(await recordsOf(daemon, "c3-thread-plain"));
  check(
    "result did not run for the second thread",
    !records.some((record) => record.tool === "result" && record.handling === "ran"),
  );
  await Promise.all([owes.close(), plain.close()]);
  if (!agent.ready) return;

  // Tool search: does the agent call `ToolSearch` before a Cogwork Tool, and does the key
  // `alwaysLoad: true` of the entry remove that step?
  const [deferred, loaded] = await Promise.all([
    startClaude({ label: "c3-deferred", daemon, thread: "c3-thread-deferred" }),
    startClaude({
      label: "c3-always-load",
      daemon,
      thread: "c3-thread-always-load",
      entry: { alwaysLoad: true },
    }),
  ]);
  const [searched, direct] = await Promise.all([
    useTool(deferred, "thread-read", { thread: "t-3" }),
    useTool(loaded, "thread-read", { thread: "t-3" }),
  ]);
  const namesOf = (turn) => turn.toolUses.map((use) => use.name);
  check(
    "with no alwaysLoad key, the agent calls ToolSearch first, then the Tool",
    searched.ok && usedToolSearch(searched.turn),
    namesOf(searched.turn),
  );
  check(
    "with alwaysLoad: true in the entry, the agent calls the Tool with no ToolSearch call",
    direct.ok && !usedToolSearch(direct.turn),
    namesOf(direct.turn),
  );
  await Promise.all([deferred.close(), loaded.close()]);
}

/** C4: the address stays for two turns, and for a new process that resumes the session. */
async function address(daemon) {
  const first = await startClaude({ label: "c4-process-1", daemon, thread: "c4-thread" });
  const one = await useTool(
    first,
    "thread-mark",
    { mark: "wait" },
    { after: "Then reply with exactly: ONE." },
  );
  // With no model, the turn between the two host calls is a turn that the account refuses.
  if (!agent.ready) await first.turn("Reply with exactly: PONG");
  const two = await useTool(
    first,
    "thread-read",
    { thread: "t-4" },
    { after: "Then reply with exactly: TWO." },
  );
  check("the first call of process 1 ran (thread-mark)", one.ok && one.value?.changed === true, one.text);
  check(
    "the second call of process 1 ran, with the same entry (thread-read)",
    two.ok && two.value?.calledBy === "c4-thread (claude)",
    two.text,
  );
  if (!agent.ready) {
    skipAgentPart(
      "the two calls are host calls with a refused turn between them, not two turns of the agent",
    );
  }
  const sessionId = first.sessionId;
  const oldToken = first.withToken((value) => value);
  await first.close();

  const old = await mcpSession({
    url: `${daemon.origin}/mcp`,
    token: oldToken,
    name: "scripted-old-token",
  }).open();
  check("the old token gets the HTTP status 401 after the process ended", old.status === 401, {
    status: old.status,
  });

  const second = await startClaude({ label: "c4-process-2", daemon, thread: "c4-thread", resume: sessionId });
  const three = await useTool(
    second,
    "thread-read",
    { thread: "t-5" },
    { after: "Then reply with the mark that you set in your first turn, and the word THREE." },
  );
  if (!agent.ready) await second.turn("Reply with exactly: PONG");
  check(
    "the new process with a new token and the same address called thread-read",
    three.ok && three.value?.calledBy === "c4-thread (claude)",
    three.text,
  );
  check("the new process resumed the same Claude session", second.sessionId === sessionId, {
    first: sessionId,
    second: second.sessionId,
  });
  if (agent.ready) {
    check("the agent of the new process knows the first turn", /wait/i.test(three.said), three.said);
  } else {
    skipAgentPart("the agent of the resumed session did not show that it knows the first turn");
  }
  const records = logRecords(await recordsOf(daemon, "c4-thread"));
  check(
    "the Tool host recorded three calls of one thread from two processes",
    records.length === 3 &&
      records[0].process === "c4-process-1" &&
      records[1].process === "c4-process-1" &&
      records[2].process === "c4-process-2",
  );
  await second.close();
}

export const reachCases = { C1: entry, C2: token, C3: list, C4: address };
