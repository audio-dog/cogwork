// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiCloseLine, RiFileCopyLine } from "@remixicon/react";
import { type ReactNode, useState } from "react";

import { SettingsRow } from "./settings-prototype-layout";
import { accountDisplayName, type HarnessAccount } from "./settings-prototype-page-harnesses-accounts";
import { harnessOf } from "./settings-prototype-page-harnesses-data";
import { useAccountEnabled, useHarnessAccounts } from "./settings-prototype-page-harnesses-state";

export function RedactedEmail({ email }: { email: string }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            className="max-w-full cursor-pointer truncate rounded-sm align-bottom outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Toggle account email visibility"
            aria-pressed={revealed}
            onClick={() => setRevealed(!revealed)}
          />
        }
      >
        {revealed ? email : <span className="blur-xs select-none">{email}</span>}
      </TooltipTrigger>
      <TooltipContent side="top">{revealed ? "Click to hide email" : "Click to reveal email"}</TooltipContent>
    </Tooltip>
  );
}

const defaultMethod = "Harness default";

function SignInMethodSelect({ account }: { account: HarnessAccount }) {
  const [method, setMethod] = useState(defaultMethod);
  const methods = harnessOf(account.harness).signInMethods;
  if (methods.length < 2) return null;
  return (
    <Select
      value={method}
      onValueChange={(next) => {
        if (typeof next === "string") setMethod(next);
      }}
    >
      <SelectTrigger size="sm" aria-label="Sign-in method" className="w-44">
        <SelectValue>{method}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false} className="w-auto min-w-(--anchor-width)">
        <SelectGroup>
          {[defaultMethod, ...methods].map((name) => (
            <SelectItem key={name} value={name}>
              {name}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function WaitingControls({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  const link = harnessOf(account.harness).signInLink;
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => actions.completeSignIn(account.id)}>
        Open browser
      </Button>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              aria-label="Copy sign-in link"
              size="icon-sm"
              variant="ghost"
              className="text-muted-foreground"
              onClick={() => navigator.clipboard.writeText(link)}
            />
          }
        >
          <RiFileCopyLine />
        </TooltipTrigger>
        <TooltipContent side="top">Copy sign-in link</TooltipContent>
      </Tooltip>
      <Button
        size="sm"
        variant="ghost"
        className="text-muted-foreground"
        aria-label="Cancel sign-in"
        onClick={() => actions.patch(account.id, { signInPhase: "cancelled" })}
      >
        Cancel
      </Button>
    </>
  );
}

const startLabels: ReadonlyArray<{
  readonly applies: (account: HarnessAccount) => boolean;
  readonly label: string;
}> = [
  { applies: (account) => account.signedIn, label: "Change account" },
  { applies: (account) => account.signInPhase === "cancelled", label: "Retry sign-in" },
  { applies: () => true, label: "Sign in" },
];

function IdleControls({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  const enabled = useAccountEnabled(account);
  const displayName = accountDisplayName(account);
  return (
    <>
      <SignInMethodSelect account={account} />
      <Button
        size="sm"
        variant="outline"
        disabled={!enabled || !account.installed}
        onClick={() => actions.patch(account.id, { signInPhase: "waiting" })}
      >
        {startLabels.find((candidate) => candidate.applies(account))?.label}
      </Button>
      {account.signedIn ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            actions.confirm({
              title: `Sign out of ${displayName}?`,
              description: "This stops running threads that share this sign-in. Thread history is kept.",
              confirmLabel: "Sign out",
              run: () => actions.patch(account.id, { signedIn: false, signInExpiresOn: null }),
            })
          }
        >
          Sign out
        </Button>
      ) : null}
    </>
  );
}

function PasteForm({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  const [callback, setCallback] = useState("");
  const harness = harnessOf(account.harness);
  if (harness.pasteLabel === null) return null;
  return (
    <form
      className="grid gap-2 py-2 text-sm leading-normal"
      onSubmit={(event) => {
        event.preventDefault();
        if (callback.trim()) actions.completeSignIn(account.id);
      }}
    >
      <label className="grid gap-1">
        {harness.pasteLabel}
        <Input
          type={harness.pasteInputType}
          autoComplete="off"
          className="h-7"
          value={callback}
          maxLength={16_384}
          onChange={(event) => setCallback(event.target.value)}
        />
      </label>
      <Button type="submit" size="sm" variant="outline" className="w-fit" disabled={!callback.trim()}>
        Continue
      </Button>
    </form>
  );
}

const descriptions: ReadonlyArray<{
  readonly applies: (account: HarnessAccount) => boolean;
  readonly content: (account: HarnessAccount) => ReactNode;
}> = [
  {
    applies: (account) => account.signInPhase === "waiting",
    content: () => <span role="status">Finish signing in in your browser.</span>,
  },
  {
    applies: (account) => account.signedIn && Boolean(account.email),
    content: (account) => (
      <span>
        Signed in as <RedactedEmail key={account.email} email={account.email ?? ""} />
      </span>
    ),
  },
  { applies: (account) => account.signedIn, content: () => <span role="status">Signed in.</span> },
  { applies: () => true, content: () => <span role="status">Sign in.</span> },
];

export function AccountSignInRow({ account }: { account: HarnessAccount }) {
  const isWaiting = account.signInPhase === "waiting";
  return (
    <SettingsRow
      title="Account"
      description={descriptions.find((candidate) => candidate.applies(account))?.content(account)}
      control={
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {isWaiting ? <WaitingControls account={account} /> : <IdleControls account={account} />}
        </div>
      }
    >
      {isWaiting ? <PasteForm key={account.id} account={account} /> : null}
    </SettingsRow>
  );
}

function ApiKeyRow({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  const inputId = `harness-account-${account.id}-api-key`;
  return (
    <SettingsRow
      title={<label htmlFor={inputId}>Cursor API key</label>}
      description="Optional. Overrides browser sign-in for this account."
      control={
        <div className="flex w-full min-w-0 items-center gap-2 @min-[32rem]/settings-row:w-56">
          <Input
            key={String(account.apiKeySaved)}
            id={inputId}
            type="password"
            autoComplete="off"
            spellCheck={false}
            className="h-7 min-w-0 flex-1"
            placeholder={account.apiKeySaved ? "Saved" : "Paste API key"}
            onBlur={(event) => {
              if (event.target.value.trim()) actions.patch(account.id, { apiKeySaved: true });
            }}
          />
          {account.apiKeySaved ? (
            <Button
              size="icon-sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              aria-label="Clear Cursor API key"
              onClick={() => actions.patch(account.id, { apiKeySaved: false })}
            >
              <RiCloseLine className="size-3.5" />
            </Button>
          ) : null}
        </div>
      }
    />
  );
}

function ApiKeyAccountRow() {
  return (
    <SettingsRow
      title="Cursor account"
      description="Using the Cursor API key. Remove it from this account to use browser sign-in."
    />
  );
}

export function CursorSignInRows({ account }: { account: HarnessAccount }) {
  return (
    <>
      {account.apiKeySaved ? <ApiKeyAccountRow /> : <AccountSignInRow account={account} />}
      <ApiKeyRow account={account} />
    </>
  );
}
