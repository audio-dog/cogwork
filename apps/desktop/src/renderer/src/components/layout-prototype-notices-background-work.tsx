// PROTOTYPE — throwaway. The background work line and its details dialog of the chat home layout
// prototype (wayfinder ticket #1535), after `ThreadNow.tsx` and `BackgroundWorkDetails.tsx` of
// t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@cogwork/ui/components/dialog";
import { cn } from "@cogwork/ui/lib/utils";
import { RiProgress1Line, RiTerminalLine } from "@remixicon/react";

import { useNoticeChoices } from "../store/layout-prototype-notices";
import { useChatSession } from "./layout-prototype-chat-context";
import { usePrototype } from "./layout-prototype-context";
import { InlineButton } from "./layout-prototype-notices-inline";
import {
  NowLine,
  NowLineActions,
  NowLineDescription,
  NowLineIcon,
  NowLineText,
} from "./layout-prototype-notices-status-lines";
import { type BackgroundWorkItem, backgroundWork } from "./layout-prototype-pending";

/** A subagent keeps the turn from completing; a command does not. */
const holdsCompletion = (items: ReadonlyArray<BackgroundWorkItem>) =>
  items.some((item) => item.kind === "subagent");

function joinWithAnd(parts: ReadonlyArray<string>) {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/** `presentPendingBackgroundWork` of t3code, for more than one task. */
function backgroundWorkTitle(items: ReadonlyArray<BackgroundWorkItem>) {
  const subagents = items.filter((item) => item.kind === "subagent").length;
  const commands = items.length - subagents;
  const groups = joinWithAnd([
    ...(subagents > 0 ? [`${subagents} ${subagents === 1 ? "subagent" : "subagents"}`] : []),
    ...(commands > 0 ? [`${commands} ${commands === 1 ? "command" : "commands"}`] : []),
  ]);
  return holdsCompletion(items) ? `Waiting on ${groups}` : `Running ${groups}`;
}

function BackgroundWorkLabel({ item }: { item: BackgroundWorkItem }) {
  if (item.kind === "subagent") return item.title;
  return <span className="font-mono">{item.command}</span>;
}

/** `BackgroundWorkDetails` of t3code. */
function BackgroundWorkDetails({ items }: { items: ReadonlyArray<BackgroundWorkItem> }) {
  const { meta, actions } = usePrototype();
  const [only] = items.length === 1 ? items : [];
  const repeatsLine = only?.kind === "command";
  return (
    <Dialog>
      <DialogTrigger
        render={<InlineButton className={cn(repeatsLine && "hidden in-data-[text-cut-off]:inline-flex")} />}
      >
        Details
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Background work</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          {items.map((item) => (
            <section key={item.id} className="flex flex-col gap-2 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-medium">{item.kind === "subagent" ? item.title : "Command"}</h3>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {item.kind === "subagent" ? "Waiting" : "Running"}
                </span>
              </div>
              {item.kind === "command" && (
                <div className="rounded-md border border-border bg-muted/20 p-3 font-mono text-xs break-words whitespace-pre-wrap">
                  {item.command}
                </div>
              )}
              {item.kind === "subagent" && (
                <DialogClose
                  render={<Button size="sm" variant="outline" className="self-start" />}
                  onClick={() => {
                    if (meta.threads.some((thread) => thread.id === item.id)) actions.openThread(item.id);
                  }}
                >
                  Open subagent
                </DialogClose>
              )}
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** E4, SA-06: `backgroundWorkNowItem` of t3code. */
export function BackgroundWorkLine() {
  const { state, meta, actions } = useChatSession();
  const { choices, update } = useNoticeChoices(meta.thread.id);
  const items = backgroundWork(state.messages, state.stoppedSubagents).filter(
    (item) => item.kind === "subagent" || !choices.stoppedCommands.includes(item.id),
  );
  if (items.length === 0) return null;
  const [only] = items.length === 1 ? items : [];
  const waiting = holdsCompletion(items);
  const stopAll = () => {
    for (const item of items) if (item.kind === "subagent") actions.stopSubagent(item.id);
    update({
      stoppedCommands: [
        ...choices.stoppedCommands,
        ...items.filter((item) => item.kind === "command").map((item) => item.id),
      ],
    });
  };
  return (
    <NowLine>
      <NowLineIcon>
        {items.every((item) => item.kind === "command") ? <RiTerminalLine /> : <RiProgress1Line />}
      </NowLineIcon>
      <NowLineText>
        {only ? (
          <>
            {waiting ? "Waiting · " : "Running · "}
            <BackgroundWorkLabel item={only} />
          </>
        ) : (
          <>
            {backgroundWorkTitle(items)}
            <NowLineDescription>
              {items.map((item, index) => (
                <span key={item.id}>
                  {index > 0 && ", "}
                  <BackgroundWorkLabel item={item} />
                </span>
              ))}
            </NowLineDescription>
          </>
        )}
      </NowLineText>
      <NowLineActions>
        <BackgroundWorkDetails items={items} />
        <InlineButton disabled={state.running} onClick={stopAll}>
          Stop
        </InlineButton>
      </NowLineActions>
    </NowLine>
  );
}
