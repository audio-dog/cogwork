import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { pluginName, redact, skills, stageOneFolder } from "../one-folder.mjs";
import { runTurn, startAppServer, text, withoutMcpServersOfThePerson } from "./app-server.mjs";

const { root, skillsFolder } = stageOneFolder(
  join(realpathSync(mkdtempSync(join(tmpdir(), "cw1761-one-folder-"))), pluginName),
);

const listedName = (skill) => `${pluginName}:${skill.name}`;
const skillItem = (skill, listed) => ({
  type: "skill",
  name: listedName(skill),
  path: listed.find(({ name }) => name === listedName(skill))?.path,
});

const cases = {
  stack: { skill: skills.stack, input: () => [text(skills.stack.question)] },
  "stack-skill-item": {
    skill: skills.stack,
    input: (listed) => [skillItem(skills.stack, listed), text(skills.stack.question)],
  },
  relations: { skill: skills.relations, input: () => [text(skills.relations.question)] },
  "relations-skill-item": {
    skill: skills.relations,
    input: (listed) => [skillItem(skills.relations, listed), text(skills.relations.question)],
  },
};

const caseName = process.argv[2];
const probe = cases[caseName];
if (!probe) throw new Error(`Give one case: ${Object.keys(cases).join(", ")}`);

const cwd = realpathSync(process.env.PROBE_CWD ?? mkdtempSync(join(tmpdir(), "cw1761-turn-")));
const requestedModel = process.env.PROBE_MODEL ?? "gpt-6-luna";
const model = requestedModel === "default" ? undefined : requestedModel;

const server = await startAppServer({ cwd });
await server.request("skills/extraRoots/set", { extraRoots: [skillsFolder] });
const { data } = await server.request("skills/list", { cwds: [cwd] });
const listed = data
  .flatMap((entry) => entry.skills)
  .filter(({ path }) => path.startsWith(`${root}/`))
  .map(({ name, scope, path }) => ({ name, scope, path }));

const { thread } = await server.request("thread/start", {
  cwd,
  model,
  ephemeral: true,
  sandbox: "read-only",
  approvalPolicy: "never",
  approvalsReviewer: "user",
  config: {
    projects: { [cwd]: { trust_level: "trusted" } },
    ...(await withoutMcpServersOfThePerson(server)),
  },
});
const input = probe.input(listed);
const turn = await runTurn(server, { threadId: thread.id, input, model });
const reply = turn.items
  .filter((item) => item.type === "agentMessage")
  .map((item) => item.text)
  .join("\n");

console.log(
  JSON.stringify(
    {
      case: caseName,
      userAgent: server.initialized.userAgent,
      root,
      model: thread.model ?? model,
      listed,
      input: input.map((item) => (item.type === "skill" ? item : item.text)),
      status: turn.status,
      error: turn.error,
      hasCodeWord: reply.includes(probe.skill.codeWord),
      reply: redact(reply),
      commands: turn.items
        .filter((item) => item.type === "commandExecution")
        .map((item) => ({ command: redact(item.command), exitCode: item.exitCode })),
      mcpToolCalls: turn.items
        .filter((item) => item.type === "mcpToolCall")
        .map((item) => ({ server: item.server, tool: item.tool, status: item.status })),
      otherItemTypes: [...new Set(turn.items.map((item) => item.type))],
      serverRequests: server.serverRequests,
      warnings: server.notifications
        .filter((message) => ["warning", "configWarning", "error"].includes(message.method))
        .map((message) => message.params),
    },
    null,
    1,
  ),
);

await server.stop();
