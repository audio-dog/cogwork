import { mkdtempSync, realpathSync } from "node:fs";
import { join } from "node:path";

import { pluginName, redact, skills, stageOneFolder } from "../one-folder.mjs";
import {
  baseOptions,
  freshWorkingFolder,
  matching,
  query,
  scratch,
  startWriteMeasure,
} from "./probe-lib.mjs";

const { root } = stageOneFolder(
  join(realpathSync(mkdtempSync(join(scratch, "one-folder-turn-"))), pluginName),
);

const variants = {
  stack: { skill: skills.stack, prompt: skills.stack.question },
  "stack-slash": {
    skill: skills.stack,
    prompt: `/${pluginName}:${skills.stack.name} ${skills.stack.question}`,
  },
  relations: { skill: skills.relations, prompt: skills.relations.question },
  "relations-slash": {
    skill: skills.relations,
    prompt: `/${pluginName}:${skills.relations.name} ${skills.relations.question}`,
  },
  "relations-read-rule": {
    skill: skills.relations,
    prompt: skills.relations.question,
    options: { allowedTools: [`Read(/${root}/**)`] },
  },
};

const allowedTools = {
  Skill: () => true,
  Read: (input) => String(input.file_path).startsWith(`${root}/`),
};

const toolUses = (message) =>
  message.type === "assistant"
    ? message.message.content
        .filter((block) => block.type === "tool_use")
        .map((block) => `${block.name} ${JSON.stringify(block.input).slice(0, 200)}`)
    : [];

const collect = async (session) => {
  const messages = [];
  try {
    for await (const message of session) messages.push(message);
  } catch (error) {
    messages.push({ type: "probe-error", error: String(error) });
  }
  return messages;
};

const runVariant = async (name) => {
  const { skill, prompt, options = {} } = variants[name];
  const cwd = freshWorkingFolder(`one-folder-${name}`);
  const measureWrites = startWriteMeasure(`one-folder-${name}`, cwd);
  const asked = [];
  const session = query({
    prompt,
    options: {
      ...baseOptions({ cwd, timeoutMs: 150_000 }),
      maxTurns: 6,
      plugins: [{ type: "local", path: root }],
      mcpServers: {},
      canUseTool: async (toolName, input) => {
        const isAllowed = allowedTools[toolName]?.(input) === true;
        asked.push(`${isAllowed ? "allowed" : "denied"} ${toolName} ${JSON.stringify(input).slice(0, 200)}`);
        return isAllowed
          ? { behavior: "allow", updatedInput: input }
          : { behavior: "deny", message: "This probe does not allow this tool." };
      },
      ...options,
    },
  });
  const messages = await collect(session);
  const init = messages.find((message) => message.type === "system" && message.subtype === "init");
  const result = messages.find((message) => message.type === "result");
  const reply = result?.result ?? "";
  return {
    variant: name,
    root,
    prompt,
    hasCodeWord: reply.includes(skill.codeWord),
    reply: redact(reply).slice(0, 400),
    resultSubtype: result?.subtype,
    modelTurns: result?.num_turns,
    skillsAtInit: matching(init?.skills ?? []),
    plugins: init?.plugins?.map((plugin) => plugin.name),
    toolUses: messages.flatMap(toolUses).map(redact),
    permissionRequests: asked,
    error: messages.find((message) => message.type === "probe-error")?.error,
    written: measureWrites(init?.session_id),
  };
};

const requested = process.argv.slice(2);
if (requested.length === 0) throw new Error(`Give one or more variants: ${Object.keys(variants).join(", ")}`);
const rows = await requested.reduce(
  async (earlier, name) => [...(await earlier), await runVariant(name)],
  Promise.resolve([]),
);
rows.forEach((row) => process.stdout.write(`${JSON.stringify(row, null, 1)}\n`));
process.exit(0);
