// PROTOTYPE — throwaway (#1739).
import * as SecureRandom from "effect/crypto/SecureRandom";

import {
  type McpOAuthClient,
  type McpServer,
  type McpTransport,
  type McpVariable,
  reservedMcpServerNames,
  variablesOf,
} from "./settings-prototype-page-tools-model";

export interface McpVariableDraft {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly sensitive: boolean;
  readonly saved: boolean;
}

export interface McpOAuthDraft {
  readonly manual: boolean;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly secretSaved: boolean;
  readonly issuer: string;
  readonly tokenEndpoint: string;
}

export interface McpServerDraft {
  readonly name: string;
  readonly kind: McpTransport["type"];
  readonly command: string;
  readonly args: string;
  readonly url: string;
  readonly variables: ReadonlyArray<McpVariableDraft>;
  readonly oauth: McpOAuthDraft;
}

export const newVariableDraft = (): McpVariableDraft => ({
  id: SecureRandom.uuidV4Unsafe(),
  name: "",
  value: "",
  sensitive: true,
  saved: false,
});

const oauthDraftOf = (oauth: McpOAuthClient | undefined): McpOAuthDraft => ({
  manual: oauth !== undefined,
  clientId: oauth?.clientId ?? "",
  clientSecret: "",
  secretSaved: oauth?.secretSaved ?? false,
  issuer: oauth?.issuer ?? "",
  tokenEndpoint: oauth?.tokenEndpoint ?? "",
});

export function draftOf(name: string, transport?: McpTransport): McpServerDraft {
  const stdio = transport?.type === "stdio" ? transport : undefined;
  const http = transport?.type === "http" ? transport : undefined;
  return {
    name,
    kind: transport?.type ?? "stdio",
    command: stdio?.command ?? "",
    args: stdio?.args.join("\n") ?? "",
    url: http?.url ?? "",
    variables: (transport ? variablesOf(transport) : []).map((variable) => ({
      id: SecureRandom.uuidV4Unsafe(),
      name: variable.name,
      value: variable.value,
      sensitive: variable.sensitive,
      saved: variable.saved === true,
    })),
    oauth: oauthDraftOf(http?.oauth),
  };
}

export const keepsSavedValue = (variable: McpVariableDraft) => variable.saved && variable.value.length === 0;

export type McpDraftProblemField =
  | "name"
  | "command"
  | "url"
  | "clientId"
  | "issuer"
  | "tokenEndpoint"
  | "variable";

export interface McpDraftProblem {
  readonly field: McpDraftProblemField;
  readonly reason: "invalid" | "taken" | "missing" | "name" | "duplicate" | "value";
  readonly variableId?: string;
}

const serverNamePattern = /^[a-z][a-z0-9_-]*$/;
const variableNamePattern = /^[^\s=:]+$/;

const isServerName = (name: string) =>
  serverNamePattern.test(name) && name.length <= 48 && !reservedMcpServerNames.has(name);

const isHttpUrl = (url: string) => URL.canParse(url) && /^https?:$/.test(new URL(url).protocol);

const startsWithReference = (url: string) => /^\$\{(?:env:)?[A-Za-z_][A-Za-z0-9_]*(?::-[^}]*)?\}/.test(url);

type DraftCheck = (draft: McpServerDraft, taken: ReadonlySet<string>) => McpDraftProblem | undefined;

const isManualHttp = (draft: McpServerDraft) => draft.kind === "http" && draft.oauth.manual;

const optionalUrlCheck =
  (field: "issuer" | "tokenEndpoint"): DraftCheck =>
  (draft) => {
    const value = draft.oauth[field].trim();
    const isBad = isManualHttp(draft) && value.length > 0 && !isHttpUrl(value);
    return isBad ? { field, reason: "invalid" } : undefined;
  };

const variableKey = (draft: McpServerDraft, variable: McpVariableDraft) =>
  draft.kind === "http" ? variable.name.trim().toLowerCase() : variable.name.trim();

const variableReasons: ReadonlyArray<{
  readonly reason: "name" | "duplicate" | "value";
  readonly fails: (draft: McpServerDraft, variable: McpVariableDraft, index: number) => boolean;
}> = [
  { reason: "name", fails: (_draft, variable) => !variableNamePattern.test(variable.name.trim()) },
  {
    reason: "duplicate",
    fails: (draft, variable, index) =>
      draft.variables
        .slice(0, index)
        .some((earlier) => variableKey(draft, earlier) === variableKey(draft, variable)),
  },
  {
    reason: "value",
    fails: (_draft, variable) =>
      variable.value.length === 0 && variable.sensitive && !keepsSavedValue(variable),
  },
];

