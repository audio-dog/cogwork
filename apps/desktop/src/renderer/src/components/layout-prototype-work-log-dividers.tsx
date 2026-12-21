// PROTOTYPE — throwaway. The lines across the timeline of the chat home layout prototype (wayfinder
// ticket #1535): compaction and the lifecycle lines, after `TimelineSystemDivider.tsx`,
// `V2LifecycleRow.tsx` and `TimelineV2EventRow.tsx` of t3code, with the labels of
// `contextCompactionLabel` and `trim` of `usageFormat.ts` of its client runtime.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Marker, MarkerContent } from "@cogwork/ui/components/marker";
import {
  RiArrowLeftRightLine,
  RiArrowRightLine,
  RiCollapseDiagonalLine,
  RiEraserLine,
  RiStopCircleLine,
} from "@remixicon/react";

import { useChatSession } from "./layout-prototype-chat-context";
import type { LifecycleKind, ToolCall } from "./layout-prototype-chat-tools";
import { ActivityShimmerOverlay } from "./layout-prototype-work-log-visual-system";

// ---------------------------------------------------------------------------------------------
// A13: compaction
// ---------------------------------------------------------------------------------------------

function tokenDigits(abs: number) {
  if (abs >= 100) return 0;
  if (abs >= 10) return 1;
  return 2;
}

/** `trim` of t3code's `usageFormat.ts`. */
const trimTokens = (value: number) => value.toFixed(tokenDigits(Math.abs(value))).replace(/\.0+$/, "");

const tokenSuffixes = ["K", "M", "B", "T"];

/** The unit is chosen after rounding, so 999,999 reads 1M rather than 1000K. */
function scaleTokens(scaled: number, unit: number): string {
  if (Math.abs(Number(trimTokens(scaled))) >= 1e3 && unit < tokenSuffixes.length - 1) {
    return scaleTokens(scaled / 1e3, unit + 1);
  }
  return `${trimTokens(scaled)}${tokenSuffixes[unit]}`;
}

/** `formatTokens` of t3code: 182000 is "182K". */
function formatTokens(value: number) {
  if (Math.abs(Math.round(value)) < 1e3) return Math.round(value).toLocaleString("en-US");
  return scaleTokens(value / 1e3, 0);
}

/** A13, TC-12: a line across the timeline: "Compacting context", then the token counts. */
export function CompactionRow({ call }: { call: ToolCall<"compaction"> }) {
  const { output } = call;
  const before = formatTokens(call.input.beforeTokens);
  const after = output === undefined ? "" : formatTokens(output.afterTokens);
  const label = output === undefined ? "Compacting context" : `Context compacted ${before} → ${after} tokens`;
  const content = (
    <span className="flex min-w-0 items-center gap-1.5">
      <RiCollapseDiagonalLine aria-hidden className="size-3" />
      {output === undefined ? (
        label
      ) : (
        <>
          Context compacted {before}
          <RiArrowRightLine aria-hidden className="size-3" />
          {after} tokens
        </>
      )}
    </span>
  );
  return (
    <Marker variant="separator" className="gap-3 py-1 text-xs">
      <MarkerContent className="relative min-w-0 overflow-hidden">
        {content}
        {output === undefined && <ActivityShimmerOverlay>{content}</ActivityShimmerOverlay>}
      </MarkerContent>
    </Marker>
  );
}

// ---------------------------------------------------------------------------------------------
// A14: lifecycle lines
// ---------------------------------------------------------------------------------------------

const lifecycleIconClassName = "size-3 shrink-0 self-center";

/** The icons of `V2LifecycleRow` of t3code. A model switch has none. */
function LifecycleIcon({ kind }: { kind: LifecycleKind }) {
  switch (kind) {
    case "interrupted":
      return <RiStopCircleLine aria-hidden className={lifecycleIconClassName} />;
    case "harness-switch":
      return <RiArrowLeftRightLine aria-hidden className={lifecycleIconClassName} />;
    case "session-restarted":
      return <RiEraserLine aria-hidden className={lifecycleIconClassName} />;
    case "model-switch":
      return null;
  }
}

/** A14, TL-7: `TimelineSystemDivider` of t3code, with "Retry" below an interrupted run. */
export function LifecycleRow({ call }: { call: ToolCall<"lifecycle"> }) {
  const { actions } = useChatSession();
  const { input } = call;
  return (
    <div className="flex min-w-0 flex-col">
      <Marker variant="separator" className="gap-2 py-2 text-[0.6875rem]">
        <MarkerContent className="min-w-0 rounded-full px-2 py-1 text-center">
          <span className="inline-flex shrink-0 items-baseline gap-1.5 align-baseline font-medium whitespace-nowrap">
            <LifecycleIcon kind={input.kind} />
            {input.text}
          </span>
          {input.detail !== undefined && (
            <span className="ml-1.5 min-w-0 wrap-anywhere whitespace-pre-wrap opacity-70">
              {"·\u00a0"}
              {input.detail}
            </span>
          )}
        </MarkerContent>
      </Marker>
      {input.retry === true && (
        <div className="flex justify-center pb-2">
          <Button size="xs" variant="outline" onClick={actions.retry}>
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}
