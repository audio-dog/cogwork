// PROTOTYPE — throwaway (#1739).
import type { SettingOption } from "./settings-prototype-definitions";

export const pickerModels = [
  { value: "claude:opus", label: "Claude · Opus 5", pickerName: "Opus 5" },
  { value: "claude:sonnet", label: "Claude · Sonnet 5.5", pickerName: "Sonnet 5.5" },
  { value: "claude:haiku", label: "Claude · Haiku 5", pickerName: "Haiku 5" },
  { value: "codex:gpt-6", label: "Codex · GPT-5.6", pickerName: "GPT-5.6" },
  { value: "codex:gpt-6-luna", label: "Codex · GPT-5.6 mini", pickerName: "GPT-5.6 mini" },
  { value: "cursor:composer", label: "Cursor · Composer 2.5", pickerName: "Composer 2.5" },
] as const;

export const pickerModelOptions: ReadonlyArray<SettingOption> = pickerModels.map(({ value, label }) => ({
  value,
  label,
}));

export const effortOptions: ReadonlyArray<SettingOption> = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "max", label: "Max" },
];
