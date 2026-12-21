// PROTOTYPE (#1735), not for a pull request. The client of the prototype
// daemon, for the case runner. It is test code: it uses `node:child_process`.
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const here = import.meta.dirname;
const repo = join(here, "..", "..", "..", "..");
// Not `.bin/tsx`: it forks, and a SIGKILL of a case would reach the wrapper and miss the daemon.
const tsxLoader = pathToFileURL(join(repo, "node_modules", "tsx", "dist", "esm", "index.mjs")).href;

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class CaseLog {
  readonly lines: Array<string> = [];
  constructor(readonly path: string) {
    mkdirSync(join(here, "out"), { recursive: true });
  }
  note(text: string, value?: unknown) {
    const line = `${new Date().toISOString()} ${text}${value === undefined ? "" : ` ${JSON.stringify(value)}`}`;
    this.lines.push(line);
    appendFileSync(this.path, `${line}\n`);
    console.log(line.slice(0, 600));
  }
}

export const newWorkFolder = (name: string) => {
  const folder = mkdtempSync(join(tmpdir(), `cogwork-1735-${name}-`));
  execFileSync("git", ["init", "-q"], { cwd: folder });
  return folder;
};

/**
 * The folders of a Cursor run. `@cursor/sdk` asks no approval for a read in
 * the work folder, so that folder is empty, and the state of the SDK is beside it.
 */
export const newCursorFolders = (name: string) => {
  const parent = join(homedir(), ".cogwork-probe", "live-runs");
  mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, `${name}-`));
  const folders = { work: join(root, "work"), state: join(root, "state") };
  Object.values(folders).forEach((folder) => mkdirSync(folder));
  return { ...folders, remove: () => rmSync(root, { recursive: true }) };
};

export const newDataFolder = (name: string) => mkdtempSync(join(tmpdir(), `cogwork-1735-data-${name}-`));

export class Daemon {
  private nextId = 1;
  private readonly waiting = new Map<
    number,
    (value: { ok: boolean; result?: any; error?: string }) => void
  >();
  readonly exited: Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
  booted!: Promise<any>;
  private constructor(
    readonly child: ChildProcess,
    readonly log: CaseLog,
  ) {
    this.exited = new Promise((resolve) => child.once("exit", (code, signal) => resolve({ code, signal })));
  }

  static start(dataDir: string, log: CaseLog, env: Record<string, string> = {}) {
    const child = spawn(process.execPath, ["--import", tsxLoader, join(here, "daemon.ts"), dataDir], {
      cwd: here,
      env: { ...process.env, ...env },
      stdio: ["pipe", "pipe", "pipe"],
    });
    const daemon = new Daemon(child, log);
    let buffer = "";
    let onBoot: (value: any) => void;
    daemon.booted = new Promise((resolve) => {
      onBoot = resolve;
    });
    child.stdout!.setEncoding("utf8");
    child.stdout!.on("data", (chunk: string) => {
      buffer += chunk;
      for (let at = buffer.indexOf("\n"); at >= 0; at = buffer.indexOf("\n")) {
        const line = buffer.slice(0, at);
        buffer = buffer.slice(at + 1);
        if (line.trim() === "") continue;
        let message;
        try {
          message = JSON.parse(line);
        } catch {
          appendFileSync(log.path, `  [daemon stdout] ${line}\n`);
          continue;
        }
        if (message.event === "booted") {
          log.note("daemon booted", message);
          onBoot(message);
        } else if (typeof message.id === "number") daemon.waiting.get(message.id)?.(message);
      }
    });
    child.stderr!.setEncoding("utf8");
    child.stderr!.on("data", (chunk: string) => {
      for (const line of chunk.split("\n"))
        if (line.trim() !== "") appendFileSync(log.path, `  [daemon] ${line}\n`);
    });
    return daemon;
  }

  call(op: string, args: Record<string, unknown> = {}, timeoutMs = 90_000): Promise<any> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${op} timed out`)), timeoutMs);
      this.waiting.set(id, (message) => {
        clearTimeout(timer);
        this.waiting.delete(id);
        if (message.ok) resolve(message.result);
        else reject(new Error(`${op}: ${message.error}`));
      });
      this.child.stdin!.write(`${JSON.stringify({ id, op, ...args })}\n`);
    });
  }

  view(threadId: string) {
    return this.call("view", { threadId });
  }

  async waitView(threadId: string, label: string, predicate: (view: any) => boolean, timeoutMs = 120_000) {
    const until = Date.now() + timeoutMs;
    let last: any;
    while (Date.now() < until) {
      last = await this.view(threadId);
      if (predicate(last)) {
        this.log.note(`state: ${label}`, brief(last));
        return last;
      }
      await sleep(300);
    }
    this.log.note(`TIMEOUT waiting for: ${label}`, brief(last));
    throw new Error(`timeout: ${label}`);
  }

  async feed(threadId: string, ms = 1500) {
    return (await this.call("feed", { threadId, ms })) as Array<any>;
  }

  signal(signal: NodeJS.Signals) {
    this.child.kill(signal);
  }

  async stop() {
    this.child.stdin!.end();
    await Promise.race([this.exited, sleep(10_000)]);
  }
}

export const brief = (view: any) =>
  view === null
    ? null
    : {
        pid: view.process?.pid,
        turn: view.turn?.inputId?.slice(0, 8) ?? null,
        requests: view.requests.map((request: any) => `${request.origin}:${request.id}`),
        background: view.background.map(
          (item: any) => `${item.kind}:${item.id}${item.holdsThread ? "*" : ""}`,
        ),
        activity: view.activity,
        hold: view.hold,
        mode: view.inputs?.permissionMode,
      };

/** The plugin events and the other Cogwork events of a feed. */
export const cogworkEvents = (feed: Array<any>) =>
  feed.flatMap((item) => {
    const chunk = item.event ?? item.chunk ?? item;
    const name = chunk?.name;
    const value = chunk?.value;
    if (
      name === "harness.plugin.event" ||
      name === "harness:plugin-event" ||
      value?.plugin === "cogwork/harness-interaction"
    ) {
      return [{ cursor: item.cursor, name: value?.name, value: value?.value }];
    }
    if (typeof name === "string" && name.startsWith("cogwork."))
      return [{ cursor: item.cursor, name, value }];
    return [];
  });

export const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

export const psTree = () =>
  execFileSync("ps", ["-A", "-o", "pid=,ppid=,rss=,command="], { encoding: "utf8" })
    .split("\n")
    .map((line) => line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/))
    .filter((match): match is RegExpMatchArray => match !== null)
    .map((match) => ({
      pid: Number(match[1]),
      ppid: Number(match[2]),
      rssKb: Number(match[3]),
      command: match[4]!,
    }));

export const descendants = (root: number) => {
  const rows = psTree();
  const found: typeof rows = [];
  let frontier = [root];
  while (frontier.length > 0) {
    const next = rows.filter((row) => frontier.includes(row.ppid));
    found.push(...next);
    frontier = next.map((row) => row.pid);
  }
  return found;
};
