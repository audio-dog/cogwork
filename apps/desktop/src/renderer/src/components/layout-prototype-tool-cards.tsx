// PROTOTYPE — throwaway. The cards of single tools in the timeline of the chat home layout prototype
// (wayfinder ticket #1535): the plan, the HTML render, the worktree setup, and a message that the
// agent sends before its turn ends. After `ProposedPlanCard.tsx`, `proposedPlan.ts`,
// `HtmlRenderFrame.tsx`, `HtmlRenderDialog.tsx`, `WorktreeSetupCard.tsx` and
// `TimelineAssistantRows.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@cogwork/ui/components/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import { useTimeoutEffect } from "@react-hookz/web";
import {
  RiArrowDownSLine,
  RiArrowRightSLine,
  RiCloseLine,
  RiMacbookLine,
  RiMoreLine,
  RiTerminalBoxLine,
} from "@remixicon/react";

import {
  htmlRenderContentHeightAtom,
  planCopiedAtom,
  planExpandedAtom,
  planSaveOpenAtom,
  planSavingAtom,
} from "../store/layout-prototype-tool-cards";
import { useChatSession } from "./layout-prototype-chat-context";
import type { ToolCall } from "./layout-prototype-chat-tools";
import { usePrototype } from "./layout-prototype-context";
import { ChatMarkdown } from "./layout-prototype-markdown";
import {
  frameHeight,
  HtmlRenderDocument,
  HtmlRenderFullScreen,
} from "./layout-prototype-tool-cards-html-render";
import {
  collapsedPlanPreview,
  displayedPlanMarkdown,
  downloadPlan,
  planFileName,
  planTitle,
  SavePlanDialog,
} from "./layout-prototype-tool-cards-plan";
import {
  CollapsedSummaryRow,
  SetupHeaderRow,
  SetupStages,
} from "./layout-prototype-tool-cards-worktree-setup";

