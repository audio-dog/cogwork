import { type CaseBody, turnEnded } from "./cases-common";
// PROTOTYPE (#1735), not for a pull request. Case 22: the memory of each live
// process and of its children, at the start and after a long turn.
import { descendants, psTree } from "./client";

const T = "t-1";

const memoryOf = (pid: number) => {
  const own = psTree().find((row) => row.pid === pid);
  const below = descendants(pid);
  return {
    processMb: Math.round((own?.rssKb ?? 0) / 1024),
    childrenMb: Math.round(below.reduce((sum, row) => sum + row.rssKb, 0) / 1024),
    children: below.map((row) => `${row.command.slice(0, 50)} ${Math.round(row.rssKb / 1024)} MB`),
  };
};

const LONG_TURN =
  "Do these steps one at a time, each with its own shell command, and read each output: " +
  "1) `ls -la /usr/bin | head -200`, 2) `git status`, 3) `uname -a`, 4) `ps -A | head -100`, 5) `env | sort | head -50`, " +
  "6) `find /usr/share -maxdepth 2 | head -300`, 7) `cat /etc/hosts`, 8) `df -h`, 9) `ls -la ~ | head -50`, 10) `date`. " +
  "Then write a summary of ten lines, one line for each output.";

export const case22: CaseBody = async ({ daemon, inputs, facts, check }) => {
  const receipt = await daemon.call("send", {
    threadId: T,
    text: "Do not run any command. Reply with exactly one word: START.",
    inputs: inputs("bypassPermissions"),
  });
  await daemon.waitView(T, "the first turn ended", turnEnded);
  facts.atStart = memoryOf(receipt.pid);
  daemon.log.note("memory at the start", facts.atStart);
  const started = Date.now();
  await daemon.call("send", { threadId: T, text: LONG_TURN, inputs: inputs("bypassPermissions") });
  await daemon.waitView(T, "the long turn ended", turnEnded, 300_000);
  facts.longTurnSeconds = Math.round((Date.now() - started) / 1000);
  facts.afterLongTurn = memoryOf(receipt.pid);
  daemon.log.note("memory after the long turn", facts.afterLongTurn);
  check("measured", true);
};
