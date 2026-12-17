// PROTOTYPE — throwaway (#1739).
import { createContext, type ReactNode, use, useState } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { findDefinition } from "./settings-prototype-definitions";
import {
  fixtureAccounts,
  type HarnessAccount,
  resetAccount,
  sortedAccounts,
} from "./settings-prototype-page-harnesses-accounts";
import { accountEnabledKey } from "./settings-prototype-page-harnesses-data";
import { resolveSetting } from "./settings-prototype-resolve";

export interface AccountConfirmation {
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly run: () => void;
}

interface HarnessAccountsContextValue {
  readonly state: {
    readonly accounts: ReadonlyArray<HarnessAccount>;
    readonly selectedId: string | null;
    readonly isAddDialogOpen: boolean;
    readonly lastChecked: string;
    readonly confirmation: AccountConfirmation | null;
  };
  readonly actions: {
    readonly select: (accountId: string) => void;
    readonly patch: (accountId: string, change: Partial<HarnessAccount>) => void;
    readonly add: (account: HarnessAccount) => void;
    readonly remove: (accountId: string) => void;
    readonly reset: (accountId: string) => void;
    readonly setAddDialogOpen: (open: boolean) => void;
    readonly refresh: () => void;
    readonly update: (accountId: string) => void;
    readonly updateAll: () => void;
    readonly completeSignIn: (accountId: string) => void;
    readonly confirm: (confirmation: AccountConfirmation | null) => void;
  };
  readonly meta: {
    readonly selected: HarnessAccount | null;
  };
}

const HarnessAccountsContext = createContext<HarnessAccountsContextValue | null>(null);

export function useHarnessAccounts() {
  const value = use(HarnessAccountsContext);
  if (!value) throw new Error("useHarnessAccounts needs a HarnessAccountsProvider");
  return value;
}

export function useAccountEnabled(account: HarnessAccount) {
  const { meta, state } = useSettingsPrototype();
  const key = accountEnabledKey(account.id);
  if (!findDefinition(key)) return account.enabledWithoutSetting;
  return resolveSetting(meta.files, key, state.levelProjectId).value === true;
}

const updated = (account: HarnessAccount): HarnessAccount =>
  account.updateVersion === null
    ? account
    : { ...account, version: account.updateVersion, updateVersion: null };

const signInExpiryAfterSignIn: Readonly<Record<HarnessAccount["harness"], string | null>> = {
  codex: null,
  claude: null,
  cursor: "2027-03-17",
};

const signedIn = (account: HarnessAccount): HarnessAccount => ({
  ...account,
  signedIn: true,
  signInPhase: "idle",
  email: account.email ?? "taylor@example.com",
  signInExpiresOn: signInExpiryAfterSignIn[account.harness],
});

export function HarnessAccountsProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState(() => sortedAccounts(fixtureAccounts));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isAddDialogOpen, setAddDialogOpen] = useState(false);
  const [lastChecked, setLastChecked] = useState("2m ago");
  const [confirmation, setConfirmation] = useState<AccountConfirmation | null>(null);

  const change = (accountId: string, next: (account: HarnessAccount) => HarnessAccount) =>
    setAccounts((current) => current.map((account) => (account.id === accountId ? next(account) : account)));

  const selected = accounts.find((account) => account.id === selectedId) ?? accounts[0] ?? null;

  const value: HarnessAccountsContextValue = {
    state: { accounts, selectedId: selected?.id ?? null, isAddDialogOpen, lastChecked, confirmation },
    actions: {
      select: setSelectedId,
      patch: (accountId, patch) => change(accountId, (account) => ({ ...account, ...patch })),
      add: (account) => {
        setAccounts((current) => sortedAccounts([...current, account]));
        setSelectedId(account.id);
      },
      remove: (accountId) => setAccounts((current) => current.filter((account) => account.id !== accountId)),
      reset: (accountId) => change(accountId, resetAccount),
      setAddDialogOpen,
      refresh: () => setLastChecked("just now"),
      update: (accountId) => change(accountId, updated),
      updateAll: () => setAccounts((current) => current.map(updated)),
      completeSignIn: (accountId) => change(accountId, signedIn),
      confirm: setConfirmation,
    },
    meta: { selected },
  };

  return <HarnessAccountsContext value={value}>{children}</HarnessAccountsContext>;
}
