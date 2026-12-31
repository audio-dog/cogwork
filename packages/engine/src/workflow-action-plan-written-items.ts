import {
  type WorkflowActionArtifact,
  type WorkflowActionPlan,
  WorkflowActionTarget,
  type WorkItemId,
  WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";

import { pullRequestNumberOf } from "./pull-request-publication";
import { TriggerObservation } from "./triggers/trigger-observation";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { executeWorkflowActionPlan } from "./workflow-action-plan";
import { WorkflowArtifactStore } from "./workflow-artifact-store";

const none = (): ReadonlyArray<WorkItemRef> => [];

const issueOf = ({ workspace, issue }: { readonly workspace: WorkspaceId; readonly issue: WorkItemId }) => [
  WorkItemRef.cases.Issue.make({ workspace, id: issue }),
];

const targetItems = WorkflowActionTarget.match({
  Cogwork: none,
  NoWorkspace: none,
  SlackChannel: none,
  SlackMessage: none,
  NewIssue: none,
  NewPullRequest: none,
  CurrentIssue: issueOf,
  ExistingIssue: issueOf,
  CurrentPullRequest: ({ item }) => [item],
  NamedPullRequest: ({ workspace, number }) => [WorkItemRef.cases.PullRequest.make({ workspace, number })],
});

const openedPullRequestOf = (artifact: WorkflowActionArtifact) => {
  const number = pullRequestNumberOf(artifact);
  const isPullRequestNumber = Number.isInteger(number) && number > 0;
  return isPullRequestNumber
    ? [WorkItemRef.cases.PullRequest.make({ workspace: artifact.workspace, number })]
    : [];
};

const artifactItems: Record<
  WorkflowActionArtifact["kind"],
  (artifact: WorkflowActionArtifact) => ReadonlyArray<WorkItemRef>
> = {
  IssueCreated: issueOf,
  PullRequestOpened: openedPullRequestOf,
  PullRequestUpdated: openedPullRequestOf,
};

const readWrittenItems = Effect.fn("WorkflowActionPlan.readWrittenItems")(
  function* (plan: WorkflowActionPlan) {
    const writeKeys = new Set(plan.steps.map(({ writeKey }) => writeKey));
    const created = (yield* (yield* WorkflowArtifactStore).byLineage(plan.lineage.root)).filter(
      ({ origin }) => writeKeys.has(origin.writeKey),
    );
    yield* (yield* TriggerObservation).readNow([
      ...plan.steps.flatMap(({ target }) => targetItems(target)),
      ...created.flatMap((artifact) => artifactItems[artifact.kind](artifact)),
    ]);
  },
  Effect.catch((error) =>
    Effect.logWarning("the items the plan wrote were not read now; the next poll reads them", {
      message: error.message,
    }),
  ),
);

export const executeAndReadWrittenItems = (plan: WorkflowActionPlan, admission: TriggerAdmission) =>
  executeWorkflowActionPlan(plan, admission).pipe(Effect.ensuring(readWrittenItems(plan)));
