import { Cause, WorkflowCatalogKey, type WorkItemRef } from "@cogwork/contracts";

import { catchUpSince, parameterValue } from "../provider-trigger-source";
import type { TriggerEvent, TriggerSubscription } from "../trigger-source";
import { trustedBotFeedback } from "./feedback";
import type { feedbackOf } from "./pull-request-prose";
import { botAllowlistFrom } from "./source-control-target";

export const reviewCommentKey = WorkflowCatalogKey.make("github.new-review-comment-from-person");
export const botFindingKey = WorkflowCatalogKey.make("github.new-finding-from-bot");

type Feedback = ReturnType<typeof feedbackOf>;

interface PullOccurrences {
  readonly ref: WorkItemRef;
  readonly workspace: TriggerEvent["workspace"];
  readonly subject: TriggerEvent["subject"];
  readonly personFeedback: Feedback;
  readonly feedback: Feedback;
  readonly now: number;
}

export const occurrenceEventsOf =
  ({ ref, workspace, subject, personFeedback, feedback, now }: PullOccurrences) =>
  (subscription: TriggerSubscription): ReadonlyArray<TriggerEvent> => {
    const cutoff = catchUpSince(subscription.parameters, subscription.catchUp?.since ?? now, now);
    if (subscription.entry === reviewCommentKey) {
      return personFeedback
        .filter((comment) => comment.atMillis > cutoff)
        .map(
          (comment) =>
            ({
              key: ref,
              revision: comment.id,
              cause: Cause.cases.Person.make({}),
              atMillis: comment.atMillis,
              entry: reviewCommentKey,
              workspace,
              target: { workflow: subscription.workflow, trigger: subscription.trigger },
              subject,
            }) satisfies TriggerEvent,
        );
    }
    if (subscription.entry !== botFindingKey) return [];
    const bot = parameterValue(subscription.parameters, "bot");
    const allowlist = bot ? botAllowlistFrom([bot]) : new Map();
    return trustedBotFeedback(feedback, allowlist)
      .filter((comment) => comment.atMillis > cutoff)
      .map(
        (comment) =>
          ({
            key: ref,
            revision: comment.id,
            cause: Cause.cases.Unknown.make({}),
            atMillis: comment.atMillis,
            entry: botFindingKey,
            workspace,
            target: { workflow: subscription.workflow, trigger: subscription.trigger },
            parameters: [{ id: "bot", value: bot ?? "" }],
            subject,
          }) satisfies TriggerEvent,
      );
  };
