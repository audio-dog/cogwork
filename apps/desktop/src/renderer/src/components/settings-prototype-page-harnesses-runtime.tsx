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
import { useAtom } from "@effect/atom-react";
import { RiAddLine, RiCloseLine, RiLockLine, RiLockUnlockLine } from "@remixicon/react";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { SettingsRow } from "./settings-prototype-layout";
import type { EnvironmentVariable, HarnessAccount } from "./settings-prototype-page-harnesses-accounts";
import { type HarnessConfigField, harnessOf } from "./settings-prototype-page-harnesses-data";
import { useHarnessAccounts } from "./settings-prototype-page-harnesses-state";

interface ConfigFieldProps {
  readonly field: HarnessConfigField;
  readonly value: string;
  readonly inputId: string;
  readonly placeholder: string;
  readonly onCommit: (value: string) => void;
}

function ConfigSelect({ field, value, inputId, onCommit }: ConfigFieldProps) {
  const options = field.options ?? [];
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next !== null) onCommit(next);
      }}
    >
      <SelectTrigger id={inputId} size="sm" aria-label={field.title}>
        <SelectValue>{options.find((option) => option.value === value)?.label ?? value}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false} className="w-auto min-w-(--anchor-width)">
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

const configRejectedAtom = Atom.family((_instance: string) => Atom.make(false));

