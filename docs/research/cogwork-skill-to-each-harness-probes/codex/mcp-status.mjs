import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import { startAppServer } from "./app-server.mjs";

const mcpServerFile = fileURLToPath(new URL("../mcp-probe-server.mjs", import.meta.url));
const cwd = realpathSync(process.env.PROBE_CWD ?? mkdtempSync(join(tmpdir(), "cw1750-mcp-status-")));
const logFolder = mkdtempSync(join(tmpdir(), "cw1750-mcp-"));

const startMcp = async (name, flags) => {
  const log = join(logFolder, `${name}.log`);
  const child = spawn(process.execPath, [mcpServerFile, "--port", "0", "--log", log, ...flags], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  const [url] = await once(createInterface({ input: child.stdout }), "line");
  const methods = () =>
    readFileSync(log, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line).method)
      .filter(Boolean);
  return { child, url, methods };
};

const statusOf = ({ data }) =>
  data.map((status) => ({
    name: status.name,
    runtimeStatus: status.runtimeStatus,
    capabilities: status.serverCapabilities,
    tools: Object.keys(status.tools ?? {}),
    resources: status.resources.map((resource) => resource.uri),
    fields: Object.keys(status),
  }));

const all = await startMcp("all", []);
const threadServer = await startAppServer({ cwd, timeoutMs: 90_000 });
const { thread } = await threadServer.request("thread/start", {
  cwd,
  ephemeral: true,
  sandbox: "read-only",
  approvalPolicy: "never",
  config: { "mcp_servers.cogwork": { url: all.url, default_tools_approval_mode: "approve" } },
});
const threadStatus = await threadServer.request("mcpServerStatus/list", {
  threadId: thread.id,
  serverName: "cogwork",
});
const resource = await threadServer
  .request("mcpServer/resource/read", {
    threadId: thread.id,
    server: "cogwork",
    uri: "cogwork-skill://cogwork-probe-stack/SKILL.md",
  })
  .catch((error) => ({ error: error.message }));
const noThreadStatus = await threadServer
  .request("mcpServerStatus/list", { serverName: "cogwork" })
  .catch((error) => ({ error: error.message }));
await threadServer.stop();

const flagged = await startMcp("process-flag", ["--only", "tools"]);
const flagServer = await startAppServer({
  cwd,
  timeoutMs: 90_000,
  args: ["-c", `mcp_servers.cogwork.url="${flagged.url}"`],
});
const flagStatus = await flagServer.request("mcpServerStatus/list", { serverName: "cogwork" });
await flagServer.stop();

console.log(
  JSON.stringify(
    {
      threadConfig: {
        status: statusOf(threadStatus),
        requestsSeenByProbeServer: all.methods(),
        resourceReadByClient:
          resource.error ??
          resource.contents?.map((content) => ({ uri: content.uri, textLength: content.text?.length })),
        statusWithNoThreadId: noThreadStatus.error ?? statusOf(noThreadStatus),
      },
      processFlag: { status: statusOf(flagStatus), requestsSeenByProbeServer: flagged.methods() },
    },
    null,
    1,
  ),
);
all.child.kill();
flagged.child.kill();
