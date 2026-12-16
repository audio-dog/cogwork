// PROTOTYPE, not for a pull request. A raw script with NO session and no
// turn (no model usage): it reads one wire fact. Does `codex app-server`
// answer `thread/backgroundTerminals/list`, `clean` and `terminate` when
// `initialize` has no `capabilities.experimentalApi`?
//
//   node raw-experimental-api.mjs > out/raw-experimental-api.log
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const codex = process.env.CODEX ?? execFileSync("which", ["codex"], { encoding: "utf8" }).trim();
console.log(execFileSync(codex, ["--version"], { encoding: "utf8" }).trim());

async function check(experimentalApi) {
  const child = spawn(codex, ["app-server"], {
    cwd: mkdtempSync(join(tmpdir(), "background-work-codex-raw-")),
    stdio: ["pipe", "pipe", "ignore"],
  });
  const waiting = new Map();
  let buffer = "";
  child.stdout.on("data", (chunk) => {
    buffer += chunk;
    for (let at = buffer.indexOf("\n"); at >= 0; at = buffer.indexOf("\n")) {
      const line = buffer.slice(0, at);
      buffer = buffer.slice(at + 1);
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        continue;
      }
      if (message.id !== undefined && message.method === undefined) {
        waiting.get(message.id)?.(message.error ? { error: message.error } : message.result);
      }
    }
  });
  let nextId = 1;
  const call = (method, params) =>
    new Promise((done) => {
      const id = nextId++;
      waiting.set(id, done);
      child.stdin.write(`${JSON.stringify({ id, method, params })}\n`);
    });
  await call("initialize", {
    clientInfo: { name: "cogwork_background_work_probe", title: "Cogwork probe", version: "0.0.0" },
    capabilities: { experimentalApi },
  });
  child.stdin.write(`${JSON.stringify({ method: "initialized" })}\n`);
  const started = await call("thread/start", { ephemeral: true });
  const threadId = started.thread.id;
  console.log(`--- initialize with capabilities.experimentalApi: ${experimentalApi} ---`);
  for (const [method, params] of [
    ["thread/backgroundTerminals/list", { threadId }],
    ["thread/backgroundTerminals/terminate", { threadId, processId: "1" }],
    ["thread/backgroundTerminals/clean", { threadId }],
  ]) {
    console.log(`${method} -> ${JSON.stringify(await call(method, params))}`);
  }
  child.stdin.end();
  await new Promise((done) => child.on("exit", done));
}

await check(false);
await check(true);
