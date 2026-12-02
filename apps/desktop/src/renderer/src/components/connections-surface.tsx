import {
  type ConnectionItem,
  ConnectionReadiness,
  type ConnectionSystem,
  type PluginItem,
} from "@cogwork/contracts";
import { Alert, AlertDescription, AlertTitle } from "@cogwork/ui/components/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@cogwork/ui/components/alert-dialog";
import { Badge } from "@cogwork/ui/components/badge";
import { GithubIcon, LinearIcon } from "@cogwork/ui/components/brand-icons";
import { Button } from "@cogwork/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@cogwork/ui/components/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@cogwork/ui/components/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@cogwork/ui/components/empty";
import { Field, FieldDescription, FieldError, FieldLabel } from "@cogwork/ui/components/field";
import { Input } from "@cogwork/ui/components/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@cogwork/ui/components/item";
import { Spinner } from "@cogwork/ui/components/spinner";
import { useAtom, useAtomInitialValues } from "@effect/atom-react";
import {
  RiAlertLine,
  RiCheckLine,
  RiDeleteBinLine,
  RiFileTextLine,
  RiMagicLine,
  RiNotionLine,
  RiPlugLine,
  RiSlackLine,
} from "@remixicon/react";
import { Link, linkOptions } from "@tanstack/react-router";
import * as Effect from "effect/Effect";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentType, type FormEvent, type ReactNode, useId } from "react";

import {
  connectionAction,
  connectionPersonLabel,
  connectionStatus,
  connectionSystemLabel,
  loginPersonOf,
  pluginRequiring,
} from "../features/connections-view";
import { ConnectionEstablishmentDialog } from "./connection-establishment-form";
import { ConnectionsLiveProvider, ConnectionsProvider, useConnections } from "./connections-provider";

function EstablishConnectionDialog({ system }: { readonly system: ConnectionSystem }) {
  const {
    actions: { establish },
  } = useConnections();
  return (
    <ConnectionEstablishmentDialog
      system={system}
      triggerLabel="Connect"
      title={`Connect ${connectionSystemLabel(system)}`}
      description="Choose how Cogwork can authenticate to this system."
      submitLabel="Connect"
      onEstablish={establish}
    />
  );
}

function ReconnectConnectionDialog({ item }: { readonly item: ConnectionItem }) {
  const {
    actions: { reconnect },
  } = useConnections();
  const account = item.connection?.account ?? "";
  return (
    <ConnectionEstablishmentDialog
      system={item.system}
      account={account}
      triggerLabel="Re-connect"
      title={`Re-connect ${connectionSystemLabel(item.system)}`}
      description={`Replace the credential for ${account}.`}
      submitLabel="Re-connect"
      onEstablish={reconnect}
    />
  );
}

const granolaOpenAtom = Atom.family((_instance: string) => Atom.make(false));
const granolaAccountAtom = Atom.family((_instance: string) => Atom.make(""));
const loginRefusalAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));
const loginSubmittingAtom = Atom.family((_instance: string) => Atom.make(false));

function GranolaLoginDialog({ item }: { readonly item: ConnectionItem }) {
  const {
    actions: { loginGranola },
  } = useConnections();
  const accountId = useId();
  useAtomInitialValues([[granolaAccountAtom(accountId), item.connection?.account ?? ""]]);
  const [open, setOpen] = useAtom(granolaOpenAtom(accountId));
  const [account, setAccount] = useAtom(granolaAccountAtom(accountId));
  const [refusal, setRefusal] = useAtom(loginRefusalAtom(accountId));
  const [submitting, setSubmitting] = useAtom(loginSubmittingAtom(accountId));
  const openChange = (next: boolean) => {
    setOpen(next);
    setRefusal(null);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    return Effect.gen(function* () {
      const result = yield* Effect.promise(() => loginGranola(account.trim()));
      setSubmitting(false);
      setRefusal(result);
      if (result !== null) return;
      setOpen(false);
    }).pipe(Effect.runPromise);
  };
  return (
    <Dialog open={open} onOpenChange={openChange}>
      <DialogTrigger render={<Button size="sm" />}>{item.connection ? "Re-connect" : "Log in"}</DialogTrigger>
      <DialogContent>
        <form className="contents" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Log in to Granola</DialogTitle>
            <DialogDescription>
              Cogwork opens Granola in your browser and stores the grant locally.
            </DialogDescription>
          </DialogHeader>
          <Field data-invalid={refusal !== null}>
            <FieldLabel htmlFor={accountId}>Account</FieldLabel>
            <Input
              id={accountId}
              value={account}
              onChange={(event) => setAccount(event.target.value)}
              placeholder="person@example.com"
              autoComplete="email"
              required
            />
            <FieldDescription>The Granola account this Connection signs in as.</FieldDescription>
            {refusal ? <FieldError>{refusal}</FieldError> : null}
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Spinner data-icon="inline-start" /> : null}
              Continue in browser
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RemoveConnectionDialog({ item }: { readonly item: ConnectionItem }) {
  const {
    actions: { remove },
  } = useConnections();
  const connection = item.connection;
  return connection ? (
    <AlertDialog>
      <AlertDialogTrigger render={<Button size="sm" variant="ghost" />}>
        <RiDeleteBinLine data-icon="inline-start" />
        Remove
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {connectionSystemLabel(item.system)} Connection?</AlertDialogTitle>
          <AlertDialogDescription>
            Cogwork removes the credential and any Plugin that requires this Connection. Workspaces stay
            registered and can dangle until you bind another Connection.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => remove(connection.id)}>
            Remove
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ) : null;
}

