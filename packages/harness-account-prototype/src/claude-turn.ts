import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { HarnessCommandError, runHarnessCommand } from "./harness-command";
import { markerMcpServerName, markerSkillName, scratchPaths } from "./scratch";

const turnDeadline = "3 minutes";
const turnModel = "haiku";

export const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export type Credential = "gateway" | "sign-in";
const credential: Credential = process.env.COGWORK_1763_CREDENTIAL === "gateway" ? "gateway" : "sign-in";

const GatewaySettings = Schema.fromJsonString(
  Schema.Struct({
    env: Schema.Struct({ ANTHROPIC_AUTH_TOKEN: Schema.String, ANTHROPIC_BASE_URL: Schema.String }),
  }),
);

/**
 * `COGWORK_1763_CREDENTIAL=gateway`: each turn uses the gateway token of the person's own settings,
 * which replaces the sign-in of the folder (case 1b). The error holds no cause, because a decode
 * error can quote the file and the file holds the token.
 */
const readGatewayEnv = Effect.fnUntraced(function* (turnCredential: Credential) {
  if (turnCredential === "sign-in") return {};
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const paths = yield* scratchPaths;
  const settingsFile = path.join(paths.home, ".claude", "settings.json");
  return yield* fileSystem.readFileString(settingsFile).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(GatewaySettings)),
    Effect.map((settings) => settings.env),
    Effect.mapError(
      () => new HarnessCommandError({ reason: "spawn", command: `read the gateway env of ${settingsFile}` }),
    ),
  );
});

interface ClaudeTurn {
  readonly configDir: string;
  readonly prompt: string;
  readonly sessionArgs: ReadonlyArray<string>;
  readonly env?: Record<string, string>;
  readonly credential?: Credential;
}

export const runClaudeTurn = Effect.fn("runClaudeTurn")(function* (turn: ClaudeTurn) {
  const paths = yield* scratchPaths;
  const turnCredential = turn.credential ?? credential;
  const result = yield* runHarnessCommand({
    command: "claude",
    args: [
      "-p",
      turn.prompt,
      "--output-format",
      "stream-json",
      "--verbose",
      "--model",
      turnModel,
      ...turn.sessionArgs,
    ],
    env: {
      CLAUDE_CONFIG_DIR: turn.configDir,
      ENABLE_CLAUDEAI_MCP_SERVERS: "false",
      ...(yield* readGatewayEnv(turnCredential)),
      ...turn.env,
    },
    cwd: paths.project,
    deadline: turnDeadline,
  });
  const events = result.stdout.split("\n").map(parseJson).filter(Predicate.isObject);
  const init = events.find((event) => event.type === "system" && event.subtype === "init");
  const last = events.findLast((event) => event.type === "result");
  const mcpServers = Array.isArray(init?.mcp_servers) ? init.mcp_servers : [];
  const skills = Array.isArray(init?.skills) ? init.skills : [];
  return {
    credential: turnCredential,
    exitCode: result.exitCode,
    stderr: result.stderr.trim().slice(0, 600),
    stdoutThatIsNotJson: result.stdout
      .split("\n")
      .filter((line) => line.trim().length > 0 && !Predicate.isObject(parseJson(line)))
      .join("\n")
      .slice(0, 600),
    sessionId: last?.session_id ?? init?.session_id,
    apiKeySource: init?.apiKeySource,
    mcpServerCount: mcpServers.length,
    markerMcpServer: mcpServers.find(
      (server) => Predicate.isObject(server) && server.name === markerMcpServerName,
    ),
    markerSkillListed: skills.includes(markerSkillName),
    isError: last?.is_error,
    resultText: typeof last?.result === "string" ? last.result.slice(0, 300) : last?.result,
  };
});
