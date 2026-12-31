import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");

const { mcpServers } = JSON.parse(readText(".mcp.json"));

const addresses = {
  "cogwork-app": "http://127.0.0.1:9333",
  "cogwork-instance": "http://127.0.0.1:9334",
};

const pinnedTool = "chrome-devtools-mcp@1.16.0";

const fixedArguments = (address) => [
  "-y",
  pinnedTool,
  "--browser-url",
  address,
  "--no-page-id-routing",
  "--no-usage-statistics",
];

const appServer = { command: "npx", args: fixedArguments(addresses["cogwork-app"]) };

const appServerWith = (argument, replacement) => ({
  ...appServer,
  args: appServer.args.flatMap((current) => (current === argument ? replacement : [current])),
});

const serversWhere = (servers, isFault) =>
  Object.entries(servers)
    .filter(([, server]) => isFault(server))
    .map(([name]) => name);

const runsChromeDevtoolsMcp = ({ command, args = [] }) => {
  const specifier = args.find((argument) => !argument.startsWith("-")) ?? "";
  return command === "npx" && /^chrome-devtools-mcp(@|$)/.test(specifier);
};

const serversWithOtherTool = (servers) => serversWhere(servers, (server) => !runsChromeDevtoolsMcp(server));

const serversWithoutArgument = (servers, argument) =>
  serversWhere(servers, ({ args = [] }) => !args.includes(argument));

const argumentsNotInList = (servers) =>
  Object.entries(servers).flatMap(([name, { args = [] }]) =>
    args.filter((argument) => !fixedArguments(addresses[name]).includes(argument)),
  );

const rejectedTool = "electron-debug-mcp";

const filesThatNameRejectedTool = (files) =>
  files.filter(({ text }) => text.includes(rejectedTool)).map(({ file }) => file);

const filesThatDeclareToolsOrDependencies = () =>
  execFileSync(
    "git",
    [
      "ls-files",
      ":(glob)**/package.json",
      ":(glob)**/.mcp.json",
      ":(glob)**/mcp.json",
      ":(glob)**/.codex/config.toml",
      "pnpm-workspace.yaml",
    ],
    { cwd: repoRoot, encoding: "utf8" },
  )
    .split("\n")
    .filter(Boolean)
    .map((file) => ({ file, text: readText(file) }));

test("[MC-01] each server of .mcp.json runs chrome-devtools-mcp, and no file adds electron-debug-mcp", () => {
  assert.deepEqual(serversWithOtherTool(mcpServers), []);
  assert.deepEqual(filesThatNameRejectedTool(filesThatDeclareToolsOrDependencies()), []);
});

test("a server that runs a different tool and a file that names electron-debug-mcp are faults", () => {
  const servers = {
    "cogwork-app": appServer,
    other: appServerWith(pinnedTool, ["other-mcp@1.16.0"]),
    local: { ...appServer, command: "node" },
    remote: { type: "http", url: "https://example.com/mcp" },
  };
  const files = [
    { file: ".mcp.json", text: JSON.stringify({ args: ["-y", "electron-debug-mcp@1.0.0"] }) },
    { file: "apps/desktop/package.json", text: '{ "devDependencies": { "electron-debug-mcp": "1.0.0" } }' },
    { file: "package.json", text: '{ "devDependencies": { "electron": "43.0.0" } }' },
  ];

  assert.deepEqual(serversWithOtherTool(servers), ["other", "local", "remote"]);
  assert.deepEqual(filesThatNameRejectedTool(files), [".mcp.json", "apps/desktop/package.json"]);
});

test("[MC-02] each server of .mcp.json pins the tool to 1.16.0", () => {
  assert.deepEqual(serversWithoutArgument(mcpServers, pinnedTool), []);
});

test("a tag, a range, a different version and no version are faults", () => {
  const serverOn = (specifier) => appServerWith(pinnedTool, [specifier]);
  const servers = {
    pinned: appServer,
    tag: serverOn("chrome-devtools-mcp@latest"),
    range: serverOn("chrome-devtools-mcp@^1.16.0"),
    different: serverOn("chrome-devtools-mcp@1.8.0"),
    none: serverOn("chrome-devtools-mcp"),
  };

  assert.deepEqual(serversWithoutArgument(servers, pinnedTool), ["tag", "range", "different", "none"]);
});

test("[MC-03] each server of .mcp.json has --no-page-id-routing", () => {
  assert.deepEqual(serversWithoutArgument(mcpServers, "--no-page-id-routing"), []);
});

test("[AS-7803] each server of .mcp.json has --no-usage-statistics", () => {
  assert.deepEqual(serversWithoutArgument(mcpServers, "--no-usage-statistics"), []);
});

test("a server without the flag is a fault", () => {
  const servers = {
    complete: appServer,
    routed: appServerWith("--no-page-id-routing", []),
    counted: appServerWith("--no-usage-statistics", []),
  };

  assert.deepEqual(serversWithoutArgument(servers, "--no-page-id-routing"), ["routed"]);
  assert.deepEqual(serversWithoutArgument(servers, "--no-usage-statistics"), ["counted"]);
});

test("[MC-04] no server of .mcp.json has an argument that is not in the fixed list", () => {
  assert.deepEqual(argumentsNotInList(mcpServers), []);
});

test("an argument that removes a tool category and the address of the other server are faults", () => {
  const servers = {
    "cogwork-app": appServerWith("-y", ["-y", "--slim", "--no-category-network", "--categoryMemory=false"]),
    "cogwork-instance": appServer,
  };

  assert.deepEqual(argumentsNotInList(servers), [
    "--slim",
    "--no-category-network",
    "--categoryMemory=false",
    "http://127.0.0.1:9333",
  ]);
});

test("the two servers of .mcp.json are the same, except the port", () => {
  const appServerOnInstancePort = JSON.parse(
    JSON.stringify(mcpServers["cogwork-app"]).replace(":9333", ":9334"),
  );

  assert.deepEqual(mcpServers["cogwork-instance"], appServerOnInstancePort);
});
