// PROTOTYPE — throwaway. The requests from the agent in the chat home layout prototype (wayfinder
// ticket #1535): approvals, questions, secrets and sign-ins. After `TimelinePendingApprovalRow.tsx`,
// `ComposerPendingApprovalActions.tsx`, `ApprovalText.tsx`, `PushHooksApprovalDetails.tsx`,
// `ComposerPendingUserInputPanel.tsx`, `ComposerBanner.tsx`, `ChildThreadApprovals.tsx`,
// `SecretRequestCard.tsx` and `McpSignInCard.tsx` of t3code. The question panel composes the shadcn
// Questionnaire inside the drawer of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { RiCheckLine, RiPlugLine, RiQuestionLine, RiShieldLine, RiSubtractLine } from "@remixicon/react";

import { useNow } from "../features/use-now";
import { useChatSession } from "./layout-prototype-chat-context";
import type { ToolCall } from "./layout-prototype-chat-tools";
import { pendingQuestions } from "./layout-prototype-pending";
import {
  ApprovalActions,
  ApprovalLabel,
  ChildApproval,
  PushHooksDetails,
  WhyAsked,
  approvalPresentation,
  decisionLabel,
  isChildApproval,
} from "./layout-prototype-requests-approvals";
import { QuestionDrawer } from "./layout-prototype-requests-question-drawer";
import { QuietRow, RequestRow } from "./layout-prototype-requests-row";
import { PendingSecretRequest } from "./layout-prototype-requests-secret";

// ---------------------------------------------------------------------------------------------
// D1, D2, D6, AQ-07: approvals
// ---------------------------------------------------------------------------------------------

const typingGuardMs = 1500;

/**
 * D7, `composerTypingGuard.ts` of t3code: a request that arrives while the person types waits until
 * they stop for 1.5 s, so that a keystroke does not answer it by accident.
 */
function useHeldWhileTyping(callId: string) {
  const { state } = useChatSession();
  const now = useNow(250);
  const lastMessage = state.messages.at(-1);
  const arrivedNow =
    state.running &&
    lastMessage?.role === "assistant" &&
    lastMessage.parts.some((part) => part.type === "tool-call" && part.id === callId);
  return arrivedNow && state.draft.trim() !== "" && now - state.draftChangedAt < typingGuardMs;
}

/** D1: an approval in the work log. It waits for the person, or it shows their decision. */
export function ApprovalRow({ call }: { call: ToolCall<"request_approval"> }) {
  const { actions, meta } = useChatSession();
  const held = useHeldWhileTyping(call.id);
  const { input } = call;
  const presentation = approvalPresentation[input.kind];
  const Icon = presentation.icon;
  const answer = meta.approvalOf(call);
  if (!answer && held) return null;
  if (answer) {
    return (
      <QuietRow icon={<Icon aria-hidden className="size-4 text-muted-foreground" />}>
        {presentation.label} · {decisionLabel[answer.decision]}
      </QuietRow>
    );
  }
  return (
    <RequestRow
      aria-label={presentation.label}
      data-v2-item-type="approval_request"
      icon={<Icon aria-hidden className="size-4 text-muted-foreground" />}
      label={<ApprovalLabel input={input} presentation={presentation} />}
    >
      <div className="ms-7.5 flex min-w-0 flex-col gap-1 pb-1 text-xs">
        {input.pushHooks && <PushHooksDetails pushHooks={input.pushHooks} />}
        {input.appName && <span className="wrap-anywhere text-muted-foreground">{input.appName}</span>}
        {input.reason && (
          <span className="wrap-anywhere text-muted-foreground select-text">{input.reason}</span>
        )}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {input.providerGone ? (
            <span className="text-warning-foreground">
              Provider process is gone. Interrupt or restart the run to respond.
            </span>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 text-warning-foreground">
                <RiShieldLine aria-hidden className="size-3 shrink-0" />
                Waiting for approval
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <ApprovalActions onDecide={(decision) => actions.decideApproval(call.id, decision)} />
              </div>
            </>
          )}
          {input.why && <WhyAsked why={input.why} />}
        </div>
      </div>
    </RequestRow>
  );
}

