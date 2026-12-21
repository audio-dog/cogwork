// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export type HarnessId = "codex" | "claude" | "cursor";

export interface HarnessModel {
  readonly slug: string;
  readonly name: string;
  readonly capabilities: ReadonlyArray<string>;
}

export interface HarnessConfigField {
  readonly key: string;
  readonly title: string;
  readonly description: string;
  readonly placeholder: string;
  readonly inAddDialog: boolean;
  readonly options?: ReadonlyArray<{ readonly value: string; readonly label: string }>;
  readonly accepts?: (value: string) => boolean;
}

export interface HarnessDescriptor {
  readonly id: HarnessId;
  readonly label: string;
  readonly glyph: "openai" | "claude" | "cursor";
  readonly hasCli: boolean;
  readonly updateCommand: string;
  readonly usageAccessReads: string;
  readonly customModelPlaceholder: string;
  readonly signInMethods: ReadonlyArray<string>;
  readonly pasteLabel: string | null;
  readonly pasteInputType: "password" | "url";
  readonly signedInMethod: string;
  readonly signInLink: string;
  readonly configFields: ReadonlyArray<HarnessConfigField>;
  readonly models: ReadonlyArray<HarnessModel>;
}

const acceptsAutoCompactWindow = (value: string) => {
  const tokens = Number(value);
  return Number.isInteger(tokens) && tokens >= 100_000 && tokens <= 1_000_000;
};

const model = (slug: string, name: string, ...capabilities: ReadonlyArray<string>): HarnessModel => ({
  slug,
  name,
  capabilities,
});

export const harnesses: ReadonlyArray<HarnessDescriptor> = [
  {
    id: "codex",
    label: "Codex",
    glyph: "openai",
    hasCli: true,
    updateCommand: "npm install -g @openai/codex@latest",
    usageAccessReads: "Reads its session history.",
    customModelPlaceholder: "gpt-6.7-codex-ultra-preview",
    signInMethods: [],
    pasteLabel: "If the final localhost page does not load, paste its full URL here.",
    pasteInputType: "url",
    signedInMethod: "ChatGPT Pro",
    signInLink: "https://auth.openai.com/oauth/authorize?client_id=codex",
    configFields: [
      {
        key: "binaryPath",
        title: "Binary path",
        description: "Path to the Codex binary used by this account.",
        placeholder: "codex",
        inAddDialog: true,
      },
      {
        key: "homePath",
        title: "CODEX_HOME path",
        description: "Custom Codex home and config directory.",
        placeholder: "~/.codex",
        inAddDialog: false,
      },
      {
        key: "launchArgs",
        title: "Launch arguments",
        description: "Additional CLI arguments passed to codex app-server on session start.",
        placeholder: "",
        inAddDialog: true,
      },
    ],
    models: [
      model("gpt-5.2-codex", "GPT-5.2 Codex", "Fast mode"),
      model("gpt-5.2", "GPT-5.2", "Fast mode"),
      model("gpt-5.1-codex-mini", "GPT-5.1 Codex Mini"),
    ],
  },
  {
    id: "claude",
    label: "Claude",
    glyph: "claude",
    hasCli: true,
    updateCommand: "claude update",
    usageAccessReads: "Reads its session history, and its sign-in to match limits to your account.",
    customModelPlaceholder: "claude-sonnet-5",
    signInMethods: ["Claude subscription", "Anthropic Console"],
    pasteLabel: "Paste the code",
    pasteInputType: "password",
    signedInMethod: "Claude Max",
    signInLink: "https://claude.ai/oauth/authorize?code=true",
    configFields: [
      {
        key: "binaryPath",
        title: "Binary path",
        description: "Path to the Claude binary used by this account.",
        placeholder: "claude",
        inAddDialog: true,
      },
      {
        key: "homePath",
        title: "CLAUDE_CONFIG_DIR path",
        description: "Custom Claude home and config directory. Keeps .claude.json and .claude separate.",
        placeholder: "~/.claude",
        inAddDialog: false,
      },
      {
        key: "autoCompactWindow",
        title: "Auto-compact after",
        description: "Compact after 100,000 to 1,000,000 tokens. Leave empty to use Claude's default.",
        placeholder: "e.g. 300000",
        inAddDialog: true,
        accepts: acceptsAutoCompactWindow,
      },
      {
        key: "idleCompaction",
        title: "Compact idle threads",
        description:
          "When to compact an idle thread over 200,000 tokens: after you return, or never. Overrides the default in Harnesses > Advanced.",
        placeholder: "",
        inAddDialog: true,
        options: [
          { value: "", label: "Use default" },
          { value: "on-return", label: "When you return" },
          { value: "never", label: "Never" },
        ],
      },
      {
        key: "launchArgs",
        title: "Launch arguments",
        description: "Additional CLI arguments passed on session start.",
        placeholder: "",
        inAddDialog: true,
      },
    ],
    models: [
      model("claude-opus-4-5", "Claude Opus 4.5"),
      model("claude-sonnet-4-5", "Claude Sonnet 4.5", "Fast mode"),
      model("claude-haiku-4-5", "Claude Haiku 4.5", "Fast mode", "No reasoning"),
    ],
  },
  {
    id: "cursor",
    label: "Cursor",
    glyph: "cursor",
    hasCli: false,
    updateCommand: "",
    usageAccessReads: "Asks Cursor for your account's usage, using the API key you gave Cogwork.",
    customModelPlaceholder: "claude-sonnet-4-6",
    signInMethods: [],
    pasteLabel: null,
    pasteInputType: "url",
    signedInMethod: "Cursor Pro",
    signInLink: "https://cursor.com/loginDeepControl?mode=login",
    configFields: [],
    models: [
      model("auto", "Auto"),
      model("composer-1", "Composer 1", "Fast mode"),
      model("claude-opus-4-5", "Claude Opus 4.5"),
      model("claude-sonnet-4-5", "Claude Sonnet 4.5"),
      model("gpt-5.2", "GPT-5.2"),
      model("gpt-5.2-codex", "GPT-5.2 Codex"),
      model("gemini-3-pro", "Gemini 3 Pro"),
      model("grok-code-fast-1", "Grok Code Fast 1", "No reasoning"),
    ],
  },
];

