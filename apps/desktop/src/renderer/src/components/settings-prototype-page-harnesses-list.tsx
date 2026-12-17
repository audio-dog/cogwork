// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { Switch } from "@cogwork/ui/components/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowUpCircleLine, RiDownloadLine, RiFileCopyLine } from "@remixicon/react";

import { ProviderGlyphIcon } from "./provider-glyph";
import { useSetting, useSettingsPrototype } from "./settings-prototype-context";
import { findDefinition, settingRowId } from "./settings-prototype-definitions";
import {
  SettingResetButton,
  SettingsInertControl,
  useSettingsSearchTarget,
} from "./settings-prototype-layout";
import {
  accountDisplayName,
  accountStatus,
  type HarnessAccount,
  type StatusTone,
  versionLabel,
} from "./settings-prototype-page-harnesses-accounts";
import { AccountUsageListLine, SignInExpiryListLine } from "./settings-prototype-page-harnesses-additions";
import { accountEnabledKey, harnessOf } from "./settings-prototype-page-harnesses-data";
import { useAccountEnabled, useHarnessAccounts } from "./settings-prototype-page-harnesses-state";
import { isSetInWritableFile } from "./settings-prototype-resolve";
import { useSettingReadOnlyReason } from "./settings-prototype-row";
import { SettingSourceMark } from "./settings-prototype-source";

export function AccountIcon({ account }: { account: Pick<HarnessAccount, "harness" | "accentColor"> }) {
  return (
    <span className="relative inline-flex size-5 shrink-0 items-center justify-center">
      <ProviderGlyphIcon glyph={harnessOf(account.harness).glyph} className="size-4 text-foreground/80" />
      {account.accentColor ? (
        <span
          aria-hidden
          className="absolute right-[-0.125rem] bottom-[-0.125rem] size-2 rounded-full ring-1 ring-background"
          style={{ backgroundColor: account.accentColor }}
        />
      ) : null}
    </span>
  );
}

const statusDotTones: Readonly<Record<StatusTone, string | null>> = {
  none: null,
  warning: "bg-warning",
  error: "bg-destructive",
};

export function StatusDot({ tone }: { tone: StatusTone }) {
  const className = statusDotTones[tone];
  if (!className) return null;
  return <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", className)} />;
}

export function UpdateNowButton({ account, className }: { account: HarnessAccount; className: string }) {
  const { actions } = useHarnessAccounts();
  return (
    <Button size="xs" variant="outline" className={className} onClick={() => actions.update(account.id)}>
      <RiDownloadLine />
      Install {versionLabel(account.updateVersion)}
    </Button>
  );
}

export function VersionAdvisory({
  account,
  triggerClassName,
}: {
  account: HarnessAccount;
  triggerClassName: string;
}) {
  if (account.updateVersion === null) return null;
  const updateCommand = harnessOf(account.harness).updateCommand;
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  size="icon-xs"
                  variant="ghost"
                  className={cn("text-muted-foreground", triggerClassName)}
                  aria-label="Update available, view details"
                />
              }
            />
          }
        >
          <RiArrowUpCircleLine className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent side="top">Update available</TooltipContent>
      </Tooltip>
      <PopoverContent side="bottom" align="end" className="w-80" aria-label="Update available">
        <div className="grid min-w-0 gap-3">
          <div className="grid gap-0.5">
            <p className="text-sm leading-tight font-semibold text-foreground">Update available</p>
            <p className="text-xs leading-snug [overflow-wrap:anywhere] text-muted-foreground">
              Update available: install {versionLabel(account.updateVersion)}.
            </p>
          </div>
          <UpdateNowButton account={account} className="w-full" />
          <div className="flex items-center gap-2 text-[0.625rem] font-medium tracking-wider text-muted-foreground uppercase">
            <span aria-hidden className="h-px flex-1 bg-border" />
            or, update manually using
            <span aria-hidden className="h-px flex-1 bg-border" />
          </div>
          <div className="flex min-w-0 items-center gap-1 rounded-md border border-border/70 bg-muted/40 py-0.5 pr-0.5 pl-2">
            <code className="min-w-0 flex-1 truncate font-mono text-[0.6875rem] text-foreground">
              {updateCommand}
            </code>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    className="shrink-0 text-muted-foreground"
                    aria-label="Copy update command"
                    onClick={() => navigator.clipboard.writeText(updateCommand)}
                  />
                }
              >
                <RiFileCopyLine className="size-3" />
              </TooltipTrigger>
              <TooltipContent side="top">Copy command</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SettingAccountSwitch({ account }: { account: HarnessAccount }) {
  const { meta, state } = useSettingsPrototype();
  const key = accountEnabledKey(account.id);
  const setting = useSetting(key);
  const readOnlyReason = useSettingReadOnlyReason(key);
  const canReset = readOnlyReason === null && isSetInWritableFile(meta.files, state.levelProjectId, key);
  const control = (
    <Switch
      checked={setting.value === true}
      onCheckedChange={setting.set}
      aria-label={`Enable ${accountDisplayName(account)}`}
    />
  );
  return (
    <>
      {canReset ? (
        <SettingResetButton
          ariaLabel={`Reset ${accountDisplayName(account)} enablement to default`}
          tooltip={state.levelProjectId === null ? meta.words.reset.machine : meta.words.reset.project}
          onClick={setting.reset}
        />
      ) : null}
      <SettingSourceMark settingKey={key} />
      {readOnlyReason === null ? (
        control
      ) : (
        <SettingsInertControl message={readOnlyReason}>{control}</SettingsInertControl>
      )}
    </>
  );
}