// ---------------------------------------------------------------------------------------------
// D4: the approvals of subagents
// ---------------------------------------------------------------------------------------------

/** D4: the approvals of subagents, above the composer. */
export function ChildApprovals() {
  const { state } = useChatSession();
  const approvals = state.notices.filter(isChildApproval);
  if (approvals.length === 0) return null;
  return (
    <div className="flex max-h-80 flex-col gap-2 overflow-auto">
      {approvals.map((notice) => (
        <ChildApproval key={notice.childId} notice={notice} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// D5, AQ-04: questions
// ---------------------------------------------------------------------------------------------

/** D5: the first question request that waits for the person, in a drawer above the composer. */
export function QuestionPanel() {
  const { state, meta } = useChatSession();
  const request = pendingQuestions(state.messages, meta)[0];
  if (!request || request.streaming) return null;
  return <HeldQuestionDrawer request={request} />;
}

function HeldQuestionDrawer({ request }: { request: ToolCall<"ask_user"> }) {
  const held = useHeldWhileTyping(request.id);
  if (held) return null;
  return <QuestionDrawer key={request.id} request={request} />;
}

const answerSummary = (
  call: ToolCall<"ask_user">,
  answers: Readonly<Record<string, ReadonlyArray<string>>>,
) =>
  call.input.questions
    .map((question) => `${question.header}: ${(answers[question.id] ?? []).join(", ")}`)
    .join(" · ");

/** D5: a question request in the timeline. The panel shows it while it waits. */
export function QuestionRow({ call }: { call: ToolCall<"ask_user"> }) {
  const { meta } = useChatSession();
  const response = meta.questionResponseOf(call);
  if (!response) return null;
  const icon = <RiQuestionLine aria-hidden className="size-4 text-muted-foreground" />;
  if (response.dismissed) return <QuietRow icon={icon}>Question dismissed</QuietRow>;
  return <QuietRow icon={icon}>Answered questions · {answerSummary(call, response.answers)}</QuietRow>;
}

// ---------------------------------------------------------------------------------------------
// D8, SE-01: secrets
// ---------------------------------------------------------------------------------------------

const secretOutcomeLabel = { saved: "Saved securely and kept private", declined: "Declined" } as const;

/** D8: a secret that the agent asks for. Once answered, it settles into a row with the outcome. */
export function SecretRequestRow({ call }: { call: ToolCall<"request_secret"> }) {
  const { meta } = useChatSession();
  const response = meta.secretResponseOf(call);
  if (!response) return <PendingSecretRequest call={call} />;
  const icon =
    response.outcome === "saved" ? (
      <RiCheckLine aria-hidden className="size-3.5 text-muted-foreground" />
    ) : (
      <RiSubtractLine aria-hidden className="size-3.5 text-muted-foreground" />
    );
  return (
    <QuietRow icon={icon}>
      {call.input.label} · {secretOutcomeLabel[response.outcome]}
    </QuietRow>
  );
}

// ---------------------------------------------------------------------------------------------
// D9, AQ-09: MCP sign-in
// ---------------------------------------------------------------------------------------------

/** D9: the sign-in that a server needs. Once signed in, it settles into a quiet row. */
export function McpSignInRow({ call }: { call: ToolCall<"mcp_sign_in"> }) {
  const { actions, meta } = useChatSession();
  const { server } = call.input;
  if (meta.mcpSignInOf(call)?.signedIn) {
    return (
      <QuietRow icon={<RiPlugLine aria-hidden className="size-4 text-muted-foreground" />}>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">Signed in to {server}</span>
          <RiCheckLine aria-hidden className="size-3.5 shrink-0 text-success-foreground" />
        </span>
      </QuietRow>
    );
  }
  return (
    <div
      data-v2-item-type="system_notice"
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/60 bg-card p-4"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-background">
          <RiPlugLine aria-hidden className="size-5 text-muted-foreground" />
        </span>
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">Sign in to {server}</p>
        <Button type="button" size="xs" className="shrink-0" onClick={() => actions.signInToMcp(call.id)}>
          Sign in
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        The agent needs this sign-in to use the server. You'll finish it in your browser.
      </p>
    </div>
  );
}
