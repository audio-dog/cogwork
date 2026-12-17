// PROTOTYPE, not for a pull request. A side check of case 14, with the SDK
// directly ("ran, with no session"): does an SDK agent get the User Rules of
// the Cursor account, when `settingSources` is empty and the home folder is
// a test home?
//
// The reason for the check: in case 14, the agent of a new Session looked for
// a file `CONTEXT.md`. The handoff text does not name that file.
//
//   <repository>/node_modules/.bin/node cursor-user-rules-check.mjs
//
// The output goes to the console and to `out/user-rules-check.log`. It has
// the answer of the agent only, with the API key and the OS user name removed.
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { readCredential } from "./cursor-credential.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const model = process.env.CURSOR_MODEL ?? "composer-2.5";
const credential = await readCredential();
if (!credential) {
  console.error("NOT RUN: the probe has no Cursor credential.");
  process.exit(2);
}
mkdirSync("/tmp/wf1741/cursor", { recursive: true });
const root = realpathSync(mkdtempSync("/tmp/wf1741/cursor/user-rules-"));
for (const name of ["work", "store", "home"]) mkdirSync(join(root, name));
// The SDK runs in this process: give it the test home before it loads.
process.env.HOME = join(root, "home");
const sdk = await import("@cursor/sdk");

const agent = await sdk.Agent.create({
  apiKey: credential.apiKey,
  model: { id: model },
  local: {
    cwd: join(root, "work"),
    store: new sdk.JsonlLocalAgentStore(join(root, "store")),
    // No ambient Cursor settings, hooks, rules, or MCP servers of the machine.
    settingSources: [],
    sandboxOptions: { enabled: false },
    autoReview: false,
  },
});
const question =
  "Do not use a tool. Do your instructions (system prompt, rules) name a file CONTEXT.md, or a writing style? " +
  "Answer YES or NO for each. If YES, quote the one sentence that names it.";
const result = await (await agent.send(question)).wait();
agent.close();

const clean = (text) =>
  String(text).split(credential.apiKey).join("(api key)").split(userInfo().username).join("(user)");
const lines = [
  `@cursor/sdk (published, no patch), model ${model}, settingSources: [], HOME of the process: a new empty folder, working folder: a new empty folder`,
  `QUESTION: ${question}`,
  `STATUS: ${result.status}`,
  `REPLY: ${clean(result.result)}`,
  `USAGE: ${JSON.stringify(result.usage)}`,
];
mkdirSync(join(here, "out"), { recursive: true });
writeFileSync(join(here, "out", "user-rules-check.log"), `${lines.join("\n")}\n`);
console.log(lines.join("\n"));
// The SDK can keep handles open.
process.exit(0);
