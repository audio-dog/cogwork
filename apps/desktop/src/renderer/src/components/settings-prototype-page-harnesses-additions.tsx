// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { cn } from "@cogwork/ui/lib/utils";

import { SettingsRow } from "./settings-prototype-layout";
import {
  type AccountUsage,
  accountUsage,
  type HarnessAccount,
  signInExpiry,
  usageStateWords,
} from "./settings-prototype-page-harnesses-accounts";
import { useHarnessAccounts } from "./settings-prototype-page-harnesses-state";

const expiryWords = (dateLabel: string) => `Sign-in expires on ${dateLabel}`;

export function SignInExpiryListLine({ account }: { account: HarnessAccount }) {
  const expiry = signInExpiry(account);
  if (!expiry) return null;
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-xs leading-normal text-warning">
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-warning" />
      {expiryWords(expiry.dateLabel)}
    </span>
  );
}

export function SignInExpiryNotice({ account, disabled }: { account: HarnessAccount; disabled: boolean }) {
  const { actions } = useHarnessAccounts();
  const expiry = signInExpiry(account);
  if (!expiry) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      <span className="flex items-center gap-1.5 text-warning">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-warning" />
        {expiryWords(expiry.dateLabel)}
      </span>
      <Button
        size="xs"
        variant="outline"
        disabled={disabled || account.signInPhase === "waiting"}
        onClick={() => actions.patch(account.id, { signInPhase: "waiting" })}
      >
        Sign in again
      </Button>
    </div>
  );
}

const noUsageLeft = (usage: AccountUsage) => usage.state === "noUsageLeft";

const usageLine = (usage: AccountUsage, usages: ReadonlyArray<AccountUsage>) =>
  usages.length === 1 ? usageStateWords(usage) : `${usage.models}: ${usageStateWords(usage)}`;

export function AccountUsageListLine({ account }: { account: HarnessAccount }) {
  const usages = accountUsage(account);
  const limited = usages.filter(noUsageLeft);
  if (limited.length === 0) return null;
  return (
    <span className="mt-0.5 block text-xs leading-normal text-muted-foreground/80">
      {limited.map((usage) => (
        <span key={usage.models} className="block [overflow-wrap:anywhere]">
          {usageLine(usage, usages)}
        </span>
      ))}
    </span>
  );
}

export function AccountUsageRow({ account }: { account: HarnessAccount }) {
  const usages = accountUsage(account);
  return (
    <SettingsRow
      title="Usage"
      status={
        <ul className="space-y-0.5">
          {usages.map((usage) => (
            <li key={usage.models} className={cn(noUsageLeft(usage) && "text-foreground")}>
              {usageLine(usage, usages)}
            </li>
          ))}
        </ul>
      }
    />
  );
}
