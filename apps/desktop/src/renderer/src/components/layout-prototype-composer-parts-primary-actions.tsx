// PROTOTYPE — throwaway. The primary actions and the compact toggle of the composer of an open thread of the chat home layout prototype (wayfinder ticket #1535), after t3code `ComposerPrimaryActions.tsx`.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { useTimeoutEffect } from "@react-hookz/web";
import {
  RiCheckLine,
  RiCollapseDiagonalLine,
  RiCornerUpRightLine,
  RiPlayListAddLine,
} from "@remixicon/react";

import { useChatSession } from "./layout-prototype-chat-context";
import { useComposerSubmit } from "./layout-prototype-composer-parts-submit";
import { useComposerUi } from "./layout-prototype-composer-ui";

const isMac = () => navigator.userAgent.includes("Mac");
const modifierKey = () => (isMac() ? "⌘" : "Ctrl");

/** `formatContextWindowTokens` of t3code. */
function formatTokens(value: number) {
  if (value < 1_000) return `${Math.round(value)}`;
  if (value < 10_000) return `${Math.round(value / 100) / 10}k`;
  if (value < 999_500) return `${Math.round(value / 1_000)}k`;
  return `${Math.round(value / 100_000) / 10}m`;
}

/**
 * F10, TC-12, `shouldOfferResumeCompaction` of t3code: only a Claude thread that the person comes
 * back to after its prompt cache expired, with 200k tokens or more of context, offers to compact
 * before the next send. Without it, the agent reads the whole history again at full price.
 */
const resumeCompactionMinTokens = 200_000;

function useCompactTokens() {
  const { state, meta } = useChatSession();
  const { usedTokens } = meta.details.contextWindow;
  const offered =
    meta.thread.harness === "claude" &&
    meta.details.promptCacheExpired === true &&
    usedTokens >= resumeCompactionMinTokens &&
    !state.running &&
    !state.freshSession &&
    state.queuedEdit === null;
  return offered ? formatTokens(usedTokens) : undefined;
}

function StopTimeout() {
  const ui = useComposerUi();
  useTimeoutEffect(() => ui.setStopTimedOut(true), 10_000);
  return null;
}

/** F2, TC-06: Stop waits up to 10 seconds for the stream to end, then works again. */
function StopButton() {
  const { state, actions } = useChatSession();
  const ui = useComposerUi();
  const pending = state.stopping && !ui.stopTimedOut;
  return (
    <>
      {pending && <StopTimeout />}
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex" />}>
          <Button
            size="icon"
            variant="destructive"
            className="rounded-full"
            disabled={pending}
            aria-label={pending ? "Stopping" : "Stop generation"}
            onClick={() => {
              ui.setStopTimedOut(false);
              actions.stop();
            }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
              <rect x="2" y="2" width="8" height="8" rx="1.5" />
            </svg>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">{pending ? "Stopping…" : "Interrupt"}</TooltipContent>
      </Tooltip>
    </>
  );
}

/** F10: the history compacts before the next send, or the person keeps it. */
function CompactToggle({ tokens }: { tokens: string }) {
  const { state, actions } = useChatSession();
  const keep = !state.compactNext;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="sm"
            variant="ghost"
            className="tabular-nums aria-pressed:bg-muted"
            aria-pressed={state.compactNext}
            aria-label={`Compact ${tokens} tokens of history before sending`}
            onClick={() => actions.setCompactNext(!state.compactNext)}
          />
        }
      >
        <RiCollapseDiagonalLine data-icon="inline-start" />
        <span className="@max-[480px]/composer:hidden">{keep ? "Keep" : "Compact"}</span>
        <span className="text-muted-foreground">{tokens}</span>
      </TooltipTrigger>
      <TooltipContent side="top">
        <span className="flex flex-col">
          <span>
            {keep ? `Next send keeps all ${tokens} tokens.` : `Next send compacts ${tokens} tokens first.`}
          </span>
          <span>{keep ? "Click to compact first" : "Click to keep full history"}</span>
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

function submitLabel(input: { editing: boolean; compacts: boolean; queuing: boolean; running: boolean }) {
  if (input.editing) return "Update queued message";
  if (input.compacts) return "Compact and send";
  if (input.queuing) return "Queue message";
  if (input.running) return "Steer message";
  return "Submit message";
}

function submitTooltip(input: {
  label: string;
  compactTokens: string | undefined;
  compacts: boolean;
  dispatches: boolean;
  followUp: "steer" | "queue";
}) {
  if (input.compacts) return `Summarize ${input.compactTokens} tokens of history, then send`;
  if (!input.dispatches) return input.label;
  return input.followUp === "steer"
    ? `Click to steer, ${modifierKey()}-click to queue`
    : `Click to queue, ${modifierKey()}-click to steer`;
}

type SubmitAction = "update" | "queue" | "steer" | "submit";

function submitActionOf(input: { editing: boolean; queuing: boolean; running: boolean }): SubmitAction {
  if (input.editing) return "update";
  if (input.queuing) return "queue";
  if (input.running) return "steer";
  return "submit";
}

function SubmitIcon({ action }: { action: SubmitAction }) {
  if (action === "update") return <RiCheckLine />;
  if (action === "queue") return <RiPlayListAddLine />;
  if (action === "steer") return <RiCornerUpRightLine />;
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

/** F1: submit, steer, queue, or update a queued message. Mod-click does the other of steer and queue. */
function SubmitButton({ compactTokens }: { compactTokens: string | undefined }) {
  const { state } = useChatSession();
  const submit = useComposerSubmit();
  const editing = state.queuedEdit !== null;
  const compacts = compactTokens !== undefined && state.compactNext;
  const queuing = state.running && !editing && state.followUp === "queue";
  const sendable = state.draft.trim() !== "" || state.attachments.length > 0;
  const label = submitLabel({ editing, compacts, queuing, running: state.running });
  const tooltip = submitTooltip({
    label,
    compactTokens,
    compacts,
    dispatches: state.running && !editing,
    followUp: state.followUp,
  });
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <Button
          size="icon"
          className="rounded-full transition-transform duration-150 hover:scale-105"
          disabled={!sendable}
          aria-label={label}
          onClick={(event) => submit(event.metaKey || event.ctrlKey)}
        >
          <SubmitIcon action={submitActionOf({ editing, queuing, running: state.running })} />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">{tooltip}</TooltipContent>
    </Tooltip>
  );
}

/** The right end of the footer: Stop alone while a turn runs with an empty draft, else the send. */
export function ComposerPrimaryActions() {
  const { state } = useChatSession();
  const compactTokens = useCompactTokens();
  const sendable = state.draft.trim() !== "" || state.attachments.length > 0;
  if (state.running && !sendable && state.queuedEdit === null) return <StopButton />;
  return (
    <div className="flex items-center gap-2">
      {compactTokens !== undefined && <CompactToggle tokens={compactTokens} />}
      <SubmitButton compactTokens={compactTokens} />
      {state.stopping && <StopButton />}
    </div>
  );
}
