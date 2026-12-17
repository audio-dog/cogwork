// PROTOTYPE, not for a pull request. The case C9: the time of a Tool call. (a) 10 seconds. (b) 330
// seconds with no `timeout` key in the entry. (c) 330 seconds with `timeout: 600000` (milliseconds)
// in the entry. (b) and (c) run at the same time in two processes.
import { agent, logRecords, name, recordsOf, skipAgentPart, useTool, way } from "./case-parts.mjs";
import { startClaude, textOfResult } from "./claude-process.mjs";
import { check, fact, sleep } from "./probe-setup.mjs";

const seconds = (ms) => Math.round(ms / 100) / 10;

/** (b) in the agent way: one turn. The agent calls 330, then 1 if the first call fails. */
async function limitByAgent(daemon, claude) {
  const tool = name("wait-seconds");
  const turn = await claude.turn(
    `Call the tool ${tool} one time with this input: {"seconds":330}, and wait for its result. If that call fails or stops, do not call it with 330 again: call ${tool} one time with this input: {"seconds":1}. Then tell me exactly what you got from each call, with each error text.`,
    { timeoutMs: 480_000 },
  );
  const [firstUse, secondUse] = turn.toolUses.filter((use) => use.name === tool);
  const firstResult = firstUse && turn.toolResults.find((item) => item.tool_use_id === firstUse.id);
  const waited = firstUse && firstResult ? seconds(firstResult.at - firstUse.at) : undefined;
  fact("no timeout key: the tool calls of the agent", turn.toolUses);
  fact(
    "no timeout key: the tool results that the agent got",
    turn.toolResults.map(({ toolUseResult: _, ...part }) => part),
  );
  fact("no timeout key: the seconds from the tool call to its result", waited);
  fact("no timeout key: what the agent said", turn.text);
  check(
    "with no timeout key, the call of 330 seconds gave the agent an error",
    firstResult?.is_error === true,
    textOfResult(firstResult),
  );
  check(
    "the agent call stopped near 60 seconds: the limit of Claude Code for the start of a response",
    waited >= 55 && waited <= 65,
    waited,
  );
  check(
    "the next call of the agent has a new call id",
    secondUse !== undefined && secondUse.id !== firstUse.id,
    turn.toolUses.map((use) => use.id),
  );
  return waited;
}

/** (b) in the host way: a call of 330 seconds, then a call of 1 second. */
async function limitByHost(daemon, claude, more) {
  const first = await claude.hostCall(name("wait-seconds"), { seconds: 330 }, more, 480_000);
  const second = await claude.hostCall(name("wait-seconds"), { seconds: 1 }, more, 60_000);
  fact(
    `no timeout key (${claude.label}): what Claude Code answered after ${first.seconds} s`,
    first.ok ? first.response : first.error,
  );
  check(
    `no timeout key (${claude.label}): the call of 330 seconds did not give a result`,
    !first.ok,
    first.seconds,
  );
  check(
    `no timeout key (${claude.label}): the host call stopped near 60 seconds (\`timeoutMs\` in the debug line of the HTTP transport)`,
    first.seconds >= 55 && first.seconds <= 65,
    first.seconds,
  );
  check(`no timeout key (${claude.label}): the next call ran`, second.ok, second.error);
  return first.seconds;
}

async function time(daemon) {
  // (a) 10 seconds.
  const short = await startClaude({ label: "c9-a", daemon, thread: "c9-thread-a" });
  await short.waitConnected();
  const ten = await useTool(short, "wait-seconds", { seconds: 10 }, { timeoutMs: 120_000 });
  const [tenRecord] = logRecords(await recordsOf(daemon, "c9-thread-a"));
  check(
    `${way()} got the result of a call of 10 seconds`,
    ten.ok && ten.value?.waited === 10 && tenRecord?.millis >= 9_900,
    ten.text,
  );
  await short.close();

  // (b) no key, and (c) the key `timeout` in milliseconds.
  const entry = { timeout: 600_000 };
  const [noKey, noKeyChecked, withKey] = await Promise.all([
    startClaude({ label: "c9-b", daemon, thread: "c9-thread-b", debug: true }),
    agent.ready ? undefined : startClaude({ label: "c9-b-checked", daemon, thread: "c9-thread-b-checked" }),
    startClaude({ label: "c9-c", daemon, thread: "c9-thread-c", entry, debug: true }),
  ]);
  await Promise.all([noKey.waitConnected(), noKeyChecked?.waitConnected(), withKey.waitConnected()]);
  const startedAt = Date.now();
  const [, , long] = await Promise.all([
    agent.ready ? limitByAgent(daemon, noKey) : limitByHost(daemon, noKey, {}),
    // With `check_permissions`, a host call has a call id, as a call of the model has.
    noKeyChecked ? limitByHost(daemon, noKeyChecked, { check_permissions: true }) : undefined,
    useTool(withKey, "wait-seconds", { seconds: 330 }, { timeoutMs: 480_000 }),
  ]);
  const longSeconds = seconds(Date.now() - startedAt);
  const [longRecord] = logRecords(await recordsOf(daemon, "c9-thread-c"));
  check(
    `with the key timeout: 600000, ${way()} got the result of a call of 330 seconds`,
    long.ok && long.value?.waited === 330 && longRecord?.millis >= 329_000,
    { text: long.text, seconds: longSeconds },
  );
  if (agent.ready) {
    fact("with the timeout key: the tool calls of the agent", long.turn.toolUses);
    fact(
      "with the timeout key: the tool results that the agent got",
      long.turn.toolResults.map(({ toolUseResult: _, ...part }) => part),
    );
    fact("with the timeout key: what the agent said", long.said);
  }

  // Did the Tool run to its end after Claude Code stopped the call? Wait until 340 s are gone.
  await sleep(Math.max(0, 340_000 - (Date.now() - startedAt)));
  for (const thread of ["c9-thread-b", "c9-thread-b-checked"]) {
    const records = logRecords(await recordsOf(daemon, thread));
    if (records.length === 0) continue;
    const stopped = records.find((record) => record.input?.seconds === 330);
    fact(
      `${thread}: the record of the call of 330 seconds, 340 s after its start`,
      stopped
        ? { handling: stopped.handling, ok: stopped.ok, millis: stopped.millis }
        : "no record: the Tool did not run to its end",
    );
    fact(
      `${thread}: the call id and the _meta of each call`,
      records.map((record) => ({ input: record.input, callId: record.callId, meta: record.meta })),
    );
    const ids = records.map((record) => record.callId).filter(Boolean);
    if (ids.length > 1)
      check(`${thread}: the next call has a new call id`, new Set(ids).size === ids.length, ids);
  }
  if (!agent.ready) {
    skipAgentPart(
      "what the agent receives and does after the limit, and the call id of its next call, did not run",
    );
  }
  await Promise.all([noKey.close(), noKeyChecked?.close(), withKey.close()]);
}

export const timeCases = { C9: time };
