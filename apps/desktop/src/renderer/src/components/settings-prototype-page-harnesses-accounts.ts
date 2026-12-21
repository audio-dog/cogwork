// PROTOTYPE — throwaway (#1739).
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";

import { type HarnessId, harnessOf, harnesses } from "./settings-prototype-page-harnesses-data";

export interface EnvironmentVariable {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly sensitive: boolean;
  readonly saved: boolean;
}

export interface CustomModel {
  readonly slug: string;
  readonly name: string;
}

export type UsageState = "hasUsage" | "noUsageLeft" | "notKnown";

export interface AccountUsage {
  readonly models: string;
  readonly state: UsageState;
  readonly until: string | null;
}

export type SignInPhase = "idle" | "waiting" | "cancelled";

export interface HarnessAccount {
  readonly id: string;
  readonly harness: HarnessId;
  readonly label: string;
  readonly accentColor: string | null;
  readonly isFirst: boolean;
  readonly enabledWithoutSetting: boolean;
  readonly installed: boolean;
  readonly version: string | null;
  readonly updateVersion: string | null;
  readonly signedIn: boolean;
  readonly email: string | null;
  readonly signInExpiresOn: string | null;
  readonly signInPhase: SignInPhase;
  readonly apiKeySaved: boolean;
  readonly usageAccess: boolean;
  readonly usage: ReadonlyArray<AccountUsage>;
  readonly config: Readonly<Record<string, string>>;
  readonly environment: ReadonlyArray<EnvironmentVariable>;
  readonly hiddenModels: ReadonlyArray<string>;
  readonly favoriteModels: ReadonlyArray<string>;
  readonly modelOrder: ReadonlyArray<string>;
  readonly customModels: ReadonlyArray<CustomModel>;
}

export const fixtureToday = DateTime.makeUnsafe("2026-12-17T10:00:00");
export const signInExpiryNoticeDays = 7;

const accountDefaults = {
  accentColor: null,
  isFirst: true,
  enabledWithoutSetting: true,
  installed: true,
  updateVersion: null,
  signInExpiresOn: null,
  signInPhase: "idle",
  apiKeySaved: false,
  usageAccess: true,
  config: {},
  environment: [],
  hiddenModels: [],
  favoriteModels: [],
  modelOrder: [],
  customModels: [],
} as const;

export const fixtureAccounts: ReadonlyArray<HarnessAccount> = [
  {
    ...accountDefaults,
    id: "codex",
    harness: "codex",
    label: "",
    version: "0.178.0",
    updateVersion: "0.180.0",
    signedIn: true,
    email: "taylor@example.com",
    usage: [{ models: "All models", state: "noUsageLeft", until: "14:05" }],
    favoriteModels: ["gpt-5.2-codex"],
  },
  {
    ...accountDefaults,
    id: "claude",
    harness: "claude",
    label: "",
    version: "2.1.347",
    signedIn: true,
    email: "taylor@example.com",
    usage: [{ models: "All models", state: "hasUsage", until: null }],
    hiddenModels: ["claude-haiku-4-5"],
  },
  {
    ...accountDefaults,
    id: "claude-work",
    harness: "claude",
    label: "Work",
    accentColor: "#d97706",
    isFirst: false,
    version: "2.1.347",
    signedIn: true,
    email: "taylor@work.example.com",
    signInExpiresOn: "2026-12-22",
    usage: [
      { models: "Claude Opus 4.5", state: "noUsageLeft", until: "Mon 09:00" },
      { models: "Other models", state: "hasUsage", until: null },
    ],
    environment: [
      {
        id: "env-1",
        name: "ANTHROPIC_BASE_URL",
        value: "https://llm.work.example.com",
        sensitive: false,
        saved: true,
      },
    ],
  },
  {
    ...accountDefaults,
    id: "cursor",
    harness: "cursor",
    label: "",
    version: null,
    signedIn: false,
    email: null,
    usageAccess: false,
    usage: [],
  },
];

export function accountDisplayName(account: Pick<HarnessAccount, "harness" | "label">) {
  const harnessLabel = harnessOf(account.harness).label;
  return account.label.trim() ? `${harnessLabel} · ${account.label.trim()}` : harnessLabel;
}

export const versionLabel = (version: string | null) => (version ? `v${version}` : null);

const slugOf = (label: string) =>
  label
    .toLowerCase()
    .trim()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");

export function accountIdFromLabel(harness: HarnessId, label: string, takenIds: ReadonlyArray<string>) {
  const base = [harness, slugOf(label)].filter(Boolean).join("-");
  const candidates = [base, ...takenIds.map((_taken, index) => `${base}-${index + 2}`)];
  return candidates.find((candidate) => !takenIds.includes(candidate)) ?? `${base}-${takenIds.length + 2}`;
}

export const defaultAccountLabel = (harness: HarnessId, accounts: ReadonlyArray<HarnessAccount>) =>
  `Account ${accounts.filter((account) => account.harness === harness).length + 1}`;

