export type ProviderGlyph = "openai" | "cursor" | "claude" | "anthropic" | "sparkle";

const presentation = new Map<string, { readonly label: string; readonly glyph: ProviderGlyph }>([
  ["codex", { label: "Codex", glyph: "openai" }],
  ["claude", { label: "Claude Code", glyph: "claude" }],
  ["claude-ramp-router", { label: "Claude Code (Ramp Router)", glyph: "claude" }],
  ["cursor", { label: "Cursor", glyph: "cursor" }],
  ["provider", { label: "Anthropic", glyph: "anthropic" }],
]);

export const providerLabel = (provider: string) => presentation.get(provider)?.label ?? provider;

export const providerGlyph = (provider: string): ProviderGlyph =>
  presentation.get(provider)?.glyph ?? "sparkle";
