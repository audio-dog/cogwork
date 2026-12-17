import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

import { codeWord, instructionsMarker, realHome, skillName } from "./cases.mjs";

const envelopes = (body, offset = 0) => {
  const hasEnvelope =
    body.length >= offset + 5 &&
    body[offset] <= 3 &&
    body.readUInt32BE(offset + 1) <= body.length - offset - 5;
  if (!hasEnvelope) return offset === 0 ? [body] : [];
  const end = offset + 5 + body.readUInt32BE(offset + 1);
  const payload = body.subarray(offset + 5, end);
  const isCompressed = (body[offset] & 1) === 1;
  return [isCompressed ? gunzipSync(payload) : payload, ...envelopes(body, end)];
};

const capturedText = (captureDir) =>
  readdirSync(captureDir)
    .flatMap((file) => envelopes(readFileSync(join(captureDir, file))))
    .map((payload) => payload.toString("latin1"))
    .join("\n");

export const sentToService = (captureDir, runDir) => {
  const text = capturedText(captureDir);
  const needles = {
    packageSkillName: skillName,
    packageSkillDescription: "Gives the Cogwork stack code word",
    packageSkillBody: codeWord,
    cwdSkill: "cwd-probe",
    homeCursorSkill: "home-cursor-probe",
    homeAgentsSkill: "home-agents-probe",
    homeClaudeSkill: "home-claude-probe",
    homeCodexSkill: "home-codex-probe",
    homeBuiltinSkill: "home-builtin-probe",
    toolSkillList: "skill-list",
    toolSkillLoad: "skill-load",
    mcpInstructionsMarker: instructionsMarker,
    mcpResourceUri: "cogwork-skill://",
    pathLine: "Cogwork ships Skills",
    customToolsServer: "custom-user-tools",
  };
  return {
    requests: readdirSync(captureDir),
    bytes: text.length,
    contains: Object.fromEntries(
      Object.entries(needles).map(([label, needle]) => [label, text.includes(needle)]),
    ),
    skillFiles: [...new Set(text.match(/\/[\w@./ -]*SKILL\.md/g) ?? [])].map((path) =>
      path.replace(realHome, "~").replace(runDir, "<run>"),
    ),
  };
};
