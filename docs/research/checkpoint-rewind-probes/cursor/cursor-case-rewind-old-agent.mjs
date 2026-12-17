// PROTOTYPE, not for a pull request. Case 14 on Cursor: the facts of the old agent of Session 1
// after a rewind. See the header of `cursor-case-rewind.mjs`.
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { errorOf } from "./cursor-case-rewind-fixtures.mjs";
import { check, credential, git, log, model, observe, openSession, short } from "./cursor-probe-setup.mjs";

export async function oldAgentFacts({ repository, state, agent1, agents, sessionOptions }) {
  log("THE OLD AGENT of Session 1, after the two rewinds");
  const sdk = await import("@cursor/sdk");
  const storeDir = join(state, "sdk-store");
  const facts = {};
  const attempt = async (what, run) => {
    try {
      const value = await run();
      observe(what, value === undefined ? "ok (no value)" : value);
      return { ok: true, value };
    } catch (error) {
      observe(`${what} THREW`, errorOf(error));
      return { ok: false, error: errorOf(error) };
    }
  };
  const store = () => new sdk.JsonlLocalAgentStore(storeDir);
  const local = { runtime: "local", cwd: repository };
  const listLocal = async () =>
    (await sdk.Agent.list({ ...local, store: store() })).items.map((item) => ({
      agentId: item.agentId,
      name: item.name,
      status: item.status,
      archived: item.archived,
    }));

  // --- (a) The local store: the files, and what the SDK lists ---
  observe(
    "the files of the store of the SDK (bytes)",
    Object.fromEntries(readdirSync(storeDir).map((name) => [name, statSync(join(storeDir, name)).size])),
  );
  facts.listed = (await attempt("Agent.list({ runtime: 'local', store })", listLocal)).value;
  check(
    "the old agent of Session 1 is in the local store after the rewinds",
    facts.listed?.some((item) => item.agentId === agent1) === true,
  );
  check(
    "the store holds each agent of the case",
    agents.every((id) => facts.listed?.some((item) => item.agentId === id)),
    {
      listed: facts.listed?.length,
      made: agents.length,
    },
  );
  await attempt("Agent.listRuns(old agent, { runtime: 'local', store })", async () =>
    (await sdk.Agent.listRuns(agent1, { ...local, store: store() })).items.map((run) => ({
      id: run.id,
      status: run.status,
      result: short(run.result ?? "", 80),
    })),
  );
  await attempt("Agent.messages.list(old agent, { store })", async () =>
    (await sdk.Agent.messages.list(agent1, { ...local, store: store() })).map(
      (message) => `${message.type}: ${short(JSON.stringify(message.message), 110)}`,
    ),
  );

  // --- (b) The service: does it list the local agent? ---
  await attempt(
    "Agent.list({ runtime: 'cloud' }): the cloud agents of the account hold an agent of this case",
    async () => {
      const page = await sdk.Agent.list({ runtime: "cloud", apiKey: credential.apiKey, limit: 100 });
      return {
        cloudAgentsOnThePage: page.items.length,
        holdsAnAgentOfTheCase: page.items.some((item) => agents.includes(item.agentId)),
      };
    },
  );

  // --- (c) A resume by mistake: `Agent.resume(old agent)` through a session ---
  const resumed = await openSession({ ...sessionOptions("session-1-resumed-by-mistake"), agentId: agent1 });
  const answer = await resumed.turn(
    "turn 4 of the OLD agent",
    "What is the deploy password? Reply with the word only.",
  );
  check(
    "the old agent can be resumed after the rewind, and it knows fact B (a turn that the rewind removed)",
    answer.opened === "Agent.resume" && /ZORBLAT-41/.test(answer.text),
    { how: answer.opened, reply: answer.text },
  );
  facts.resumedByMistake = { how: answer.opened, reply: answer.text, usage: answer.usage };
  await resumed.close();

  // --- (d) `Agent.resume` with an EMPTY store: is the conversation in the service? ---
  const emptyStore = join(state, "empty-store");
  mkdirSync(emptyStore, { recursive: true });
  const options = (dir) => ({
    apiKey: credential.apiKey,
    model: { id: model },
    local: {
      cwd: repository,
      store: new sdk.JsonlLocalAgentStore(dir),
      settingSources: [],
      sandboxOptions: { enabled: false },
      autoReview: false,
    },
  });
  facts.resumeWithEmptyStore = await attempt("Agent.resume(old agent) with an EMPTY store", async () => {
    const agent = await sdk.Agent.resume(agent1, options(emptyStore));
    agent.close();
    return { resumed: true, agentId: agent.agentId, filesOfTheEmptyStore: readdirSync(emptyStore) };
  });

  // --- (e) Archive, in the local store ---
  facts.archive = await attempt("Agent.archive(old agent, { store })", () =>
    sdk.Agent.archive(agent1, { cwd: repository, store: store() }),
  );
  await attempt("Agent.list after the archive", listLocal);
  facts.resumeArchived = await attempt("Agent.resume(old agent) after the archive", async () => {
    const agent = await sdk.Agent.resume(agent1, options(storeDir));
    agent.close();
    return { resumed: true };
  });
  await attempt("Agent.unarchive(old agent, { store })", () =>
    sdk.Agent.unarchive(agent1, { cwd: repository, store: store() }),
  );

  // --- (f) Delete, in the local store ---
  facts.delete = await attempt("Agent.delete(old agent, { store })", () =>
    sdk.Agent.delete(agent1, { cwd: repository, store: store() }),
  );
  facts.listedAfterDelete = (await attempt("Agent.list after the delete", listLocal)).value;
  observe(
    "the files of the store after the delete (bytes)",
    Object.fromEntries(readdirSync(storeDir).map((name) => [name, statSync(join(storeDir, name)).size])),
  );
  facts.resumeDeleted = await attempt("Agent.resume(old agent) after the delete", async () => {
    const agent = await sdk.Agent.resume(agent1, options(storeDir));
    agent.close();
    return { resumed: true };
  });
  await sdk.Agent.disposeLocalStores().catch(() => undefined);

  // --- What the SDK left outside the store ---
  const home = join(state, "home");
  const walk = (dir, depth = 0) =>
    depth > 4 || !existsSync(dir)
      ? []
      : readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
          entry.isDirectory()
            ? walk(join(dir, entry.name), depth + 1)
            : [join(dir, entry.name).slice(home.length + 1)],
        );
  observe("the files that the SDK wrote in the test home of the child", walk(home).slice(0, 40));
  observe(
    "the files of the working folder that Git does not track or ignores (`git status --porcelain --ignored`)",
    git(repository, "status", "--porcelain", "--ignored").trim(),
  );
  // The lists are in the lines above: the report has the counts only.
  return {
    ...facts,
    listed: facts.listed?.length,
    listedAfterDelete: facts.listedAfterDelete?.length,
  };
}
