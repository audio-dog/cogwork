// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Checkbox } from "@cogwork/ui/components/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@cogwork/ui/components/dialog";
import { Input } from "@cogwork/ui/components/input";
import { Textarea } from "@cogwork/ui/components/textarea";
import { ToggleGroup, ToggleGroupItem } from "@cogwork/ui/components/toggle-group";
import { useAtom } from "@effect/atom-react";
import { RiAddLine, RiCloseLine } from "@remixicon/react";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Atom from "effect/reactivity/Atom";
import { type ReactNode, useId } from "react";

import {
  draftOf,
  draftProblem,
  keepsSavedValue,
  type McpDraftProblem,
  type McpDraftProblemField,
  type McpOAuthDraft,
  type McpServerDraft,
  type McpVariableDraft,
  newVariableDraft,
  problemMessage,
  serverOf,
} from "./settings-prototype-page-tools-form";
import type { AgentMcpServer, McpServer } from "./settings-prototype-page-tools-model";

export type McpDialogMode =
  | { readonly kind: "add" }
  | { readonly kind: "edit"; readonly server: McpServer }
  | { readonly kind: "import"; readonly name: string; readonly server: AgentMcpServer };

export interface McpDialogSession {
  readonly id: string;
  readonly mode: McpDialogMode;
  readonly initialDraft: McpServerDraft;
}

const everyAgentGetsIt = "Every agent gets it.";

const modeWords: Readonly<
  Record<
    McpDialogMode["kind"],
    { readonly title: (name: string) => string; readonly description: string; readonly submit: string }
  >
> = {
  add: { title: () => "Add an MCP server", description: everyAgentGetsIt, submit: "Add server" },
  edit: { title: (name) => `Edit ${name}`, description: everyAgentGetsIt, submit: "Save" },
  import: {
    title: (name) => `Add ${name} to Cogwork`,
    description: "Every agent gets it from Cogwork. The agent's own config stays as it is.",
    submit: "Add server",
  },
};

function subjectOf(mode: McpDialogMode) {
  if (mode.kind === "add") return { name: "", transport: undefined };
  if (mode.kind === "edit") return { name: mode.server.name, transport: mode.server.transport };
  return { name: mode.name, transport: mode.server.transport };
}

export function newMcpDialogSession(mode: McpDialogMode) {
  const subject = subjectOf(mode);
  return {
    id: SecureRandom.uuidV4Unsafe(),
    mode,
    initialDraft: draftOf(subject.name, subject.transport),
  };
}

function ProblemText({ problem }: { problem: McpDraftProblem }) {
  return (
    <span role="alert" className="text-xs text-destructive">
      {problemMessage(problem)}
    </span>
  );
}

function Field({
  label,
  field,
  problem,
  children,
}: {
  label: ReactNode;
  field?: McpDraftProblemField;
  problem: McpDraftProblem | undefined;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
      {problem && problem.field === field ? <ProblemText problem={problem} /> : null}
    </label>
  );
}

const variableWords = {
  stdio: {
    heading: "Environment variables",
    add: "Add variable",
    namePlaceholder: "API_KEY",
    nameLabel: "Variable name",
    valueLabel: (name: string) => `Value of ${name}`,
    remove: "Remove variable",
  },
  http: {
    heading: "Headers",
    add: "Add header",
    namePlaceholder: "Authorization",
    nameLabel: "Header name",
    valueLabel: (name: string) => `Value of header ${name}`,
    remove: "Remove header",
  },
} as const;

function VariableRow({
  variable,
  kind,
  problem,
  onChange,
  onRemove,
}: {
  variable: McpVariableDraft;
  kind: McpServerDraft["kind"];
  problem: McpDraftProblem | undefined;
  onChange: (patch: Partial<McpVariableDraft>) => void;
  onRemove: () => void;
}) {
  const words = variableWords[kind];
  const saved = keepsSavedValue(variable);
  const secretId = useId();
  return (
    <div className="grid gap-1">
      <div className="flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap">
        <Input
          className="h-7 sm:w-44 sm:shrink-0"
          value={variable.name}
          autoComplete="off"
          spellCheck={false}
          placeholder={words.namePlaceholder}
          aria-label={words.nameLabel}
          aria-invalid={problem?.reason === "name" || problem?.reason === "duplicate"}
          onChange={(event) => onChange({ name: event.target.value })}
        />
        <Input
          className="h-7 min-w-0 flex-1"
          type={variable.sensitive ? "password" : "text"}
          value={variable.value}
          autoComplete="off"
          spellCheck={false}
          placeholder={saved ? "Saved. Type to replace it." : "Value"}
          aria-label={words.valueLabel(variable.name)}
          aria-invalid={problem?.reason === "value"}
          onChange={(event) => onChange({ value: event.target.value })}
        />
        <label htmlFor={secretId} className="flex shrink-0 items-center gap-2 text-sm">
          <Checkbox
            id={secretId}
            checked={variable.sensitive}
            disabled={saved}
            onCheckedChange={(checked) => onChange({ sensitive: checked })}
          />
          Secret
        </label>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          aria-label={words.remove}
          onClick={onRemove}
        >
          <RiCloseLine aria-hidden />
        </Button>
      </div>
      {problem ? <ProblemText problem={problem} /> : null}
    </div>
  );
}

