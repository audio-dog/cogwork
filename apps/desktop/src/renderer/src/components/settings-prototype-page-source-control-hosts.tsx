// PROTOTYPE — throwaway (#1739).
import { Badge } from "@cogwork/ui/components/badge";
import { GithubIcon } from "@cogwork/ui/components/brand-icons";
import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import { Label } from "@cogwork/ui/components/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import { Switch } from "@cogwork/ui/components/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiEyeLine, RiEyeOffLine, RiGitBranchLine, RiRefreshLine } from "@remixicon/react";
import { useState } from "react";

import { githubHostTargetId } from "./settings-prototype-page-source-control-data";
import {
  DiscoveryRow,
  ExternalInlineLink,
  InlineCode,
  RedactedAccount,
} from "./settings-prototype-page-source-control-row";

interface GithubHostLogins {
  readonly host: string;
  readonly activeAccount: string;
  readonly accounts: ReadonlyArray<string>;
}

interface HostChoice {
  readonly enabled: boolean;
  readonly account: string | null;
}

const githubHosts: ReadonlyArray<GithubHostLogins> = [
  { host: "github.com", activeAccount: "octocat", accounts: ["octocat", "octo-work"] },
  { host: "github.acme.dev", activeAccount: "sam-rivera", accounts: ["sam-rivera"] },
];

const publicHost = "github.com";
const activeAccountValue = "__active__";
const defaultChoice: HostChoice = { enabled: true, account: null };

export function RescanButton() {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-xs"
            variant="ghost"
            className="text-muted-foreground"
            aria-label="Rescan Git and hosting integrations"
          />
        }
      >
        <RiRefreshLine className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent side="top">Rescan Git and hosting integrations</TooltipContent>
    </Tooltip>
  );
}

export function GitRow() {
  return (
    <DiscoveryRow
      icon={RiGitBranchLine}
      dotClassName="bg-success"
      label="Git"
      note={<code className="text-xs text-muted-foreground">2.47.1</code>}
      summary={<span>Available</span>}
      control={<Switch checked disabled aria-label="Git availability" />}
    />
  );
}

function TokenSettings({
  savedHosts,
  onChange,
}: {
  savedHosts: ReadonlyArray<string>;
  onChange: (savedHosts: ReadonlyArray<string>) => void;
}) {
  const [host, setHost] = useState(publicHost);
  const [draft, setDraft] = useState("");
  const normalizedHost = host.trim().toLowerCase();
  const isSaved = savedHosts.includes(normalizedHost);
  const withoutHost = savedHosts.filter((saved) => saved !== normalizedHost);
  const canSave = normalizedHost !== "" && draft.trim() !== "";
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSave) return;
        onChange([...withoutHost, normalizedHost]);
        setDraft("");
      }}
    >
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
        A token saved here is used before <InlineCode>GH_TOKEN</InlineCode> and the <InlineCode>gh</InlineCode>{" "}
        login, so GitHub works without the GitHub CLI. Give it read and write access to pull requests and
        contents.{" "}
        <ExternalInlineLink
          href={`https://${normalizedHost || publicHost}/settings/personal-access-tokens/new`}
        >
          Create a token
        </ExternalInlineLink>
      </p>
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <div className="grid gap-1.5">
          <Label htmlFor="github-token-host">Host</Label>
          <Input
            id="github-token-host"
            autoComplete="off"
            className="h-7"
            placeholder={publicHost}
            value={host}
            onChange={(event) => setHost(event.target.value)}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="github-token">Token</Label>
          <Input
            id="github-token"
            type="password"
            autoComplete="off"
            className="h-7"
            aria-label="GitHub token"
            placeholder={isSaved ? "Stored secret, enter a new value to replace" : "Not set"}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {savedHosts.length === 0
            ? "No token saved; Cogwork uses GH_TOKEN or the gh login."
            : `Saved for ${savedHosts.join(", ")}.`}
        </p>
        <div className="flex shrink-0 gap-2">
          {isSaved ? (
            <Button type="button" size="xs" variant="outline" onClick={() => onChange(withoutHost)}>
              Remove
            </Button>
          ) : null}
          <Button type="submit" size="xs" disabled={!canSave}>
            Save
          </Button>
        </div>
      </div>
    </form>
  );
}

function ActiveAccountLabel({ account, revealed }: { account: string; revealed: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      Active gh account (<RedactedAccount account={account} revealed={revealed} />)
    </span>
  );
}

