import * as os from "node:os";

import * as Path from "effect/Path";

const daemonHomeFile = (name: string) =>
  Path.Path.useSync((path) => path.join(os.homedir(), ".cogwork", name));

export const defaultSocketPath = daemonHomeFile("cogwork.sock");

export const defaultControlStorePath = daemonHomeFile("control.db");

export const defaultTelemetryStorePath = daemonHomeFile("telemetry.db");

export const defaultCredentialsPath = daemonHomeFile("credentials.json");