function ConnectionSystemTile({ system }: { readonly system: ConnectionSystem }) {
  const icons = {
    github: GithubIcon,
    linear: LinearIcon,
    granola: RiFileTextLine,
    slack: RiSlackLine,
    notion: RiNotionLine,
    "magic-patterns": RiMagicLine,
  };
  const Icon = icons[system];
  return (
    <ItemMedia variant="icon" className="size-9 rounded-lg bg-muted text-foreground">
      <Icon className="size-4.5" />
    </ItemMedia>
  );
}

function ConnectionStatusBadge({ item }: { readonly item: ConnectionItem }) {
  const { label, tone } = connectionStatus(item);
  if (tone === "neutral") return <Badge variant="outline">{label}</Badge>;
  return (
    <Badge variant={tone === "positive" ? "secondary" : "destructive"}>
      {tone === "positive" ? (
        <RiCheckLine data-icon="inline-start" />
      ) : (
        <RiAlertLine data-icon="inline-start" />
      )}
      {label}
    </Badge>
  );
}

// Only an installed Plugin has a detail route to reach — `pluginDetailOf` matches on the install
// record, so an uninstalled one would land on Missing and bounce back to the facet anyway.
const pluginLink = (plugin: PluginItem) =>
  plugin.record
    ? linkOptions({ to: "/customize/plugin/$pluginId", params: { pluginId: plugin.pluginId } })
    : linkOptions({ to: "/customize/$facet", params: { facet: "plugins" } });

function ConnectionPlugin({ item }: { readonly item: ConnectionItem }) {
  const {
    state: { plugins, pluginsLoad },
  } = useConnections();
  // Unknown, unreachable, and empty are three different things. Only the third one may claim that
  // nothing requires this Connection.
  if (pluginsLoad === "loading") return <p className="text-sm text-muted-foreground">Loading Plugins.</p>;
  if (pluginsLoad === "failed") return <p className="text-sm text-muted-foreground">Plugins unavailable.</p>;
  const plugin = pluginRequiring(plugins, item.system);
  if (!plugin) return <p className="text-sm text-muted-foreground">No Plugin requires this Connection.</p>;
  return (
    <Item size="xs" variant="muted">
      <ItemContent>
        <ItemTitle>
          <Link {...pluginLink(plugin)} className="hover:underline">
            {plugin.name}
          </Link>
        </ItemTitle>
        <ItemDescription className="line-clamp-1">{plugin.summary}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Badge variant={plugin.record ? "secondary" : "outline"}>
          {plugin.record ? "Installed" : "Available"}
        </Badge>
      </ItemActions>
    </Item>
  );
}

function ConnectionAccount({ item }: { readonly item: ConnectionItem }) {
  return <CardDescription className="truncate">{item.connection?.account ?? "No account"}</CardDescription>;
}

function NotionConnectionAccount({ item }: { readonly item: ConnectionItem }) {
  const {
    state: { notionLogin },
  } = useConnections();
  const person = loginPersonOf(item, notionLogin);
  return (
    <>
      <ConnectionAccount item={item} />
      {person ? (
        <CardDescription className="truncate">Connected by {connectionPersonLabel(person)}</CardDescription>
      ) : null}
    </>
  );
}

const connectionAccounts = {
  github: ConnectionAccount,
  linear: ConnectionAccount,
  granola: ConnectionAccount,
  slack: ConnectionAccount,
  notion: NotionConnectionAccount,
  "magic-patterns": ConnectionAccount,
} satisfies Record<ConnectionSystem, typeof ConnectionAccount>;

function ConnectionCard({ item }: { readonly item: ConnectionItem }) {
  const Account = connectionAccounts[item.system];
  return (
    // Subgrid pins header, body, and footer to rows shared with every sibling card, so a Connection
    // that needs six Plugins does not shove its neighbour's footer up the page.
    <Card className="row-span-3 grid grid-rows-subgrid">
      <CardHeader>
        <div className="flex items-center gap-3">
          <ConnectionSystemTile system={item.system} />
          <div className="flex min-w-0 flex-col">
            <CardTitle>{connectionSystemLabel(item.system)}</CardTitle>
            <Account item={item} />
          </div>
        </div>
        <CardAction>
          <ConnectionStatusBadge item={item} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {ConnectionReadiness.guards.NotReady(item.readiness) && item.connection ? (
          <p className="text-sm text-destructive">{item.readiness.reason}</p>
        ) : null}
        <ConnectionPlugin item={item} />
      </CardContent>
      <CardFooter className="justify-between gap-2">
        <RemoveConnectionDialog item={item} />
        <ConnectionActions item={item} />
      </CardFooter>
    </Card>
  );
}