const firstAccountLeading = (ofHarness: ReadonlyArray<HarnessAccount>) => [
  ...ofHarness.filter((account) => account.isFirst),
  ...ofHarness.filter((account) => !account.isFirst),
];

export const sortedAccounts = (accounts: ReadonlyArray<HarnessAccount>) =>
  harnesses.flatMap((harness) =>
    firstAccountLeading(accounts.filter((account) => account.harness === harness.id)),
  );

export type StatusTone = "none" | "warning" | "error";

export interface AccountStatus {
  readonly headline: string;
  readonly detail: string | null;
  readonly tone: StatusTone;
}

interface StatusFacts {
  readonly account: HarnessAccount;
  readonly enabled: boolean;
}

const withMethod = (headline: string, account: HarnessAccount) =>
  account.signedIn ? `${headline} · ${harnessOf(account.harness).signedInMethod}` : headline;

const statusRules: ReadonlyArray<{
  readonly applies: (facts: StatusFacts) => boolean;
  readonly status: (account: HarnessAccount) => AccountStatus;
}> = [
  {
    applies: (facts) => !facts.enabled,
    status: () => ({ headline: "Disabled", detail: null, tone: "none" }),
  },
  {
    applies: (facts) => !facts.account.installed,
    status: () => ({ headline: "Not installed", detail: "CLI not detected on PATH.", tone: "error" }),
  },
  {
    applies: (facts) => !facts.account.signedIn && !facts.account.apiKeySaved,
    status: () => ({ headline: "Signed out", detail: null, tone: "warning" }),
  },
  {
    applies: (facts) => facts.account.apiKeySaved && !facts.account.signedIn,
    status: () => ({ headline: "Authenticated · API key", detail: null, tone: "none" }),
  },
  {
    applies: () => true,
    status: (account) => ({ headline: withMethod("Authenticated", account), detail: null, tone: "none" }),
  },
];

export function accountStatus(account: HarnessAccount, enabled: boolean): AccountStatus {
  const facts = { account, enabled };
  const rule =
    statusRules.find((candidate) => candidate.applies(facts)) ?? statusRules[statusRules.length - 1];
  return rule ? rule.status(account) : { headline: "Available", detail: null, tone: "none" };
}

const dayMilliseconds = 86_400_000;

function expiryOn(signInExpiresOn: string) {
  const expiresOn = DateTime.makeUnsafe(`${signInExpiresOn}T00:00:00`);
  return {
    days: Math.ceil((expiresOn.epochMilliseconds - fixtureToday.epochMilliseconds) / dayMilliseconds),
    dateLabel: DateTime.format(expiresOn, { locale: "en", day: "numeric", month: "short" }),
  };
}

export const signInExpiry = (account: HarnessAccount) =>
  Option.fromNullOr(account.signedIn ? account.signInExpiresOn : null).pipe(
    Option.map(expiryOn),
    Option.filter((expiry) => expiry.days <= signInExpiryNoticeDays),
    Option.getOrNull,
  );

const usageWords: Readonly<Record<UsageState, (usage: AccountUsage) => string>> = {
  hasUsage: () => "Has usage",
  noUsageLeft: (usage) => (usage.until ? `No usage left until ${usage.until}` : "No usage left"),
  notKnown: () => "Not known",
};

export const usageStateWords = (usage: AccountUsage) => usageWords[usage.state](usage);

const usageNotKnown: ReadonlyArray<AccountUsage> = [{ models: "All models", state: "notKnown", until: null }];

export const accountUsage = (account: HarnessAccount) =>
  account.usageAccess && account.signedIn && account.usage.length > 0 ? account.usage : usageNotKnown;

export const hasAccountSettings = (account: HarnessAccount) =>
  account.label !== "" ||
  account.accentColor !== null ||
  account.environment.length > 0 ||
  Object.values(account.config).some((value) => value !== "");

export const resetAccount = (account: HarnessAccount): HarnessAccount => ({
  ...account,
  label: "",
  accentColor: null,
  config: {},
  environment: [],
});

export function newAccount(input: {
  readonly harness: HarnessId;
  readonly label: string;
  readonly accentColor: string | null;
  readonly config: Readonly<Record<string, string>>;
  readonly apiKeySaved: boolean;
  readonly accounts: ReadonlyArray<HarnessAccount>;
}): HarnessAccount {
  const harness = harnessOf(input.harness);
  const first = input.accounts.find((account) => account.harness === input.harness && account.isFirst);
  return {
    ...accountDefaults,
    id: accountIdFromLabel(
      input.harness,
      input.label,
      input.accounts.map((account) => account.id),
    ),
    harness: input.harness,
    label: input.label.trim(),
    accentColor: input.accentColor,
    isFirst: false,
    version: harness.hasCli ? (first?.version ?? null) : null,
    signedIn: false,
    email: null,
    apiKeySaved: input.apiKeySaved,
    usageAccess: false,
    usage: [],
    config: input.config,
  };
}