/** C12, PL-02. No Accept or Implement button: t3code has none (D6). */
export function PlanCard({ call }: { call: ToolCall<"plan"> }) {
  const { markdown } = call.input;
  const [expanded, setExpanded] = useAtom(planExpandedAtom(call.id));
  const [copied, setCopied] = useAtom(planCopiedAtom(call.id));
  const [saving] = useAtom(planSavingAtom(call.id));
  const [, setSaveOpen] = useAtom(planSaveOpenAtom(call.id));
  useTimeoutEffect(() => setCopied(false), copied ? 2000 : undefined);

  const title = planTitle(markdown) ?? "Proposed plan";
  const canCollapse = markdown.length > 900 || markdown.split(/\r\n?|\n/).length > 20;
  const collapsed = canCollapse && !expanded;
  const fileName = planFileName(markdown);
  const contents = `${markdown.trimEnd()}\n`;
  const displayed = displayedPlanMarkdown(markdown);

  return (
    <div className="min-w-0 px-1 py-0.5">
      <Card className="rounded-2xl bg-card/70">
        <CardHeader>
          <CardTitle className="flex min-w-0 items-center gap-2 text-sm">
            <Badge variant="secondary">Plan</Badge>
            <h3 className="truncate text-sm font-medium text-foreground">{title}</h3>
          </CardTitle>
          <CardAction>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button aria-label="Plan actions" size="icon-xs" variant="outline" />}
              >
                <RiMoreLine />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto min-w-40">
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={() => {
                      navigator.clipboard.writeText(contents).then(
                        () => setCopied(true),
                        () => setCopied(false),
                      );
                    }}
                  >
                    {copied ? "Copied!" : "Copy to clipboard"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => downloadPlan(fileName, contents)}>
                    Download as markdown
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={saving} onClick={() => setSaveOpen(true)}>
                    Save to workspace
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className={cn("relative", collapsed && "max-h-104 overflow-hidden")}>
            <ChatMarkdown text={collapsed ? collapsedPlanPreview(displayed) : displayed} />
            {collapsed && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-card/95 via-card/80 to-transparent" />
            )}
          </div>
          {canCollapse && (
            <div className="mt-4 flex justify-center">
              <Button size="sm" variant="outline" onClick={() => setExpanded(!expanded)}>
                {expanded ? "Collapse plan" : "Expand plan"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      <SavePlanDialog callId={call.id} fileName={fileName} />
    </div>
  );
}

/** C17, BR-10 */
export function HtmlRenderRow({ call }: { call: ToolCall<"html_render"> }) {
  const { title, html } = call.input;
  const [contentHeight, setContentHeight] = useAtom(htmlRenderContentHeightAtom(`${call.id}:inline`));
  const unavailable = call.failed || html.trim().length === 0;

  return (
    <div className="min-w-0 px-1">
      <div
        className="group/html-render relative box-content overflow-hidden rounded-lg border"
        style={{ height: frameHeight(contentHeight) }}
      >
        {unavailable && (
          <p className="flex size-full items-center justify-center text-xs text-muted-foreground">
            Unable to load {title}
          </p>
        )}
        {!unavailable && !call.streaming && (
          <>
            <HtmlRenderDocument call={call} onContentHeight={setContentHeight} />
            <div className="absolute end-2 top-2 flex gap-1 opacity-0 transition-opacity duration-150 group-hover/html-render:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100">
              <HtmlRenderFullScreen call={call} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * A21, GI-07. No output: the setup runs. "ready" and "script-failed" fold into one line, as t3code
 * folds a setup after the agent starts. "Work locally" and "Cancel" show only while it runs.
 */
export function WorktreeSetupCard({ call }: { call: ToolCall<"worktree_setup"> }) {
  const { actions } = usePrototype();
  const session = useChatSession();
  const { branch, stages, script, outputTail = [] } = call.input;
  const outcome = session.meta.worktreeSetupOf(call)?.outcome;
  const running = outcome === undefined;
  const folded = outcome === "ready" || outcome === "script-failed";
  // The scripts put the setup script stage last.
  const setupStageIndex = script === undefined ? -1 : stages.length - 1;
  const setupStage = stages[setupStageIndex];
  const showTerminal = setupStage !== undefined && setupStage.status !== "pending";

  return (
    <section aria-label="Worktree setup" className="min-w-0 px-1 py-0.5">
      <Collapsible>
        {folded && <CollapsedSummaryRow outcome={outcome} stage={setupStage} />}
        {!folded && (
          <>
            <SetupHeaderRow outcome={outcome} />
            <SetupStages stages={stages} setupStageIndex={setupStageIndex} tail={outputTail} />
          </>
        )}
        <div className="mt-0.5 ml-[calc(--spacing(6)+2px-(--spacing(2)-1px))] flex flex-wrap items-center gap-0.5">
          <CollapsibleTrigger
            render={<Button type="button" size="xs" variant="ghost" className="text-muted-foreground" />}
          >
            <RiArrowRightSLine data-icon="inline-start" className="group-data-panel-open/button:hidden" />
            <RiArrowDownSLine
              data-icon="inline-start"
              className="hidden group-data-panel-open/button:block"
            />
            Details
          </CollapsibleTrigger>
          {showTerminal && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="text-muted-foreground"
              onClick={() => actions.showPanelTab("terminal")}
            >
              <RiTerminalBoxLine data-icon="inline-start" />
              Open terminal
            </Button>
          )}
          {running && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="text-muted-foreground"
              onClick={() => session.actions.workLocally(call.id)}
            >
              <RiMacbookLine data-icon="inline-start" />
              Work locally
            </Button>
          )}
          {running && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="text-muted-foreground"
              onClick={() => session.actions.cancelWorktreeSetup(call.id)}
            >
              <RiCloseLine data-icon="inline-start" />
              Cancel
            </Button>
          )}
        </div>
        <CollapsibleContent>
          <dl className="mt-1 mb-1.5 ml-8 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            <dt className="text-foreground/80">Branch</dt>
            <dd className="min-w-0 truncate font-mono">{branch}</dd>
            {script !== undefined && (
              <>
                <dt className="text-foreground/80">Setup</dt>
                <dd className="truncate font-mono">{script}</dd>
              </>
            )}
          </dl>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}

/**
 * C4, TL-10. Its own row, after `SentMessageTimelineRow` of t3code: the same lane and Markdown as
 * a reply, but no copy button, no timestamp, and no "interrupted" badge under it.
 */
export function SendToUserRow({ call }: { call: ToolCall<"send_to_user"> }) {
  return (
    <div className="min-w-0 px-1 py-0.5">
      <h3 className="sr-only select-none">Cogwork</h3>
      <ChatMarkdown text={call.input.markdown} />
    </div>
  );
}
