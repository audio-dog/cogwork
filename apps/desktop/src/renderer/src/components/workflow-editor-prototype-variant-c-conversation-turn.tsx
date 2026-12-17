// PROTOTYPE — throwaway. The rows of the conversation of variant C of the Workflow editor: a
// message of the person, and a turn of the scripted chat agent, which arrives in steps: a line of
// work, the call of the `workflows` Tool, and the reply (wayfinder ticket #1536). The rows use the
// parts of the chat of the layout prototype. Delete this file with the other
// workflow-editor-prototype files.

import "./layout-prototype-work-log.css";
import { Bubble, BubbleContent } from "@cogwork/ui/components/bubble";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { Message, MessageContent } from "@cogwork/ui/components/message";
import { cn } from "@cogwork/ui/lib/utils";
import { useTimeoutEffect } from "@react-hookz/web";
import { RiEyeLine, RiNodeTree } from "@remixicon/react";

import type { AgentCall, AgentEntry, PersonEntry } from "../store/workflow-editor-prototype-variant-c";
import { ChatMarkdown } from "./layout-prototype-markdown";
import {
  DisclosureChevron,
  focusRing,
  LiveActivity,
  ShimmerText,
  WorkIcon,
  WorkLogLine,
} from "./layout-prototype-work-log-visual-system";
import { useVariantC } from "./workflow-editor-prototype-variant-c-context";

/** Each row of a turn fades in when its step starts. */
const arrives = "motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0";

export function PersonRow({ entry }: { entry: PersonEntry }) {
  return (
    <Message align="end" className={arrives}>
      <MessageContent className="items-end gap-1">
        <Bubble variant="secondary" align="end" className="max-w-[85%]">
          <BubbleContent className="rounded-2xl p-3 whitespace-pre-wrap">
            <h3 className="sr-only">You</h3>
            {entry.text}
          </BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  );
}

const callName = (call: AgentCall) => {
  if (call.kind === "turn") return call.on ? "workflows · turn on" : "workflows · turn off";
  return `workflows · ${call.kind}`;
};

const revisionWords = (call: AgentCall, fromRevision: number) =>
  call.kind === "create" ? `revision ${fromRevision + 1}` : `revision ${fromRevision} → ${fromRevision + 1}`;

/** "workflows · replace  Escalate  revision 1 → 2" */
function CallLabel({ entry, call }: { entry: AgentEntry; call: AgentCall }) {
  return (
    <>
      <span className="font-mono text-xs">{callName(call)}</span>{" "}
      <span className="text-foreground/80">{call.workflowName}</span>
      {entry.fromRevision !== null && (
        <span className="tabular-nums"> {revisionWords(call, entry.fromRevision)}</span>
      )}
    </>
  );
}

const rowClassName = "relative w-full min-w-0 rounded-md px-0.5 py-0.5 text-left";

/** The call that wrote the document. It opens to show the text that the agent sent. */
function TextCallRow({ entry, call }: { entry: AgentEntry; call: Exclude<AgentCall, { kind: "turn" }> }) {
  return (
    <Collapsible className={rowClassName}>
      <CollapsibleTrigger
        className={cn("group/call flex w-full min-w-0 cursor-pointer text-left", focusRing)}
      >
        <WorkLogLine
          icon={<WorkIcon icon={RiNodeTree} />}
          label={<CallLabel entry={entry} call={call} />}
          trailing={<DisclosureChevron group="call" />}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre className="ms-1 mt-0.5 mb-1.5 max-h-72 overflow-auto rounded-md border border-border/70 bg-muted/45 px-2.5 py-1.5 font-mono text-[0.6875rem] leading-relaxed whitespace-pre-wrap text-foreground/90 select-text">
          {call.text}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}

function CallRow({ entry, call }: { entry: AgentEntry; call: AgentCall }) {
  const label = <CallLabel entry={entry} call={call} />;
  if (entry.step === "calling") {
    return (
      <div className={cn(rowClassName, arrives)}>
        <WorkLogLine icon={<WorkIcon icon={RiNodeTree} />} label={<ShimmerText>{label}</ShimmerText>} />
      </div>
    );
  }
  if (call.kind !== "turn") return <TextCallRow entry={entry} call={call} />;
  return (
    <div className={rowClassName}>
      <WorkLogLine icon={<WorkIcon icon={RiNodeTree} />} label={label} />
    </div>
  );
}

function WorkRow({ entry }: { entry: AgentEntry }) {
  if (entry.step === "reading") {
    return (
      <div className={cn(rowClassName, arrives)}>
        <LiveActivity icon={<WorkIcon icon={RiEyeLine} />} label={entry.work} />
      </div>
    );
  }
  return (
    <div className={rowClassName}>
      <WorkLogLine icon={<WorkIcon icon={RiEyeLine} />} label={entry.work} />
    </div>
  );
}

/** One turn of the chat agent, as far as it arrived. */
export function AgentTurn({ entry }: { entry: AgentEntry }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h3 className="sr-only">Chat agent</h3>
      <WorkRow entry={entry} />
      {entry.call !== null && entry.step !== "reading" && <CallRow entry={entry} call={entry.call} />}
      {entry.step === "done" && (
        <div className={cn("px-1 pt-1.5", arrives)}>
          <ChatMarkdown text={entry.reply} />
        </div>
      )}
    </div>
  );
}

const stepMillis = { reading: 750, calling: 1100 } as const;

/**
 * The time of one step of the turn that arrives. It mounts again for each step (the key is the
 * step), so each step has its own time.
 */
export function TurnClock({ step }: { step: keyof typeof stepMillis }) {
  const { actions } = useVariantC();
  useTimeoutEffect(actions.advanceTurn, stepMillis[step]);
  return null;
}
