import {
  defineSandboxPolicy,
  evaluateCommand,
  type PolicyDecision,
  type SandboxPolicy,
} from "@tanstack/ai-sandbox";
import * as Schema from "effect/Schema";

import type { OperationPolicyProfile } from "../harness";

export type OwnedToolName = "read" | "write" | "edit" | "bash" | "glob" | "grep" | "webfetch";

// evaluateCommand anchors each pattern (`^…$`) and turns `*` into `.*` with no `s` flag, so `.`
// never matches a newline. decideTool therefore evaluates a bash command in this sequence:
// 1. Remove each `\`-newline continuation.
// 2. Split it into simple commands at each unquoted newline, `;`, `&&` and `||`, but not at `|`.
// 3. In the full command and in each simple command, collapse each whitespace run to one space and trim.
// 4. Evaluate the raw command, the full command and each simple command; the most restrictive
//    decision wins.
// The full-command pass stays because `*curl*|*sh*` must see the pipe. The raw pass keeps an allow
// rule from matching across a newline the splitter cannot see (a `'` in a `#` comment or a heredoc
// opens a quote that never closes), which would otherwise allow more than the raw match did. A rule
// matches a substring only with a leading and trailing `*`, and the single space in the `rm` rules
// pins the match to a path boundary so a worktree-relative delete (`rm -rf ./build`) stays allowed.
export const hardDenyCommands: ReadonlyArray<string> = [
  "*curl*|*sh*",
  "*wget*|*sh*",
  "*push*-f*main*",
  "*push*-f*master*",
  "*push*main*-f*",
  "*push*master*-f*",
  "*--no-preserve-root*",
  "*rm*-rf /*",
  "*rm*-fr /*",
  "*rm*-rf ~*",
  "*rm*-fr ~*",
  "*rm*-rf*$HOME*",
  "*rm*-fr*$HOME*",
];

export const readOnlyProfile = defineSandboxPolicy({
  commands: { deny: [...hardDenyCommands] },
  capabilities: { fileWrite: "deny", network: "allow" },
  default: "ask",
});

export const fullProfile = defineSandboxPolicy({
  commands: { deny: [...hardDenyCommands] },
  capabilities: { fileWrite: "allow", network: "allow" },
  default: "allow",
});

const profiles: Record<OperationPolicyProfile, SandboxPolicy> = {
  "read-only": readOnlyProfile,
  full: defineSandboxPolicy({
    ...fullProfile,
    commands: {
      deny: [...hardDenyCommands, "*git push*", "*git -* push*", "*git send-pack*", "*git -* send-pack*"],
    },
  }),
};

export const policyForProfile = (profile: OperationPolicyProfile) => profiles[profile];

type Capability = "read" | "fileWrite" | "network" | "command";

const toolCapability: Record<OwnedToolName, Capability> = {
  read: "read",
  glob: "read",
  grep: "read",
  write: "fileWrite",
  edit: "fileWrite",
  webfetch: "network",
  bash: "command",
};

const fallbackDecision = (profile: SandboxPolicy) => profile.default ?? "ask";

const lineContinuation = "\\\n";
const shellToken = /'[^']*'?|"(?:\\[\s\S]|[^"\\])*"?|\\[\s\S]|&&|\|\||[;\n]|[^'"\\;&|\n]+|[\s\S]/g;
const commandSeparators = new Set(["&&", "||", ";", "\n"]);
const simpleCommandBoundary = "\0";

const collapseWhitespace = (command: string) => command.replace(/\s+/g, " ").trim();

const simpleCommands = (command: string) =>
  command
    .replace(shellToken, (token) => (commandSeparators.has(token) ? simpleCommandBoundary : token))
    .split(simpleCommandBoundary)
    .map(collapseWhitespace)
    .filter(Boolean);

const removeContinuations = (command: string) =>
  command.replace(shellToken, (token) => (token === lineContinuation ? "" : token));

const evaluateBash = (command: string, profile: SandboxPolicy) => {
  const joined = removeContinuations(command);
  const decisions = [command, collapseWhitespace(joined), ...simpleCommands(joined)].map((part) =>
    evaluateCommand(part, profile),
  );
  return (["deny", "ask"] as const).find((decision) => decisions.includes(decision)) ?? "allow";
};

export const decideTool = (profile: SandboxPolicy, tool: OwnedToolName, command = ""): PolicyDecision => {
  const capability = toolCapability[tool];
  if (capability === "command") return evaluateBash(command, profile);
  if (capability === "fileWrite") return profile.capabilities?.fileWrite ?? fallbackDecision(profile);
  if (capability === "network") return profile.capabilities?.network ?? fallbackDecision(profile);
  return "allow";
};

// The AFK keystone: with no human to answer, `ask` collapses to `deny`.
export const compileForAfk = (decision: PolicyDecision) => (decision === "allow" ? "allow" : "deny");

export const gateDecision = (profile: SandboxPolicy, tool: OwnedToolName, command?: string) =>
  compileForAfk(decideTool(profile, tool, command));

export interface PolicyDenied {
  readonly policy: "denied";
  readonly tool: OwnedToolName;
  readonly reason: string;
}

export const policyDenied = (tool: OwnedToolName, reason: string): PolicyDenied => ({
  policy: "denied",
  tool,
  reason,
});

const isDeniedResult = Schema.is(Schema.Struct({ policy: Schema.Literal("denied") }));

export const isPolicyDenied = (result: unknown): result is PolicyDenied => isDeniedResult(result);

const reasonByCapability: Record<Capability, string> = {
  read: "This read-only tool is always available under every policy profile.",
  fileWrite: "This operation's policy profile is read-only, so file writes are denied.",
  network: "Network access is denied by this operation's policy profile.",
  command:
    "This command is denied by policy — it is either not allowed in this operation or it matches a hard-deny rule (force-pushing to main, piping a download into a shell, or recursively deleting an absolute or home path). Take a different approach.",
};

export const denyReason = (tool: OwnedToolName) => reasonByCapability[toolCapability[tool]];
