// PROTOTYPE, not for a pull request. The driver of the real Cursor Harness (`@cursor/sdk`, a local
// agent in a child program) against the Cogwork Tool endpoint of the probe.
//
//   node real-cursor.mjs <case>          one case; the output is also in out/<case>.log
//   node real-cursor.mjs                 the list of the cases
//
// Environment:
//   ORIGIN               use this running daemon; the driver starts none
//   COGWORK_PROBE_PORT   the port of the daemon that the driver starts (default 47733; 0: a free port)
//   CURSOR_MODEL         the model of the SDK agent (default `default`)
//   CURSOR_ROUTE         the route of the case `concurrent`: `M` (default), or `T` (the log is `concurrent-t`)
//
// A case id has the case number and the route: `m` is route M (one `mcpServers` entry, Full
// access), and `t` is route T (custom tools in the child, below Full access).
import { callCases } from "./cases-calls.mjs";
import { daemonCases } from "./cases-daemon.mjs";
import { entryCases } from "./cases-entry.mjs";
import { permissionCases } from "./cases-permission.mjs";
import { routeTCases } from "./cases-route-t.mjs";
import { timeCases } from "./cases-time.mjs";
import { tokenCases } from "./cases-token.mjs";

export const cases = {
  ...entryCases,
  ...tokenCases,
  ...callCases,
  ...permissionCases,
  ...timeCases,
  ...daemonCases,
  ...routeTCases,
};

if (import.meta.main) {
  const name = process.argv[2];
  if (!name || !cases[name]) {
    console.error(`Usage: node real-cursor.mjs <case>\nCases: ${Object.keys(cases).join(" ")}`);
    process.exit(1);
  }
  await cases[name]();
}
