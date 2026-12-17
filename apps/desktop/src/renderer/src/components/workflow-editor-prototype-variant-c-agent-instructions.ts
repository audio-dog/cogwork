// PROTOTYPE — throwaway. The rules of the scripted chat agent of variant C of the Workflow editor
// for the instructions: a sentence that it adds, the MCP server that the sentence names, and the
// whole documents that it writes for a new Workflow (wayfinder ticket #1536). Delete this file with
// the other workflow-editor-prototype files.

import { type McpServer, mcpServers, mentionsIn, messageThreads } from "./workflow-editor-prototype-data";
import { bodyOf, writeBody, writeFrontMatter } from "./workflow-editor-prototype-document";
import { type Rule, say, type Step, write } from "./workflow-editor-prototype-variant-c-agent-request";
import { listWords } from "./workflow-editor-prototype-variant-c-words";

const notReadyWords = (server: McpServer) =>
  server.state === "needs-sign-in" ? `${server.label} needs sign-in` : `${server.label} is not connected`;

/** What the agent says about the MCP servers that it added to `requires`. */
export const requiredSaid = (names: ReadonlyArray<string>) => {
  if (names.length === 0) return "";
  const spans = listWords(names.map((name) => `\`${name}\``));
  const waiting = mcpServers
    .filter((server) => names.includes(server.name) && server.state !== "ready")
    .map(notReadyWords);
  const added = `I added ${spans} to the required MCP servers.`;
  return waiting.length === 0
    ? added
    : `${added} ${listWords(waiting)}, so a Run does not start until it is ready.`;
};

/** The MCP servers that a text names and that the Workflow does not require yet. */
export const serversToRequire = (step: Step, text: string) => {
  if (step.view.form === "message") return [];
  return mentionsIn(text).flatMap((mention) =>
    mention.kind === "server" && !step.view.requires.includes(mention.name) ? [mention.name] : [],
  );
};

export const withRequired = (step: Step, text: string, names: ReadonlyArray<string>) =>
  names.length === 0 ? text : writeFrontMatter(text, ["requires"], [...step.view.requires, ...names]);

/** The body with one more paragraph at its end. */
export const withSentence = (text: string, sentence: string) => {
  const body = bodyOf(text).trimEnd();
  return writeBody(text, body === "" ? `${sentence}\n` : `${body}\n\n${sentence}\n`);
};

export const instructionRule: Rule = (step, { request }) => {
  if (request.instruction === "") return step;
  const part = step.view.form === "message" ? "message" : "instructions";
  if (step.view.body.includes(request.instruction)) {
    return say(step, `That sentence is in the ${part} already.`);
  }
  const names = serversToRequire(step, request.instruction);
  const text = withRequired(step, withSentence(step.text, request.instruction), names);
  const said = `I added one sentence to the ${part}: "${request.instruction}"`;
  return write(step, text, names.length === 0 ? said : `${said} ${requiredSaid(names)}`);
};

export interface Starter {
  /** The request that the page suggests for a new Workflow. */
  readonly request: string;
  readonly pattern: RegExp;
  readonly name: string;
  readonly text: string;
  readonly reply: string;
}

const triageText = `---
name: Triage new issues
projects: each
triggers:
  - when: github.new-issue
works-in: project
---

Decide what this issue needs. Read the issue and the code. Do not change a file.

- If an agent can do the work, write a comment with the plan. Add the label \`ready-for-agent\`.
- If you need an answer from the reporter, ask one question in a comment. Add the label \`needs-info\`.
- If a person must decide, write the reason in a comment. Add the label \`ready-for-human\`.

Use \`gh\`. If you cannot decide, call \`result\` with a failure and the reason.
`;

const reviewText = `---
name: Review agent pull requests
projects: each
triggers:
  - when: cogwork.run-ended
    workflow: Implement
harness: codex
works-in: worktree
result:
  type: object
  required: [verdict]
  properties:
    verdict: { enum: [approved, changes-requested] }
    findings: { type: array, items: { type: string } }
---

A different agent implemented this issue and opened a pull request. Its result is in the Work
context. Review the diff of the pull request against the issue. Do not change a file.

Call \`result\` with your verdict and your findings.
`;

const summaryText = `---
name: Daily summary
triggers:
  - when: schedule.daily
    at: "08:30"
    weekdays: [1, 2, 3, 4, 5]
sends-to: ${messageThreads[0]?.id ?? "t-layout"}
new-session: true
---

List the pull requests that wait for my review, and the Runs that need me.
`;

/** The three starting points of a new Workflow. The texts follow the example documents of the model. */
export const starters: ReadonlyArray<Starter> = [
  {
    request: "Triage each new issue",
    pattern: /\btriage\b/,
    name: "Triage new issues",
    text: triageText,
    reply:
      "I wrote a Workflow that starts for each new issue in each Project. The agent reads the issue and the code in the Project folder, changes no file, and adds one label. It is off until you turn it on.",
  },
  {
    request: "Review each pull request that an agent opens",
    pattern: /\breview\b/,
    name: "Review agent pull requests",
    text: reviewText,
    reply:
      "I wrote a Workflow that starts after each Run of Implement. Codex reviews the pull request in a worktree, and its result has a verdict, so a different Workflow can start only for changes-requested. It is off until you turn it on.",
  },
  {
    request: "Send me a summary each morning",
    pattern: /\bsummary\b|\beach morning\b/,
    name: "Daily summary",
    text: summaryText,
    reply: `I wrote a Workflow that sends one message to "${messageThreads[0]?.title ?? "a chat thread"}" each weekday at 08:30, in a new session. It starts no Run: the thread answers with its own Harness. It is off until you turn it on.`,
  },
];
