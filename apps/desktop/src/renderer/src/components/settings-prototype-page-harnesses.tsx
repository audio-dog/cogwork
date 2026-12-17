// PROTOTYPE — throwaway (#1739).
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@cogwork/ui/components/alert-dialog";
import { Button } from "@cogwork/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiAddLine, RiRefreshLine } from "@remixicon/react";

import { SettingsPageContainer, SettingsSection } from "./settings-prototype-layout";
import { AddAccountDialog } from "./settings-prototype-page-harnesses-add-dialog";
import { accountsSectionId, harnessOf } from "./settings-prototype-page-harnesses-data";
import { AccountEditor } from "./settings-prototype-page-harnesses-editor";
import { AccountListRow } from "./settings-prototype-page-harnesses-list";
import { HarnessAccountsProvider, useHarnessAccounts } from "./settings-prototype-page-harnesses-state";
import { SettingsLayoutSection } from "./settings-prototype-row";

function AddAccountTitleAction() {
  const { actions } = useHarnessAccounts();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-xs"
            variant="ghost"
            className="text-muted-foreground"
            aria-label="Add account"
            onClick={() => actions.setAddDialogOpen(true)}
          />
        }
      >
        <RiAddLine />
      </TooltipTrigger>
      <TooltipContent side="top">Add account</TooltipContent>
    </Tooltip>
  );
}

function UpdateAllAction() {
  const { state, actions } = useHarnessAccounts();
  const harnessLabels = [
    ...new Set(
      state.accounts
        .filter((account) => account.updateVersion !== null)
        .map((account) => harnessOf(account.harness).label),
    ),
  ];
  if (harnessLabels.length === 0) return null;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={actions.updateAll} />
        }
      >
        Update all
      </TooltipTrigger>
      <TooltipContent side="top">{harnessLabels.join(", ")}</TooltipContent>
    </Tooltip>
  );
}

function RefreshAction() {
  const { state, actions } = useHarnessAccounts();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={actions.refresh} />
        }
      >
        <RiRefreshLine />
        <span className="sr-only">Refresh account status</span>
        <span className="hidden min-w-0 truncate sm:inline">
          Checked <span className="font-mono tabular-nums">{state.lastChecked}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">Refresh account status</TooltipContent>
    </Tooltip>
  );
}

function AccountList() {
  const { state, actions } = useHarnessAccounts();
  return (
    <div className="border-b border-border/60 bg-muted/10 @min-[48rem]/harness-accounts:flex @min-[48rem]/harness-accounts:min-h-0 @min-[48rem]/harness-accounts:flex-col @min-[48rem]/harness-accounts:border-r @min-[48rem]/harness-accounts:border-b-0">
      <div className="divide-y divide-border/50 overflow-y-auto @min-[48rem]/harness-accounts:min-h-0 @min-[48rem]/harness-accounts:flex-1">
        {state.accounts.map((account) => (
          <AccountListRow key={account.id} account={account} />
        ))}
        <button
          type="button"
          className="flex w-full cursor-pointer items-center gap-3 px-3 py-3 text-left text-sm text-muted-foreground transition-colors outline-none hover:bg-muted/25 hover:text-foreground focus-visible:bg-muted/25 focus-visible:text-foreground sm:px-4"
          onClick={() => actions.setAddDialogOpen(true)}
        >
          <RiAddLine className="size-4 shrink-0" />
          Add account
        </button>
      </div>
    </div>
  );
}

function AccountDetail() {
  const { meta } = useHarnessAccounts();
  if (!meta.selected) return <div className="p-6 text-sm text-muted-foreground">No accounts configured.</div>;
  return (
    <div className="overflow-y-auto @min-[48rem]/harness-accounts:h-full">
      <div className="space-y-6 py-4">
        <AccountEditor key={meta.selected.id} account={meta.selected} />
      </div>
    </div>
  );
}

function AccountConfirmDialog() {
  const { state, actions } = useHarnessAccounts();
  const confirmation = state.confirmation;
  return (
    <AlertDialog
      open={confirmation !== null}
      onOpenChange={(open) => {
        if (!open) actions.confirm(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
          <AlertDialogDescription>{confirmation?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              confirmation?.run();
              actions.confirm(null);
            }}
          >
            {confirmation?.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function HarnessesSettingsPage() {
  return (
    <HarnessAccountsProvider>
      <SettingsPageContainer className="@container/harness-accounts">
        <SettingsSection
          id={accountsSectionId}
          title="Accounts"
          titleAction={<AddAccountTitleAction />}
          headerAction={
            <div className="-me-2 flex min-w-0 items-center gap-2">
              <UpdateAllAction />
              <RefreshAction />
            </div>
          }
        >
          <div className="overflow-hidden rounded-xl @min-[48rem]/harness-accounts:grid @min-[48rem]/harness-accounts:h-[min(44rem,calc(100dvh-11rem))] @min-[48rem]/harness-accounts:min-h-[32rem] @min-[48rem]/harness-accounts:grid-cols-[17rem_minmax(0,1fr)]">
            <AccountList />
            <div className="min-w-0 @min-[48rem]/harness-accounts:min-h-0">
              <AccountDetail />
            </div>
          </div>
        </SettingsSection>
        <SettingsLayoutSection id="harness-advanced" />
        <AddAccountDialog />
        <AccountConfirmDialog />
      </SettingsPageContainer>
    </HarnessAccountsProvider>
  );
}
