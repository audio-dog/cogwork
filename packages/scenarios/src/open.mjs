// Starts one instance of the built desktop app with a Chrome DevTools Protocol port, and keeps it open
// until the command gets SIGINT, SIGTERM or SIGHUP. See packages/scenarios/AGENTS.md.
import { prepareInstance } from "./instance.mjs";
import { openInstance } from "./open-instance.mjs";

process.exitCode = await openInstance({
  // The `cogwork-instance` server in `.mcp.json` attaches to this port. The app of the person uses 9333.
  port: 9334,
  prepare: prepareInstance,
  signals: process,
  log: console.log,
  logError: console.error,
});