const registrationWords = {
  automatic: "Cogwork registers a client itself when the server signs in with OAuth and allows it.",
  manual:
    "Use a client you registered with the server, for servers such as Google's that don't let Cogwork register one.",
} as const;

function ClientRegistration({
  oauth,
  problem,
  onChange,
}: {
  oauth: McpOAuthDraft;
  problem: McpDraftProblem | undefined;
  onChange: (patch: Partial<McpOAuthDraft>) => void;
}) {
  const choice = oauth.manual ? "manual" : "automatic";
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm leading-none font-medium">Client registration</span>
        <ToggleGroup
          aria-label="Client registration"
          variant="outline"
          size="sm"
          spacing={0}
          value={[choice]}
          onValueChange={(values) => {
            if (values[0] !== undefined) onChange({ manual: values[0] === "manual" });
          }}
        >
          <ToggleGroupItem value="automatic">Automatic</ToggleGroupItem>
          <ToggleGroupItem value="manual">Manual</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <p className="text-xs text-muted-foreground">{registrationWords[choice]}</p>
      {oauth.manual ? (
        <>
          <Field label="Client ID" field="clientId" problem={problem}>
            <Input
              value={oauth.clientId}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={problem?.field === "clientId"}
              onChange={(event) => onChange({ clientId: event.target.value })}
            />
          </Field>
          <Field label="Client secret" problem={problem}>
            <Input
              type="password"
              value={oauth.clientSecret}
              autoComplete="off"
              spellCheck={false}
              placeholder={oauth.secretSaved ? "Saved. Type to replace it." : "Only if the client has one"}
              onChange={(event) => onChange({ clientSecret: event.target.value })}
            />
          </Field>
          <Field label="Issuer, if not the server's own" field="issuer" problem={problem}>
            <Input
              value={oauth.issuer}
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://"
              aria-invalid={problem?.field === "issuer"}
              onChange={(event) => onChange({ issuer: event.target.value })}
            />
          </Field>
          <Field
            label="Token endpoint, if not on the issuer's address"
            field="tokenEndpoint"
            problem={problem}
          >
            <Input
              value={oauth.tokenEndpoint}
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://"
              aria-invalid={problem?.field === "tokenEndpoint"}
              onChange={(event) => onChange({ tokenEndpoint: event.target.value })}
            />
          </Field>
        </>
      ) : null}
    </div>
  );
}

function AddressFields({
  draft,
  problem,
  update,
}: {
  draft: McpServerDraft;
  problem: McpDraftProblem | undefined;
  update: (patch: Partial<McpServerDraft>) => void;
}) {
  if (draft.kind === "http")
    return (
      <Field label="URL" field="url" problem={problem}>
        <Input
          value={draft.url}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="https://"
          aria-invalid={problem?.field === "url"}
          onChange={(event) => update({ url: event.target.value })}
        />
      </Field>
    );
  return (
    <>
      <Field label="Command" field="command" problem={problem}>
        <Input
          value={draft.command}
          autoComplete="off"
          spellCheck={false}
          placeholder="npx"
          aria-invalid={problem?.field === "command"}
          onChange={(event) => update({ command: event.target.value })}
        />
      </Field>
      <Field label="Arguments, one per line" problem={problem}>
        <Textarea
          value={draft.args}
          rows={3}
          spellCheck={false}
          onChange={(event) => update({ args: event.target.value })}
        />
      </Field>
    </>
  );
}

const editedDraftAtom = Atom.family((_instance: string) => Atom.make<McpServerDraft | undefined>(undefined));
const attemptedAtom = Atom.family((_instance: string) => Atom.make(false));

