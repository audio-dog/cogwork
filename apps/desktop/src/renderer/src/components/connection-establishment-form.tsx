import type { ConnectionEstablishment, ConnectionSystem } from "@cogwork/contracts";
import { Button } from "@cogwork/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@cogwork/ui/components/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@cogwork/ui/components/field";
import { Input } from "@cogwork/ui/components/input";
import { RadioGroup, RadioGroupItem } from "@cogwork/ui/components/radio-group";
import { Spinner } from "@cogwork/ui/components/spinner";
import { useAtom } from "@effect/atom-react";
import { revalidateLogic, useForm } from "@tanstack/react-form";
import * as Effect from "effect/Effect";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";
import { type ComponentProps, type ReactNode, useId } from "react";

import {
  CredentialSourceTag,
  EstablishmentFieldsValidator,
  emptyEstablishmentFields,
  establishmentFrom,
} from "../features/connection-form";
import { connectionSystemLabel } from "../features/connections-view";

const isCredentialSourceTag = Schema.is(CredentialSourceTag);

function CredentialSourceOption({
  id,
  value,
  children,
}: {
  readonly id: string;
  readonly value: CredentialSourceTag;
  readonly children: ReactNode;
}) {
  return (
    <FieldLabel htmlFor={`${id}-${value}`}>
      <Field orientation="horizontal">
        <RadioGroupItem id={`${id}-${value}`} value={value} />
        <FieldContent>{children}</FieldContent>
      </Field>
    </FieldLabel>
  );
}

function GitHubCredentialSources({ id }: { readonly id: string }) {
  return (
    <>
      <CredentialSourceOption id={id} value="ApiKey">
        <FieldTitle>API key</FieldTitle>
        <FieldDescription>Kept in the Credential store, never the Control store.</FieldDescription>
      </CredentialSourceOption>
      <CredentialSourceOption id={id} value="GitHubCli">
        <FieldTitle>GitHub CLI (gh)</FieldTitle>
        <FieldDescription>
          Uses the login saved by <code>gh auth login</code>. Cogwork never stores this token.
        </FieldDescription>
      </CredentialSourceOption>
      <CredentialSourceOption id={id} value="Env">
        <FieldTitle>Environment variable</FieldTitle>
        <FieldDescription>
          Cogwork stores the variable&apos;s name, never its value. The daemon reads it from its process
          environment.
        </FieldDescription>
      </CredentialSourceOption>
    </>
  );
}

function LinearCredentialSources({ id }: { readonly id: string }) {
  return (
    <>
      <CredentialSourceOption id={id} value="ApiKey">
        <FieldTitle>API key</FieldTitle>
        <FieldDescription>Kept in the Credential store, never the Control store.</FieldDescription>
      </CredentialSourceOption>
      <CredentialSourceOption id={id} value="Env">
        <FieldTitle>Environment variable</FieldTitle>
        <FieldDescription>
          Cogwork stores the variable&apos;s name, never its value. The daemon reads it from its process
          environment.
        </FieldDescription>
      </CredentialSourceOption>
      <CredentialSourceOption id={id} value="Stored">
        <FieldTitle>Saved login</FieldTitle>
        <FieldDescription>
          Uses the browser grant saved by <code>cogwork login linear</code>.
        </FieldDescription>
      </CredentialSourceOption>
    </>
  );
}

type CredentialSourceSystem = Exclude<ConnectionSystem, "granola" | "slack" | "notion" | "magic-patterns">;

const credentialSources = {
  github: GitHubCredentialSources,
  linear: LinearCredentialSources,
} satisfies Record<CredentialSourceSystem, typeof GitHubCredentialSources>;

const hasCredentialSources = (system: ConnectionSystem): system is CredentialSourceSystem =>
  system in credentialSources;

function CredentialSourceOptions({
  id,
  system,
}: {
  readonly id: string;
  readonly system: CredentialSourceSystem;
}) {
  const Sources = credentialSources[system];
  return <Sources id={id} />;
}

function CredentialSourceField({
  id,
  system,
  value,
  onChange,
}: {
  readonly id: string;
  readonly system: CredentialSourceSystem;
  readonly value: CredentialSourceTag;
  readonly onChange: (next: CredentialSourceTag) => void;
}) {
  return (
    <FieldSet>
      <FieldLegend variant="label">Credential source</FieldLegend>
      <RadioGroup value={value} onValueChange={(next) => isCredentialSourceTag(next) && onChange(next)}>
        <CredentialSourceOptions id={id} system={system} />
      </RadioGroup>
    </FieldSet>
  );
}

