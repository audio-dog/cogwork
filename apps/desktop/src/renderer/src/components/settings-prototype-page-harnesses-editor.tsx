// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import { Switch } from "@cogwork/ui/components/switch";
import { RiDeleteBinLine } from "@remixicon/react";
import type { ComponentType, ReactNode } from "react";

import { SettingResetButton, SettingsRow } from "./settings-prototype-layout";
import {
  accountDisplayName,
  accountStatus,
  hasAccountSettings,
  type HarnessAccount,
  versionLabel,
} from "./settings-prototype-page-harnesses-accounts";
import { AccountUsageRow, SignInExpiryNotice } from "./settings-prototype-page-harnesses-additions";
import { AccentColorPicker } from "./settings-prototype-page-harnesses-color";
import { type HarnessId, harnessOf } from "./settings-prototype-page-harnesses-data";
import {
  AccountIcon,
  StatusDot,
  UpdateNowButton,
  VersionAdvisory,
} from "./settings-prototype-page-harnesses-list";
import { AccountModels } from "./settings-prototype-page-harnesses-models";
import {
  AccountRuntimeRows,
  EnvironmentVariablesRow,
  InstallRow,
} from "./settings-prototype-page-harnesses-runtime";
import {
  AccountSignInRow,
  CursorSignInRows,
  RedactedEmail,
} from "./settings-prototype-page-harnesses-sign-in";
import { useAccountEnabled, useHarnessAccounts } from "./settings-prototype-page-harnesses-state";

function EditorSection({
  title,
  headerAction,
  children,
}: {
  title: ReactNode;
  headerAction?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex min-h-7 flex-wrap items-start justify-between gap-x-4 gap-y-1 px-3 sm:px-4">
        <h2 className="flex min-h-7 min-w-0 items-center gap-2 text-base font-semibold text-foreground">
          {title}
        </h2>
        {headerAction ? (
          <div className="flex min-h-7 min-w-7 items-center justify-end">{headerAction}</div>
        ) : null}
      </div>
      <div className="border-y border-border/50 *:not-first:border-t *:not-first:border-border/50 [&_[data-slot=settings-row]]:rounded-none">
        {children}
      </div>
    </section>
  );
}

const settingsRemovedLine = "Its saved settings, including any custom binary path, will be removed.";

function EditorHeaderActions({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  const displayName = accountDisplayName(account);
  const version = versionLabel(account.version);
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {version ? <code className="text-xs text-muted-foreground">{version}</code> : null}
      <VersionAdvisory account={account} triggerClassName="" />
      {account.isFirst && hasAccountSettings(account) ? (
        <SettingResetButton
          ariaLabel={`Reset ${displayName} account settings to default`}
          tooltip="Reset to default"
          onClick={() =>
            actions.confirm({
              title: `Reset the ${displayName} account to its defaults?`,
              description: settingsRemovedLine,
              confirmLabel: "Reset",
              run: () => actions.reset(account.id),
            })
          }
        />
      ) : null}
      {account.isFirst ? null : (
        <Button
          size="icon-xs"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          aria-label={`Delete account ${account.id}`}
          onClick={() =>
            actions.confirm({
              title: `Remove the ${displayName} account?`,
              description: settingsRemovedLine,
              confirmLabel: "Remove",
              run: () => actions.remove(account.id),
            })
          }
        >
          <RiDeleteBinLine />
        </Button>
      )}
    </div>
  );
}

function AuthenticatedAs({ account }: { account: HarnessAccount }) {
  return (
    <>
      <span className="max-w-full min-w-0">
        Authenticated as <RedactedEmail key={account.email} email={account.email ?? ""} />
      </span>
      <span>· {harnessOf(account.harness).signedInMethod}</span>
    </>
  );
}

function StatusContent({ account }: { account: HarnessAccount }) {
  const enabled = useAccountEnabled(account);
  const status = accountStatus(account, enabled);
  const showsEmail = enabled && account.installed && account.signedIn && Boolean(account.email);
  return (
    <>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
        {showsEmail ? (
          <AuthenticatedAs account={account} />
        ) : (
          <>
            <StatusDot tone={status.tone} />
            <span>{status.headline}</span>
          </>
        )}
        {status.detail ? <span className="min-w-0 [overflow-wrap:anywhere]">· {status.detail}</span> : null}
      </div>
      {account.updateVersion ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <UpdateNowButton account={account} className="w-fit" />
        </div>
      ) : null}
      <SignInExpiryNotice account={account} disabled={!enabled} />
    </>
  );
}

function IdentityRows({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  const harness = harnessOf(account.harness);
  const displayName = accountDisplayName(account);
  return (
    <>
      <SettingsRow
        title="Display name"
        control={
          <div className="flex w-full min-w-0 items-center justify-end gap-2 @min-[32rem]/settings-row:w-auto">
            <AccentColorPicker
              key={account.id}
              displayName={displayName}
              value={account.accentColor}
              onCommit={(accentColor) => actions.patch(account.id, { accentColor })}
            />
            <Input
              key={account.label}
              id={`harness-account-${account.id}-display-name`}
              aria-label="Display name"
              className="h-7 min-w-0 flex-1 @min-[32rem]/settings-row:w-56"
              defaultValue={account.label}
              placeholder={harness.label}
              spellCheck={false}
              onBlur={(event) => {
                const label = event.target.value.trim();
                if (label !== account.label) actions.patch(account.id, { label });
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
            />
          </div>
        }
      />
      <SettingsRow
        title="Usage access"
        description={harness.usageAccessReads}
        control={
          <Switch
            checked={account.usageAccess}
            onCheckedChange={(usageAccess) => actions.patch(account.id, { usageAccess })}
            aria-label={`Usage access for ${displayName}`}
          />
        }
      />
    </>
  );
}

function CliSetupRows({ account }: { account: HarnessAccount }) {
  return (
    <>
      <InstallRow account={account} />
      <AccountSignInRow account={account} />
    </>
  );
}

const setupRows: Readonly<Record<HarnessId, ComponentType<{ account: HarnessAccount }>>> = {
  codex: CliSetupRows,
  claude: CliSetupRows,
  cursor: CursorSignInRows,
};

export function AccountEditor({ account }: { account: HarnessAccount }) {
  const SetupRows = setupRows[account.harness];
  return (
    <>
      <EditorSection
        title={
          <>
            <AccountIcon account={account} />
            <span className="truncate">{accountDisplayName(account)}</span>
          </>
        }
        headerAction={<EditorHeaderActions account={account} />}
      >
        <SettingsRow title="Status" status={<StatusContent account={account} />} />
        <AccountUsageRow account={account} />
        <IdentityRows account={account} />
      </EditorSection>
      <EditorSection title="Setup">
        <SetupRows account={account} />
      </EditorSection>
      {harnessOf(account.harness).configFields.length > 0 ? (
        <EditorSection title="Runtime">
          <AccountRuntimeRows account={account} />
        </EditorSection>
      ) : null}
      <EditorSection title="Environment">
        <EnvironmentVariablesRow account={account} />
      </EditorSection>
      <EditorSection title="Models">
        <AccountModels key={account.id} account={account} />
      </EditorSection>
    </>
  );
}
