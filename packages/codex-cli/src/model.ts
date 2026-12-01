import type { SubagentRunner } from "@cogwork/engine";

import { type CodexModel, codexCatalog, codexEfforts } from "./models.generated";

export const codexModelLevels = {
  light: "gpt-5.6-luna",
  deep: "gpt-5.6-sol",
} satisfies SubagentRunner.ModelLevels<CodexModel>;

export const codexNativeEffort = (modelId: string, selected: string | null) => {
  const model = codexCatalog.models.find(({ value }) => value === modelId);
  const descriptor = model?.options?.find(({ id }) => id === "effort");
  const selection = selected ?? descriptor?.defaultValue;
  const choices = descriptor?.type === "select" ? descriptor.values : [];
  const choice = choices.find(({ value }) => value === selection)?.value;
  const effort = codexEfforts.find((value) => value === choice);
  const hasNativeEffort = effort !== undefined;
  if (hasNativeEffort) return effort;
  throw new Error(`unsupported Codex reasoning effort: ${selection}`);
};