function AccountField({
  id,
  system,
  name,
  value,
  meta,
  onBlur,
  onChange,
}: {
  readonly id: string;
  readonly system: ConnectionSystem;
  readonly name: string;
  readonly value: string;
  readonly meta: {
    readonly isTouched: boolean;
    readonly isValid: boolean;
    readonly errors: ComponentProps<typeof FieldError>["errors"];
  };
  readonly onBlur: () => void;
  readonly onChange: (next: string) => void;
}) {
  const invalid = meta.isTouched && !meta.isValid;
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>Account</FieldLabel>
      <Input
        id={id}
        name={name}
        value={value}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid}
        placeholder="acme"
        autoComplete="off"
      />
      <FieldDescription>
        The {connectionSystemLabel(system)} account this Connection signs in as.
      </FieldDescription>
      {invalid ? <FieldError errors={meta.errors} /> : null}
    </Field>
  );
}

const establishmentOpenAtom = Atom.family((_instance: string) => Atom.make(false));
const establishmentRefusalAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));

export function ConnectionEstablishmentDialog({
  system,
  account,
  triggerLabel,
  title,
  description,
  submitLabel,
  onEstablish,
}: {
  readonly system: ConnectionSystem;
  readonly account?: string;
  readonly triggerLabel: string;
  readonly title: string;
  readonly description: string;
  readonly submitLabel: string;
  readonly onEstablish: (establishment: ConnectionEstablishment) => Promise<string | null>;
}) {
  const fieldId = useId();
  const [open, setOpen] = useAtom(establishmentOpenAtom(fieldId));
  const [refusal, setRefusal] = useAtom(establishmentRefusalAtom(fieldId));
  const showsCredentialSource = hasCredentialSources(system);
  const form = useForm({
    defaultValues: emptyEstablishmentFields(system, account),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: EstablishmentFieldsValidator },
    onSubmit: ({ value }) =>
      Effect.gen(function* () {
        setRefusal(null);
        const establishment = yield* establishmentFrom(value);
        const refused = yield* Effect.promise(() => onEstablish(establishment));
        if (refused !== null) return setRefusal(refused);
        setOpen(false);
        form.reset();
      }).pipe(Effect.runPromise),
  });

  const openChange = (next: boolean) => {
    setOpen(next);
    if (!next) setRefusal(null);
  };

  return (
    <Dialog open={open} onOpenChange={openChange}>
      <DialogTrigger render={<Button size="sm" />}>{triggerLabel}</DialogTrigger>
      <DialogContent>
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            {system !== "github" && account === undefined ? (
              <form.Field name="account">
                {(field) => (
                  <AccountField
                    id={`${fieldId}-account`}
                    system={system}
                    name={field.name}
                    value={field.state.value}
                    meta={field.state.meta}
                    onBlur={field.handleBlur}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            ) : null}

            {showsCredentialSource ? (
              <form.Field name="source">
                {(field) => (
                  <CredentialSourceField
                    id={`${fieldId}-source`}
                    system={system}
                    value={field.state.value}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            ) : null}

            <form.Subscribe selector={(state) => state.values.source}>
              {(source) => {
                const typedCredential = source !== "Stored" && source !== "GitHubCli";
                const secret = source === "ApiKey";
                return (
                  typedCredential && (
                    <form.Field name={secret ? "apiKey" : "environment"}>
                      {(field) => {
                        const invalid = field.state.meta.isTouched && !field.state.meta.isValid;
                        return (
                          <Field data-invalid={invalid}>
                            <FieldLabel htmlFor={`${fieldId}-credential`}>
                              {secret ? "API key" : "Environment variable"}
                            </FieldLabel>
                            <Input
                              id={`${fieldId}-credential`}
                              name={field.name}
                              type={secret ? "password" : "text"}
                              value={field.state.value}
                              onBlur={field.handleBlur}
                              onChange={(event) => field.handleChange(event.target.value)}
                              aria-invalid={invalid}
                              autoComplete="off"
                            />
                            {invalid ? <FieldError errors={field.state.meta.errors} /> : null}
                          </Field>
                        );
                      }}
                    </form.Field>
                  )
                );
              }}
            </form.Subscribe>

            {refusal ? (
              <Field data-invalid>
                <FieldError>{refusal}</FieldError>
              </Field>
            ) : null}
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
            <form.Subscribe selector={(state) => state.isSubmitting}>
              {(submitting) => (
                <Button type="submit" disabled={submitting}>
                  {submitting ? <Spinner data-icon="inline-start" /> : null}
                  {submitLabel}
                </Button>
              )}
            </form.Subscribe>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