function variableProblems(
  draft: McpServerDraft,
  variable: McpVariableDraft,
  index: number,
): ReadonlyArray<McpDraftProblem> {
  const failed = variableReasons.find((rule) => rule.fails(draft, variable, index));
  return failed ? [{ field: "variable", reason: failed.reason, variableId: variable.id }] : [];
}

const variableCheck: DraftCheck = (draft) =>
  draft.variables.flatMap((variable, index) => variableProblems(draft, variable, index)).at(0);

const draftChecks: ReadonlyArray<DraftCheck> = [
  (draft) => (isServerName(draft.name.trim()) ? undefined : { field: "name", reason: "invalid" }),
  (draft, taken) => (taken.has(draft.name.trim()) ? { field: "name", reason: "taken" } : undefined),
  (draft) =>
    draft.kind === "stdio" && draft.command.trim().length === 0
      ? { field: "command", reason: "missing" }
      : undefined,
  (draft) =>
    draft.kind === "http" && draft.url.trim().length === 0 ? { field: "url", reason: "missing" } : undefined,
  (draft) => {
    const url = draft.url.trim();
    const isBad = draft.kind === "http" && !startsWithReference(url) && !isHttpUrl(url);
    return isBad ? { field: "url", reason: "invalid" } : undefined;
  },
  (draft) =>
    isManualHttp(draft) && draft.oauth.clientId.trim().length === 0
      ? { field: "clientId", reason: "missing" }
      : undefined,
  optionalUrlCheck("issuer"),
  optionalUrlCheck("tokenEndpoint"),
  variableCheck,
];

export const draftProblem = (draft: McpServerDraft, taken: ReadonlySet<string>) =>
  draftChecks.reduce<McpDraftProblem | undefined>((found, check) => found ?? check(draft, taken), undefined);

type McpDraftProblemKind = `${McpDraftProblemField}:${McpDraftProblem["reason"]}`;

const problemMessages: Readonly<Partial<Record<McpDraftProblemKind, string>>> = {
  "name:invalid": "Use lowercase letters, digits, - and _, starting with a letter.",
  "name:taken": "Cogwork already has a server with this name.",
  "command:missing": "Enter the command that starts the server.",
  "url:missing": "Enter the server's URL.",
  "url:invalid": "Enter an http:// or https:// URL.",
  "clientId:missing": "Enter the client ID you registered.",
  "issuer:invalid": "Enter an http:// or https:// URL.",
  "tokenEndpoint:invalid": "Enter an http:// or https:// URL.",
  "variable:name": "Give it a name without spaces.",
  "variable:duplicate": "This name is already used above.",
  "variable:value": "Enter a value, or remove it.",
};

export const problemMessage = (problem: McpDraftProblem) =>
  problemMessages[`${problem.field}:${problem.reason}`];

const savedVariableOf = (variable: McpVariableDraft): McpVariable => {
  const name = variable.name.trim();
  if (!variable.sensitive) return { name, value: variable.value, sensitive: false };
  return { name, value: "", sensitive: true, saved: true };
};

function oauthOf(oauth: McpOAuthDraft): McpOAuthClient | undefined {
  const clientId = oauth.clientId.trim();
  if (!oauth.manual || clientId.length === 0) return undefined;
  return {
    clientId,
    issuer: oauth.issuer.trim(),
    tokenEndpoint: oauth.tokenEndpoint.trim(),
    secretSaved: oauth.clientSecret.length > 0 || oauth.secretSaved,
  };
}

function transportOf(draft: McpServerDraft): McpTransport {
  const variables = draft.variables.map(savedVariableOf);
  if (draft.kind === "stdio")
    return {
      type: "stdio",
      command: draft.command.trim(),
      args: draft.args.split("\n").filter((arg) => arg.trim().length > 0),
      env: variables,
    };
  return { type: "http", url: draft.url.trim(), headers: variables, oauth: oauthOf(draft.oauth) };
}

export function serverOf(draft: McpServerDraft, previous: McpServer | undefined): McpServer {
  const transport = transportOf(draft);
  const hasManualClient = transport.type === "http" && transport.oauth !== undefined;
  return {
    name: draft.name.trim(),
    transport,
    signIn: previous?.signIn ?? (hasManualClient ? "signed-out" : "no-sign-in"),
  };
}