function ConfigTextInput({ field, value, inputId, placeholder, onCommit }: ConfigFieldProps) {
  const [isRejected, setRejected] = useAtom(configRejectedAtom(useId()));
  return (
    <div className="flex w-full min-w-0 flex-col gap-1 @min-[32rem]/settings-row:w-56">
      <Input
        key={value}
        id={inputId}
        className="h-7 w-full max-w-full"
        defaultValue={value}
        placeholder={placeholder}
        spellCheck={false}
        aria-invalid={isRejected || undefined}
        onBlur={(event) => {
          const next = event.target.value.trim();
          const rejects = next !== "" && field.accepts?.(next) === false;
          setRejected(rejects);
          if (!rejects && next !== value) onCommit(next);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      {isRejected ? (
        <p className="text-[0.6875rem] text-destructive">Enter a valid value. It was not saved.</p>
      ) : null}
    </div>
  );
}

function ConfigFieldRow(props: ConfigFieldProps) {
  const FieldControl = props.field.options ? ConfigSelect : ConfigTextInput;
  return (
    <SettingsRow
      title={<label htmlFor={props.inputId}>{props.field.title}</label>}
      description={props.field.description}
      control={<FieldControl {...props} />}
    />
  );
}

export function ConfigFieldRows({
  fields,
  config,
  idPrefix,
  placeholders,
  onChange,
}: {
  fields: ReadonlyArray<HarnessConfigField>;
  config: Readonly<Record<string, string>>;
  idPrefix: string;
  placeholders: Readonly<Record<string, string>>;
  onChange: (config: Readonly<Record<string, string>>) => void;
}) {
  return fields.map((field) => (
    <ConfigFieldRow
      key={field.key}
      field={field}
      value={config[field.key] ?? ""}
      inputId={`${idPrefix}-${field.key}`}
      placeholder={placeholders[field.key] ?? field.placeholder}
      onCommit={(value) => onChange({ ...config, [field.key]: value })}
    />
  ));
}

export function AccountRuntimeRows({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  return (
    <ConfigFieldRows
      fields={harnessOf(account.harness).configFields}
      config={account.config}
      idPrefix={`harness-account-${account.id}`}
      placeholders={account.isFirst ? {} : { homePath: `~/.cogwork/harness-accounts/${account.id}` }}
      onChange={(config) => actions.patch(account.id, { config })}
    />
  );
}

export function InstallRow({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  const name = harnessOf(account.harness).label;
  const usesCustomBinary = Boolean(account.config.binaryPath);
  return (
    <SettingsRow
      title="Runtime"
      description={`Install and manage ${name}.`}
      status={
        usesCustomBinary ? <p>Uses the custom binary path below. Installation keeps that path.</p> : null
      }
      control={
        <div className="flex w-full min-w-0 flex-col gap-2 text-xs @min-[32rem]/settings-row:w-56 @min-[32rem]/settings-row:text-right">
          <output className="min-h-4 text-muted-foreground tabular-nums">
            {account.installed ? "Installed." : "Not installed."}
          </output>
          {account.installed || usesCustomBinary ? null : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => actions.patch(account.id, { installed: true })}
            >
              Install {name}
            </Button>
          )}
        </div>
      }
    />
  );
}

const variableNamePattern = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

function VariableBox({
  variable,
  index,
  onChange,
  onRemove,
}: {
  variable: EnvironmentVariable;
  index: number;
  onChange: (change: Partial<EnvironmentVariable>) => void;
  onRemove: () => void;
}) {
  const hidesSavedValue = variable.sensitive && variable.saved;
  const nameOrNumber = variable.name || index + 1;
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-lg border p-2">
      <div className="flex min-w-0 items-center gap-1.5">
        <Input
          key={variable.name}
          className="h-7 min-w-0 flex-1 font-mono"
          defaultValue={variable.name}
          placeholder="VARIABLE_NAME"
          spellCheck={false}
          aria-label={`Environment variable name ${index + 1}`}
          aria-invalid={(variable.name !== "" && !variableNamePattern.test(variable.name)) || undefined}
          onBlur={(event) => onChange({ name: event.target.value.trim() })}
        />
        <Button
          size="icon-xs"
          variant="ghost"
          className="size-5 text-destructive hover:text-destructive"
          aria-label={`Remove environment variable ${nameOrNumber}`}
          onClick={onRemove}
        >
          <RiCloseLine className="size-3" />
        </Button>
      </div>
      <div className="flex min-w-0 items-start gap-1.5">
        <Input
          key={`${variable.value}:${variable.sensitive}`}
          type={variable.sensitive ? "password" : "text"}
          className="h-7 min-w-0 flex-1 font-mono"
          defaultValue={hidesSavedValue ? "" : variable.value}
          placeholder={hidesSavedValue ? "Saved" : "value"}
          autoComplete="off"
          spellCheck={false}
          aria-label={`Environment variable value ${index + 1}`}
          onBlur={(event) => {
            if (event.target.value !== "") onChange({ value: event.target.value, saved: true });
          }}
        />
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="icon-xs"
                variant="ghost"
                className="size-5 text-muted-foreground"
                disabled={hidesSavedValue}
                aria-pressed={variable.sensitive}
                aria-label={`Mark environment variable ${nameOrNumber} as sensitive`}
                onClick={() => onChange({ sensitive: !variable.sensitive })}
              />
            }
          >
            {variable.sensitive ? <RiLockLine className="size-3" /> : <RiLockUnlockLine className="size-3" />}
          </TooltipTrigger>
          <TooltipContent side="top">
            {variable.sensitive ? "Sensitive, stored separately" : "Plain text"}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}

const withChange = (id: string, change: Partial<EnvironmentVariable>) => (variable: EnvironmentVariable) =>
  variable.id === id ? { ...variable, ...change } : variable;

const savedSecret = (variable: EnvironmentVariable) => variable.sensitive && variable.saved;

export function EnvironmentVariablesRow({ account }: { account: HarnessAccount }) {
  const { actions } = useHarnessAccounts();
  const variables = account.environment;
  const setVariables = (environment: ReadonlyArray<EnvironmentVariable>) =>
    actions.patch(account.id, { environment });
  return (
    <SettingsRow
      title="Variables"
      description="API keys, base URLs, and other per-account CLI settings."
      control={
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            setVariables([
              ...variables,
              { id: SecureRandom.uuidV4Unsafe(), name: "", value: "", sensitive: true, saved: false },
            ])
          }
        >
          <RiAddLine className="size-3" />
          Add variable
        </Button>
      }
    >
      {variables.length > 0 ? (
        <div className="mt-3 min-w-0 space-y-2 pb-2">
          {variables.map((variable, index) => (
            <VariableBox
              key={variable.id}
              variable={variable}
              index={index}
              onChange={(change) => setVariables(variables.map(withChange(variable.id, change)))}
              onRemove={() => setVariables(variables.filter((candidate) => candidate.id !== variable.id))}
            />
          ))}
          <p className="text-xs text-muted-foreground">
            {variables.some(savedSecret)
              ? "Sensitive values are stored separately and never returned to the app. Enter a new value to rename a saved one or make it plain text."
              : "Sensitive values are stored separately and never returned to the app."}
          </p>
        </div>
      ) : null}
    </SettingsRow>
  );
}
