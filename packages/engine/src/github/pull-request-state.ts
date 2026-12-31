import { keyOf, WorkItemRef } from "@cogwork/contracts";

import type { RegistryState } from "../projector";
import { providerSubject } from "../provider-trigger-source";
import { ConditionState, type TriggerEvent } from "../trigger-source";
import type { RawPull } from "./client";

export const itemRef = (workspace: RegistryState["workspaces"][number], pull: RawPull): WorkItemRef =>
  WorkItemRef.cases.PullRequest.make(
    { workspace: workspace.config.id, number: pull.number },
    { disableChecks: true },
  );

export const pullLabel = ({ number }: RawPull) => `pull request #${number}`;

export const pullRequestOf = (pull: RawPull) => ({
  author: pull.authorLogin,
  headRef: pull.headRef,
  closingIssueNumbers: pull.closingIssueNumbers,
});

export const stateOf = (
  workspace: RegistryState["workspaces"][number],
  pull: RawPull,
  conditions: ConditionState["conditions"],
) =>
  ConditionState.make({
    key: itemRef(workspace, pull),
    workspace: workspace.config.id,
    conditions,
    filters: [],
    subject: providerSubject(pull.title, pull.url),
    assignees: [],
    pullRequest: pullRequestOf(pull),
  });

interface PullReport {
  readonly state: ConditionState;
  readonly events: ReadonlyArray<TriggerEvent>;
}

interface AddedCondition {
  readonly pull: RawPull;
  readonly condition: ConditionState["conditions"][number];
}

const withAddedCondition = (report: PullReport, added: AddedCondition | undefined) => {
  if (added === undefined) return report;
  const conditions = [...report.state.conditions, added.condition];
  return { ...report, state: ConditionState.make({ ...report.state, conditions }) };
};

export const withStackConditions = (
  workspace: RegistryState["workspaces"][number],
  reports: ReadonlyArray<PullReport>,
  added: ReadonlyArray<AddedCondition>,
) => {
  const addedTo = new Map(added.map((entry) => [keyOf(itemRef(workspace, entry.pull)), entry]));
  const reported = new Set(reports.map(({ state }) => keyOf(state.key)));
  return [
    ...reports.map((report) => withAddedCondition(report, addedTo.get(keyOf(report.state.key)))),
    ...[...addedTo].flatMap(([key, { pull, condition }]) =>
      reported.has(key) ? [] : [{ state: stateOf(workspace, pull, [condition]), events: [] }],
    ),
  ];
};
