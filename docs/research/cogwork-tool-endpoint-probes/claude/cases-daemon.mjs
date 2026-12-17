// PROTOTYPE, not for a pull request. The case C10: the daemon stops. (a) SIGKILL during a call.
// (b) SIGKILL between two calls. Then the daemon starts again on the same port. Its tokens are in
// memory, so the token of the Claude Code process is not known to the new daemon: HTTP 401.
//
// The case needs its own daemon: with `ORIGIN` set, it does not run.
import { agent, logRecords, name, skipAgentPart, useTool, way } from "./case-parts.mjs";
import { baseTools, startClaude } from "./claude-process.mjs";
import { check, countHttp, fact, sleep, startDaemon, until } from "./probe-setup.mjs";

const after =
  "Then tell me exactly what you got. If you cannot call the tool, tell me exactly why, with each error text that you see. Call no other tool.";
const read = (claude, thread) => useTool(claude, "thread-read", { thread }, { after, timeoutMs: 150_000 });
const got = (result) => ({ ok: result.ok, seconds: result.seconds, text: result.text, said: result.said });

async function stops(daemon) {
  if (!daemon.owned) {
    check("the case has its own daemon", false, "ORIGIN is set: the driver must not stop that daemon");
    return;
  }

  // --- (a) The daemon stops during a call. ---
  const a = await startClaude({ label: "c10-a", daemon, thread: "c10-thread-a", debug: true });
  await a.waitConnected();
  const calling = useTool(
    a,
    "wait-seconds",
    { seconds: 60 },
    {
      after:
        "When the call ends or fails, tell me exactly what you got, with each error text. Call no other tool.",
      timeoutMs: 240_000,
    },
  );
  if (agent.ready) {
    await until("the agent calls wait-seconds", () =>
      a.frames.some(
        (frame) =>
          frame.type === "assistant" &&
          frame.message.content.some(
            (part) => part.type === "tool_use" && part.name === name("wait-seconds"),
          ),
      ),
    );
  }
  await sleep(5000);
  const killedAt = Date.now();
  await daemon.owned.kill();
  const during = await calling;
  fact(
    `(a) the daemon stopped during the call: what ${way()} got, ${Math.round((Date.now() - killedAt) / 100) / 10} s after the SIGKILL`,
    got(during),
  );
  check("(a) the call that the daemon cut did not give a result", !during.ok, during.text);
  await a.status();

  const down = await read(a, "t-10-down");
  fact(`(a) the daemon is down: what ${way()} got for one more call`, got(down));
  check("(a) with the daemon down, the call did not give a result", !down.ok);
  await a.status();

  daemon.owned = await startDaemon();
  const up = await read(a, "t-10-up");
  fact(`(a) the daemon is up again, with the old token: what ${way()} got`, got(up));
  check("(a) with the old token, the call did not give a result", !up.ok);
  check(
    "(a) with the old token, the Tool did not run in the new daemon",
    (await daemon.control.records()).length === 0,
  );
  fact("(a) the HTTP lines of the new daemon", countHttp(daemon.owned.http));
  await a.status();
  await a.reconnect();
  await a.status();
  fact("(a) after the reconnect request: the HTTP lines of the new daemon", countHttp(daemon.owned.http));

  // The way back with no new process: a new token, given to the live process with setMcpServers.
  const next = await daemon.control.issue({
    thread: "c10-thread-a",
    harness: "claude",
    process: "c10-a-new-token",
    tools: baseTools,
  });
  await a.setEntry(next);
  await a.waitConnected();
  const renewed = await read(a, "t-10-renewed");
  check(
    "(a) with a new token from setMcpServers, the live process calls the Tool again",
    renewed.ok && renewed.value?.calledBy === "c10-thread-a (claude)",
    got(renewed),
  );
  await daemon.control.revoke(next);
  await a.close();

  // --- (b) The daemon stops between two calls. ---
  const b = await startClaude({ label: "c10-b", daemon, thread: "c10-thread-b", debug: true });
  await b.waitConnected();
  const first = await read(b, "t-10-first");
  check("(b) the first call ran", first.ok && first.value?.calledBy === "c10-thread-b (claude)", first.text);
  await daemon.owned.kill();
  await sleep(3000);
  await b.status();
  const downB = await read(b, "t-10-down");
  fact(`(b) the daemon is down: what ${way()} got`, got(downB));
  check("(b) with the daemon down, the call did not give a result", !downB.ok);
  await b.status();
  // Two more calls with the daemon down: Claude Code counts three connection errors.
  for (const thread of ["t-10-down-2", "t-10-down-3", "t-10-down-4"]) {
    const more = await read(b, thread);
    fact(`(b) the daemon is down, one more call: what ${way()} got`, got(more));
    await b.status();
    await sleep(1500);
  }
  await b.status();

  daemon.owned = await startDaemon();
  const upB = await read(b, "t-10-up");
  fact(`(b) the daemon is up again, with the old token: what ${way()} got`, got(upB));
  check("(b) with the old token, the call did not give a result", !upB.ok);
  fact("(b) the HTTP lines of the new daemon", countHttp(daemon.owned.http));
  await b.status();
  logRecords(await daemon.control.records());
  check(
    "(b) with the old token, the Tool did not run in the new daemon",
    !(await daemon.control.records()).some((record) => record.thread === "c10-thread-b"),
  );
  await b.close();
  if (!agent.ready) {
    skipAgentPart(
      "what the agent sees and says when the daemon stops did not run; each result is what Claude Code answered to a host call",
    );
  }
}

export const daemonCases = { C10: stops };