function McpServerForm({
  mode,
  initialDraft,
  names,
  onClose,
  onSave,
}: {
  mode: McpDialogMode;
  initialDraft: McpServerDraft;
  names: ReadonlySet<string>;
  onClose: () => void;
  onSave: (server: McpServer) => void;
}) {
  const formId = useId();
  const words = modeWords[mode.kind];
  const subject = subjectOf(mode);
  const [editedDraft, setDraft] = useAtom(editedDraftAtom(formId));
  const [attempted, setAttempted] = useAtom(attemptedAtom(formId));
  const draft = editedDraft ?? initialDraft;
  const editedName = mode.kind === "edit" ? mode.server.name : null;
  const taken = new Set([...names].filter((name) => name !== editedName));
  const problem = attempted ? draftProblem(draft, taken) : undefined;
  const update = (patch: Partial<McpServerDraft>) =>
    setDraft((current) => ({ ...(current ?? initialDraft), ...patch }));
  const updateVariable = (id: string, patch: Partial<McpVariableDraft>) =>
    update({
      variables: draft.variables.map((variable) =>
        variable.id === id ? { ...variable, ...patch } : variable,
      ),
    });
  const submit = () => {
    setAttempted(true);
    if (draftProblem(draft, taken) !== undefined) return;
    onSave(serverOf(draft, mode.kind === "edit" ? mode.server : undefined));
  };
  const variables = variableWords[draft.kind];
  const dropped = mode.kind === "import" ? mode.server.dropped : [];
  return (
    <>
      <DialogHeader>
        <DialogTitle>{words.title(subject.name)}</DialogTitle>
        <DialogDescription>{words.description}</DialogDescription>
      </DialogHeader>
      <form
        id={formId}
        className="-mx-4 grid max-h-[60vh] gap-4 overflow-y-auto px-4 py-1"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field label="Name" field="name" problem={problem}>
          <Input
            value={draft.name}
            disabled={mode.kind === "edit"}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={problem?.field === "name"}
            onChange={(event) => update({ name: event.target.value })}
          />
        </Field>
        {mode.kind === "add" ? (
          <ToggleGroup
            aria-label="How Cogwork reaches it"
            variant="outline"
            size="sm"
            spacing={0}
            value={[draft.kind]}
            onValueChange={(values) => {
              const kind = values[0];
              if (kind === "stdio" || kind === "http") update({ kind });
            }}
          >
            <ToggleGroupItem value="stdio">Command</ToggleGroupItem>
            <ToggleGroupItem value="http">URL</ToggleGroupItem>
          </ToggleGroup>
        ) : null}
        <AddressFields draft={draft} problem={problem} update={update} />
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm leading-none font-medium">{variables.heading}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => update({ variables: [...draft.variables, newVariableDraft()] })}
            >
              <RiAddLine aria-hidden />
              {variables.add}
            </Button>
          </div>
          {draft.variables.map((variable) => (
            <VariableRow
              key={variable.id}
              variable={variable}
              kind={draft.kind}
              problem={problem?.variableId === variable.id ? problem : undefined}
              onChange={(patch) => updateVariable(variable.id, patch)}
              onRemove={() => update({ variables: draft.variables.filter(({ id }) => id !== variable.id) })}
            />
          ))}
          <p className="text-xs text-muted-foreground">
            Write <code>{"${NAME}"}</code> to read a value from this machine's environment variables instead
            of saving it here.
          </p>
        </div>
        {draft.kind === "http" ? (
          <ClientRegistration
            oauth={draft.oauth}
            problem={problem}
            onChange={(patch) => update({ oauth: { ...draft.oauth, ...patch } })}
          />
        ) : null}
        {dropped.length > 0 ? (
          <p className="text-xs text-muted-foreground">
            Cogwork doesn't keep these settings: {dropped.join(", ")}.
          </p>
        ) : null}
      </form>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" form={formId}>
          {words.submit}
        </Button>
      </DialogFooter>
    </>
  );
}

export function McpServerDialog({
  session,
  names,
  onClose,
  onSave,
}: {
  session: McpDialogSession | null;
  names: ReadonlySet<string>;
  onClose: () => void;
  onSave: (server: McpServer) => void;
}) {
  return (
    <Dialog
      open={session !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-xl" showCloseButton={false}>
        {session === null ? null : (
          <McpServerForm
            key={session.id}
            mode={session.mode}
            initialDraft={session.initialDraft}
            names={names}
            onClose={onClose}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