function LocalAccountSwitch({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  return (
    <Switch
      checked={account.enabledWithoutSetting}
      onCheckedChange={(checked) => actions.patch(account.id, { enabledWithoutSetting: checked })}
      aria-label={`Enable ${accountDisplayName(account)}`}
    />
  );
}

function AccountEnabledControl({ account }: { account: HarnessAccount }) {
  const AccountSwitch = findDefinition(accountEnabledKey(account.id))
    ? SettingAccountSwitch
    : LocalAccountSwitch;
  return <AccountSwitch account={account} />;
}

export function AccountListRow({ account }: { account: HarnessAccount }) {
  const { state, actions } = useHarnessAccounts();
  const enabled = useAccountEnabled(account);
  const rowId = settingRowId(accountEnabledKey(account.id));
  const targetRef = useSettingsSearchTarget<HTMLDivElement>(rowId);
  const selected = state.selectedId === account.id;
  const status = accountStatus(account, enabled);
  const displayName = accountDisplayName(account);
  const version = versionLabel(account.version);
  return (
    <div
      id={rowId}
      ref={targetRef}
      tabIndex={-1}
      data-slot="settings-row"
      className={cn(
        "group group/settings-row relative flex min-h-18 items-center gap-3 px-3 py-3 transition-colors sm:px-4",
        selected ? "bg-foreground/[0.06]" : "hover:bg-muted/25",
      )}
    >
      <div
        className={cn(
          "pointer-events-none flex min-w-0 flex-1 items-start gap-3 rounded-md text-left transition-opacity",
          !enabled && !selected && "opacity-60 group-hover:opacity-100",
        )}
      >
        <button
          type="button"
          className="pointer-events-auto absolute inset-0 cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          onClick={() => actions.select(account.id)}
          aria-label={`Select ${displayName}`}
          aria-pressed={selected}
        />
        <AccountIcon account={account} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-medium text-foreground">{displayName}</span>
            {version ? (
              <code className="max-w-24 shrink-0 truncate text-xs text-muted-foreground">{version}</code>
            ) : null}
            <VersionAdvisory
              account={account}
              triggerClassName="pointer-events-auto relative size-5 shrink-0"
            />
          </span>
          <span className="mt-0.5 flex items-start gap-1.5 text-xs leading-normal text-muted-foreground/80">
            {status.tone === "none" ? null : (
              <span className="flex h-[1.45em] shrink-0 items-center">
                <StatusDot tone={status.tone} />
              </span>
            )}
            <span aria-live="polite" className="pointer-events-auto line-clamp-2 [overflow-wrap:anywhere]">
              {status.headline}
              {status.tone !== "none" && status.detail ? ` · ${status.detail}` : null}
            </span>
          </span>
          {enabled ? <SignInExpiryListLine account={account} /> : null}
          {enabled ? <AccountUsageListLine account={account} /> : null}
        </span>
      </div>
      <span className="pointer-events-none relative flex h-5 shrink-0 items-center gap-1 *:pointer-events-auto">
        <AccountEnabledControl account={account} />
      </span>
    </div>
  );
}