export function harnessOf(id: HarnessId) {
  const harness = harnesses.find((candidate) => candidate.id === id);
  if (!harness) throw new Error(`No Harness has the id ${id}`);
  return harness;
}

export const accountsSectionId = "harness-accounts";
export const accountEnabledKey = (accountId: string) => `harnesses.accounts.${accountId}.enabled`;

export const harnessesSections: ReadonlyArray<SettingsSectionLayout> = [
  { id: accountsSectionId, title: "Accounts" },
  { id: "harness-advanced", title: "Advanced" },
];

const page = "harnesses" as const;

const accountEnabled = (accountId: string, displayName: string): SettingDefinition => ({
  page,
  key: accountEnabledKey(accountId),
  section: accountsSectionId,
  title: displayName,
  ariaLabel: `Enable ${displayName}`,
  description: "",
  control: { kind: "switch" },
  default: true,
  projectCanOverride: true,
  projectFileCannotHold: true,
  searchTerms: "account harness enable disable on off sign in",
});

export const harnessesDefinitions: ReadonlyArray<SettingDefinition> = [
  accountEnabled("codex", "Codex"),
  accountEnabled("claude", "Claude"),
  accountEnabled("claude-work", "Claude · Work"),
  accountEnabled("cursor", "Cursor"),
  {
    page,
    key: "harnesses.idleCompaction",
    section: "harness-advanced",
    title: "Compact idle threads",
    description:
      "When to compact an idle Claude thread over 200,000 tokens: after you return, or never. Each Claude account can override this.",
    control: {
      kind: "select",
      options: [
        { value: "on-return", label: "When you return" },
        { value: "never", label: "Never" },
      ],
    },
    default: "on-return",
    projectCanOverride: false,
    searchTerms: "compact idle claude tokens cache",
  },
  {
    page,
    key: "harnesses.updateChecks",
    section: "harness-advanced",
    title: "Harness update checks",
    ariaLabel: "Check Harness versions",
    description:
      "Check installed Harness CLIs for newer available versions and fetch model catalog updates. When off, new models may not appear.",
    control: { kind: "switch" },
    default: true,
    projectCanOverride: false,
    searchTerms: "installed cli versions newer available codex claude cursor update",
  },
];
