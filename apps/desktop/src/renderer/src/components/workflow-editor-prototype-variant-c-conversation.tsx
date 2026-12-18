// PROTOTYPE — throwaway. The conversation of variant C of the Workflow editor: a small chat thread
// with the chat agent about the open Workflow, the requests that it offers, and a composer with
// the surface of the chat composer of the layout prototype (wayfinder ticket #1536). The agent is
// scripted. Delete this file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { InputGroupTextarea } from "@cogwork/ui/components/input-group";
import type { KeyboardEvent } from "react";

import type { ConversationEntry } from "../store/workflow-editor-prototype-variant-c";
import { useVariantC } from "./workflow-editor-prototype-variant-c-context";
import { AgentTurn, PersonRow, TurnClock } from "./workflow-editor-prototype-variant-c-conversation-turn";

function ConversationHeader() {
  return (
    <header className="flex h-10 shrink-0 items-center gap-2 border-b ps-4 pe-2">
      <h2 className="text-sm font-medium">Chat agent</h2>
      <Button size="xs" variant="ghost" className="ml-auto text-muted-foreground">
        Open as a thread
      </Button>
    </header>
  );
}

function EntryRow({ entry }: { entry: ConversationEntry }) {
  if (entry.kind === "person") return <PersonRow entry={entry} />;
  return <AgentTurn entry={entry} />;
}

/**
 * The thread. The column is in reverse, so the scroll position stays at the newest row while a
 * turn arrives, with no code that moves it.
 */
function Thread() {
  const { state } = useVariantC();
  return (
    <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-4">
      <div className="flex flex-col gap-4 pt-4 pb-3">
        {state.entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} />
        ))}
      </div>
    </div>
  );
}

/** The requests that fit the open Workflow, while the conversation is empty. A click sends one. */
function Suggestions() {
  const { state, actions, meta } = useVariantC();
  if (state.entries.length > 0 || meta.suggestions.length === 0) return null;
  return (
    <ul className="flex flex-col items-start gap-0.5 px-1.5 pb-2.5">
      {meta.suggestions.map((request) => (
        <li key={request}>
          <Button
            size="sm"
            variant="ghost"
            className="h-auto justify-start py-1 text-start font-normal whitespace-normal text-muted-foreground"
            onClick={() => actions.send(request)}
          >
            {request}
          </Button>
        </li>
      ))}
    </ul>
  );
}

function SendIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 11.5V2.5M7 2.5L3 6.5M7 2.5L11 6.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const focusField = (field: HTMLTextAreaElement | null) => field?.focus();

/** The card of the chat composer, with no model picker: the chat agent has its own settings. */
function Composer() {
  const { state, actions, meta } = useVariantC();
  const sendable = state.draft.trim() !== "" && state.runningTurn === null;
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    actions.send(state.draft);
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        actions.send(state.draft);
      }}
    >
      <div className="flex w-full min-w-0 flex-col rounded-2xl border border-foreground/8 bg-card shadow-[0_1px_2px_rgb(0_0_0/5%)] dark:bg-card">
        <InputGroupTextarea
          // A new Workflow has nothing to read, so the person starts in the composer.
          ref={meta.isNew ? focusField : undefined}
          aria-label="Message the chat agent"
          placeholder="Ask for a change"
          value={state.draft}
          rows={2}
          className="min-h-16 px-4 pt-4 pb-2 text-sm"
          onChange={(event) => actions.setDraft(event.currentTarget.value)}
          onKeyDown={onKeyDown}
        />
        <div className="flex items-center justify-end px-2 pb-2">
          <Button
            type="submit"
            size="icon"
            className="rounded-full transition-transform duration-150 hover:scale-105"
            disabled={!sendable}
            aria-label="Send the message"
          >
            <SendIcon />
          </Button>
        </div>
      </div>
    </form>
  );
}

export function Conversation() {
  const { state } = useVariantC();
  const turn = state.runningTurn;
  return (
    <aside
      aria-label="Conversation with the chat agent"
      className="flex w-[26rem] max-w-[46%] shrink-0 flex-col border-l"
    >
      <ConversationHeader />
      <Thread />
      <div className="shrink-0 px-4 pb-16">
        <Suggestions />
        <Composer />
      </div>
      {turn !== null && turn.step !== "done" && (
        <TurnClock key={`${turn.id}:${turn.step}`} step={turn.step} />
      )}
    </aside>
  );
}