const connectionMutationDialogs = {
  none: () => null,
  establish: ({ item }: { readonly item: ConnectionItem }) => (
    <EstablishConnectionDialog system={item.system} />
  ),
  "re-connect": ReconnectConnectionDialog,
} satisfies Record<ReturnType<typeof connectionAction>, ComponentType<{ readonly item: ConnectionItem }>>;

function ConnectionMutationDialog({ item }: { readonly item: ConnectionItem }) {
  const MutationDialog = connectionMutationDialogs[connectionAction(item)];
  return <MutationDialog item={item} />;
}

function GranolaConnectionActions({ item }: { readonly item: ConnectionItem }) {
  const {
    actions: { establish, reconnect },
  } = useConnections();
  const account = item.connection?.account;
  return (
    <div className="flex items-center gap-2">
      <GranolaLoginDialog key={account} item={item} />
      <ConnectionEstablishmentDialog
        key={account}
        system="granola"
        account={account}
        triggerLabel="Add key"
        title="Add Granola API key"
        description="Add an optional grn_ API key to this Connection."
        submitLabel="Add key"
        onEstablish={account ? reconnect : establish}
      />
    </div>
  );
}

function BrowserLoginAction({
  item,
  login,
  children,
}: {
  readonly item: ConnectionItem;
  readonly login: () => Promise<string | null>;
  readonly children: ReactNode;
}) {
  const instance = useId();
  const [submitting, setSubmitting] = useAtom(loginSubmittingAtom(instance));
  const [refusal, setRefusal] = useAtom(loginRefusalAtom(instance));
  const submit = () => {
    if (submitting) return;
    setSubmitting(true);
    return Effect.gen(function* () {
      const result = yield* Effect.promise(() => login());
      setSubmitting(false);
      setRefusal(result);
    }).pipe(Effect.runPromise);
  };
  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" onClick={submit} disabled={submitting}>
        {submitting ? <Spinner data-icon="inline-start" /> : null}
        {item.connection ? "Re-connect" : children}
      </Button>
      {refusal ? <p className="text-xs text-destructive">{refusal}</p> : null}
    </div>
  );
}

function SlackConnectionAction({ item }: { readonly item: ConnectionItem }) {
  const {
    actions: { loginSlack },
  } = useConnections();
  return (
    <BrowserLoginAction item={item} login={loginSlack}>
      Connect Slack
    </BrowserLoginAction>
  );
}

function NotionConnectionAction({ item }: { readonly item: ConnectionItem }) {
  const {
    actions: { loginNotion },
  } = useConnections();
  return (
    <BrowserLoginAction item={item} login={loginNotion}>
      Connect Notion
    </BrowserLoginAction>
  );
}

function MagicPatternsConnectionAction({ item }: { readonly item: ConnectionItem }) {
  const {
    actions: { loginMagicPatterns },
  } = useConnections();
  return (
    <BrowserLoginAction item={item} login={loginMagicPatterns}>
      Connect Magic Patterns
    </BrowserLoginAction>
  );
}

const connectionActionComponents = {
  github: ConnectionMutationDialog,
  linear: ConnectionMutationDialog,
  granola: GranolaConnectionActions,
  slack: SlackConnectionAction,
  notion: NotionConnectionAction,
  "magic-patterns": MagicPatternsConnectionAction,
} satisfies Record<ConnectionSystem, typeof ConnectionMutationDialog>;

function ConnectionActions({ item }: { readonly item: ConnectionItem }) {
  const Action = connectionActionComponents[item.system];
  return <Action item={item} />;
}

function ConnectionsContent() {
  const {
    state: { overview },
    meta: { failure, danglingWorkspaces },
  } = useConnections();
  if (!overview) {
    return (
      <Empty className="py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <RiPlugLine />
          </EmptyMedia>
          <EmptyTitle>Loading Connections</EmptyTitle>
          <EmptyDescription>Waiting for the daemon.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Connections</h1>
        <p className="text-sm text-muted-foreground">
          Accounts Cogwork can use for issue trackers and Plugins.
        </p>
      </header>
      {failure ? (
        <Alert variant="destructive">
          <RiAlertLine />
          <AlertTitle>Connection change failed</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      ) : null}
      {danglingWorkspaces.length > 0 ? (
        <Alert>
          <RiAlertLine />
          <AlertTitle>Workspaces need a Connection</AlertTitle>
          <AlertDescription>{danglingWorkspaces.join(", ")}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {overview.connections.map((item) => (
          <ConnectionCard key={item.system} item={item} />
        ))}
      </div>
    </div>
  );
}

export function ConnectionsSurface() {
  return (
    <ConnectionsLiveProvider>
      <ConnectionsContent />
    </ConnectionsLiveProvider>
  );
}

export const Connections = { Provider: ConnectionsProvider, Content: ConnectionsContent };
