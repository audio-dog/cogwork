// PROTOTYPE (#1693), not for a pull request. The two modes of a case: a live
// run that records (HARNESS_RECORD=1), and a strict replay on the Fake Harness
// CLI (HARNESS_REPLAY=1). The live run gets a scratch Codex home with no MCP
// server and no hook of the person (TS-27).
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import type { Harness } from "./cases-common";
import { cursorSdkVersion, FIXED_KEY } from "./cursor/sdk-surface.mjs";

const here = import.meta.dirname;
const outDir = join(here, "recordings");
const shimDir = join(here, "fake", "bin");

const keptCodexLines = (text: string) => {
  const isModelKey = (line: string) => /^(model|model_provider|model_catalog_json|model_instructions_file)\s*=/.test(line);
  const lines = text.split("\n");
  const firstTable = lines.findIndex((line) => line.startsWith("["));
  const top = lines.slice(0, firstTable < 0 ? undefined : firstTable).filter(isModelKey);
  let inRouter = false;
  const tables = lines.filter((line) => {
    if (line.startsWith("[")) inRouter = line.startsWith("[model_providers.ramp-router");
    return inRouter;
  });
  return [...top, "", ...tables].join("\n");
};

export const scratchCodexHome = (name: string) => {
  const home = join(outDir, "codex-home", name);
  mkdirSync(home, { recursive: true });
  writeFileSync(join(home, "config.toml"), keptCodexLines(readFileSync(join(process.env.HOME!, ".codex", "config.toml"), "utf8")));
  return home;
};

/** Live runs load no settings file of the person: no hook, no MCP server (TS-27). */
export const liveSettingSources = (): Array<"user"> =>
  process.env.HARNESS_RECORD === "1" || process.env.HARNESS_REPLAY === "1" ? [] : ["user"];

const GATEWAY_KEYS = [
  "ANTHROPIC_BASE_URL",
  "ANTHROPIC_AUTH_TOKEN",
  "ANTHROPIC_CUSTOM_HEADERS",
  "CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY",
  "CLAUDE_CODE_GATEWAY_HINT_HEADERS",
];

export const claudeGatewayEnv = (): Record<string, string> => {
  const settings = JSON.parse(readFileSync(join(process.env.HOME!, ".claude", "settings.json"), "utf8"));
  return Object.fromEntries(GATEWAY_KEYS.map((key) => [key, settings.env[key]]));
};

const cursorSignIn = (): { readonly apiKey: string; readonly email: string } =>
  JSON.parse(readFileSync(join(homedir(), ".cogwork-probe", "cursor-sdk", "sign-in.json"), "utf8"));

/** TS-26: a live run uses the sign-in of the person. */
export const cursorApiKey = () => (process.env.HARNESS_REPLAY === "1" ? FIXED_KEY : cursorSignIn().apiKey);

/** The keys whose value changes between two live runs of one case, in what the adapter sends. */
const VOLATILE_KEYS: Record<Harness, string> = {
  claude: "request_id,uuid,session_id",
  codex: "clientUserMessageId",
  cursor: "",
};

const cliVersion = (command: string) => execFileSync(command, ["--version"], { encoding: "utf8" }).trim();

const versionOf: Record<Harness, () => string> = {
  claude: () => cliVersion("claude"),
  codex: () => cliVersion("codex"),
  cursor: cursorSdkVersion,
};

const recordEnv: Record<Harness, (name: string, raw: string) => Record<string, string>> = {
  codex: (name, raw) => ({ HARNESS_RECORD_TO: raw, CODEX_HOME: scratchCodexHome(name) }),
  claude: (_name, raw) => ({ HARNESS_RECORD_TO: raw, ...claudeGatewayEnv() }),
  cursor: (_name, raw) => ({ CURSOR_SDK_RECORD_TO: raw }),
};

export const holdsCursorSecret = (text: string) => {
  const { apiKey, email } = cursorSignIn();
  return [apiKey, email].some((secret) => text.includes(secret));
};

type RecordingOutcome =
  | { readonly saved: boolean; readonly reason?: string; readonly final?: string; readonly lines?: number }
  | { readonly replayed: ReadonlyArray<Record<string, any>> }
  | undefined;

interface CaseRecording {
  readonly env: Record<string, string>;
  readonly mark: (mark: string) => void;
  readonly finish: (passed: boolean) => RecordingOutcome;
}

export const recordingFor = (harness: Harness, name: string): CaseRecording => {
  const raw = join(outDir, "raw", `${harness}-${name}.ndjson`);
  const final = join(outDir, `${harness}-${name}.ndjson`);
  if (process.env.HARNESS_RECORD === "1") {
    mkdirSync(join(outDir, "raw"), { recursive: true });
    rmSync(raw, { force: true });
    return {
      env: recordEnv[harness](name, raw),
      mark: (mark: string) => appendFileSync(raw, `${JSON.stringify({ type: "mark", name: mark })}\n`),
      finish: (passed: boolean) => {
        if (!passed) return { saved: false, reason: "the case did not pass" };
        const text = readFileSync(raw, "utf8");
        if (harness === "cursor" && holdsCursorSecret(text))
          return { saved: false, reason: "the messages hold a secret of the person" };
        const entries = text.split("\n").filter((line) => line.trim() !== "");
        const header = {
          type: "recording",
          harness,
          case: name,
          date: new Date().toISOString().slice(0, 10),
          version: versionOf[harness](),
          origin: "recorded",
        };
        writeFileSync(final, [JSON.stringify(header), ...entries, ""].join("\n"));
        return { saved: true, final, lines: entries.length };
      },
    };
  }
  if (process.env.HARNESS_REPLAY === "1") {
    const report = join(outDir, "replay", `${harness}-${name}.jsonl`);
    const marks = join(outDir, "replay", `${harness}-${name}.marks`);
    rmSync(marks, { recursive: true, force: true });
    mkdirSync(marks, { recursive: true });
    rmSync(report, { force: true });
    return {
      env: {
        PATH: `${shimDir}:${process.env.PATH}`,
        FAKE_HARNESS_RECORDING: final,
        FAKE_HARNESS_VOLATILE_KEYS: VOLATILE_KEYS[harness],
        FAKE_HARNESS_REPORT: report,
        FAKE_HARNESS_MARKS: marks,
      },
      mark: (mark: string) => writeFileSync(join(marks, mark), ""),
      finish: (_passed: boolean) => ({
        replayed: existsSync(report) ? readFileSync(report, "utf8").trim().split("\n").map((line) => JSON.parse(line)) : [],
      }),
    };
  }
  return { env: {}, mark: (_mark: string) => undefined, finish: (_passed: boolean) => undefined };
};
