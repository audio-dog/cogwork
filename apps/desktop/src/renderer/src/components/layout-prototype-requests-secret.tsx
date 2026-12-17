// PROTOTYPE — throwaway. The form of a secret request that waits, of the chat home layout prototype
// (wayfinder ticket #1535), after `SecretRequestCard.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Button, buttonVariants } from "@cogwork/ui/components/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@cogwork/ui/components/input-group";
import { Label } from "@cogwork/ui/components/label";
import { RiExternalLinkLine, RiEyeLine, RiEyeOffLine, RiShieldCheckLine } from "@remixicon/react";
import { type FormEvent, useId } from "react";

import { useSecretDraft } from "../store/layout-prototype-requests";
import { useChatSession } from "./layout-prototype-chat-context";
import type { ToolCall } from "./layout-prototype-chat-tools";

// ---------------------------------------------------------------------------------------------
// D8, SE-01: secrets
// ---------------------------------------------------------------------------------------------

const hostOf = (url: string) => {
  if (!URL.canParse(url)) return url;
  return new URL(url).host;
};

export function PendingSecretRequest({ call }: { call: ToolCall<"request_secret"> }) {
  const { actions } = useChatSession();
  const draft = useSecretDraft(call.id);
  const inputId = useId();
  const privacyId = useId();
  const { input } = call;
  const respond = (outcome: "saved" | "declined") => {
    draft.clear();
    actions.respondToSecret(call.id, { outcome });
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft.value.trim() === "") return;
    respond("saved");
  };
  return (
    <form
      data-v2-item-type="secret_request"
      autoComplete="off"
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/60 bg-card p-4"
      onSubmit={submit}
    >
      <Label htmlFor={inputId}>{input.label}</Label>
      {input.url && (
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <a
            href={input.url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Open {input.host ?? hostOf(input.url)}
            <RiExternalLinkLine data-icon="inline-end" />
          </a>
          <p className="font-mono text-xs wrap-anywhere text-muted-foreground">{input.url}</p>
        </div>
      )}
      <div className="flex min-w-0 items-center gap-2">
        <InputGroup className="min-w-0 flex-1">
          <InputGroupInput
            id={inputId}
            type={draft.revealed ? "text" : "password"}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            data-1p-ignore
            data-lpignore="true"
            data-bwignore
            placeholder="Paste the secret"
            aria-describedby={privacyId}
            value={draft.value}
            onChange={(event) => draft.setValue(event.currentTarget.value)}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              aria-label={`Show ${input.label}`}
              aria-pressed={draft.revealed}
              onMouseDown={(event) => event.preventDefault()}
              onClick={draft.toggleRevealed}
            >
              {draft.revealed ? <RiEyeOffLine /> : <RiEyeLine />}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <Button type="submit" disabled={draft.value.trim() === ""}>
          Save securely
        </Button>
      </div>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <p
          id={privacyId}
          className="flex min-w-0 grow basis-52 items-center gap-1.5 text-xs text-muted-foreground"
        >
          <RiShieldCheckLine aria-hidden className="size-3.5 shrink-0" />
          Stored securely, never shown to the agent
        </p>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="ms-auto"
          onClick={() => respond("declined")}
        >
          Decline
        </Button>
      </div>
    </form>
  );
}