function HostAccounts({
  group,
  choice,
  revealed,
  onToggleRevealed,
  onChange,
}: {
  group: GithubHostLogins;
  choice: HostChoice;
  revealed: boolean;
  onToggleRevealed: () => void;
  onChange: (choice: HostChoice) => void;
}) {
  const pinned = choice.account ?? activeAccountValue;
  const onlyAccount = group.accounts.length === 1 ? group.accounts[0] : undefined;
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <span className="text-xs font-medium text-foreground">{group.host}</span>
          {onlyAccount ? (
            <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              <span>Signed in as</span>
              <RedactedAccount account={onlyAccount} revealed={revealed} onToggle={onToggleRevealed} />
            </p>
          ) : null}
        </div>
        <Switch
          checked={choice.enabled}
          aria-label={`Use GitHub on ${group.host}`}
          onCheckedChange={(enabled) => onChange({ ...choice, enabled })}
        />
      </div>
      {group.accounts.length > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">Account</span>
          <div className="w-64 max-w-full">
            <Select
              value={pinned}
              disabled={!choice.enabled}
              onValueChange={(value) => {
                if (typeof value !== "string") return;
                onChange({ ...choice, account: value === activeAccountValue ? null : value });
              }}
            >
              <SelectTrigger size="sm" className="w-full" aria-label={`GitHub account for ${group.host}`}>
                <SelectValue>
                  {pinned === activeAccountValue ? (
                    <ActiveAccountLabel account={group.activeAccount} revealed={revealed} />
                  ) : (
                    <RedactedAccount account={pinned} revealed={revealed} />
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="end" alignItemWithTrigger={false} className="w-auto min-w-(--anchor-width)">
                <SelectGroup>
                  <SelectItem value={activeAccountValue}>
                    <ActiveAccountLabel account={group.activeAccount} revealed={revealed} />
                  </SelectItem>
                  {group.accounts.map((account, index) => (
                    <SelectItem key={account} value={account}>
                      <RedactedAccount
                        account={account}
                        revealed={revealed}
                        hiddenLabel={`Account ${index + 1}`}
                      />
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AccountSettings({
  choices,
  onChange,
}: {
  choices: Readonly<Record<string, HostChoice>>;
  onChange: (choices: Readonly<Record<string, HostChoice>>) => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const RevealIcon = revealed ? RiEyeOffLine : RiEyeLine;
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
          Choose which <InlineCode>gh</InlineCode> login each GitHub host uses, or turn a host off.
        </p>
        <Button
          size="icon-xs"
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => setRevealed(!revealed)}
          aria-label={revealed ? "Hide GitHub accounts" : "Reveal GitHub accounts"}
          aria-pressed={revealed}
        >
          <RevealIcon />
        </Button>
      </div>
      {githubHosts.map((group) => (
        <HostAccounts
          key={group.host}
          group={group}
          choice={choices[group.host] ?? defaultChoice}
          revealed={revealed}
          onToggleRevealed={() => setRevealed(!revealed)}
          onChange={(choice) => onChange({ ...choices, [group.host]: choice })}
        />
      ))}
    </div>
  );
}

function GithubSummary({
  account,
  authenticated,
}: {
  account: string | null;
  authenticated: boolean;
}) {
  const [revealed, setRevealed] = useState(false);
  if (!authenticated) return <span>Every GitHub host is turned off.</span>;
  if (account === null) return <span>Authenticated</span>;
  return (
    <span className="flex min-w-0 items-center gap-1">
      Authenticated as
      <RedactedAccount account={account} revealed={revealed} onToggle={() => setRevealed(!revealed)} />
    </span>
  );
}

export function GithubRow() {
  const [offered, setOffered] = useState(true);
  const [savedTokenHosts, setSavedTokenHosts] = useState<ReadonlyArray<string>>([]);
  const [choices, setChoices] = useState<Readonly<Record<string, HostChoice>>>({});
  const enabledHost = githubHosts.find((group) => (choices[group.host] ?? defaultChoice).enabled);
  const account = enabledHost ? (choices[enabledHost.host]?.account ?? enabledHost.activeAccount) : null;
  const authenticated = enabledHost !== undefined || savedTokenHosts.length > 0;
  return (
    <DiscoveryRow
      id={githubHostTargetId}
      icon={GithubIcon}
      dotClassName={authenticated ? "bg-success" : "bg-muted-foreground/35"}
      label="GitHub"
      note={<code className="text-xs text-muted-foreground">2.63.2</code>}
      badge={authenticated ? null : <Badge variant="secondary">Not authenticated</Badge>}
      summary={<GithubSummary account={account} authenticated={authenticated} />}
      control={
        <Tooltip>
          <TooltipTrigger
            render={
              <Switch
                checked={offered}
                onCheckedChange={setOffered}
                aria-label="Offer GitHub when adding or publishing a project"
              />
            }
          />
          <TooltipContent side="top">Offer when adding or publishing a project</TooltipContent>
        </Tooltip>
      }
    >
      <div className="grid gap-6">
        <TokenSettings savedHosts={savedTokenHosts} onChange={setSavedTokenHosts} />
        <AccountSettings choices={choices} onChange={setChoices} />
      </div>
    </DiscoveryRow>
  );
}
