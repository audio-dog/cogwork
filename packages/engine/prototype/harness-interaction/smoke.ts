// PROTOTYPE (#1735): one turn on one Harness, to check the path end to end.
//   tsx smoke.ts codex|claude
import { join } from "node:path";

import { brief, CaseLog, cogworkEvents, Daemon, newDataFolder, newWorkFolder } from "./client";

const harness = (process.argv[2] ?? "codex") as "codex" | "claude";
const log = new CaseLog(join(import.meta.dirname, "out", `smoke-${harness}.log`));
const daemon = Daemon.start(newDataFolder("smoke"), log, { PROTOTYPE_IDLE_MS: "20000" });
await daemon.booted;
const cwd = newWorkFolder("smoke");
const inputs = {
  harness,
  cwd,
  permissionMode: "default",
  ...(harness === "claude" ? { model: "haiku" } : {}),
};
const receipt = await daemon.call("send", {
  threadId: "t-smoke",
  text: "Reply with the one word PONG.",
  inputs,
});
log.note("receipt", receipt);
await daemon.waitView("t-smoke", "turn ended", (view) => view?.turn === null, 120_000);
const feed = await daemon.feed("t-smoke");
log.note("feed size", feed.length);
log.note("feed kinds", [...new Set(feed.map((item) => item.event?.type ?? item.type))]);
log.note("cogwork events", cogworkEvents(feed));
log.note("last items", feed.slice(-6));
log.note("view", brief(await daemon.view("t-smoke")));
await daemon.stop();
log.note("daemon exit", await daemon.exited);
