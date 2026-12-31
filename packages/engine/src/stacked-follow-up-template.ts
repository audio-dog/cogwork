import {
  WorkflowCatalogKey,
  WorkflowNodeId,
  WorkflowTemplate,
  WorkflowWorkspaceSelection,
} from "@cogwork/contracts";

import { stackedCommandRules } from "./stacked-command-rules";
import type { IssueTrackerApp } from "./workflow-actions-issue";

const trackerNames = { github: "GitHub", linear: "Linear" } as const;

const followUp = WorkflowNodeId.make("follow-up");

const pullRequestTrigger = (
  id: string,
  entry: string,
  parameters: ReadonlyArray<{ id: string; value: string }>,
) => ({
  id: WorkflowNodeId.make(id),
  entry: WorkflowCatalogKey.make(entry),
  parameters,
  start: followUp,
});

export const pullRequestFollowUpTriggers = [
  pullRequestTrigger("checks-failed", "github.pull-request-checks-failed", []),
  pullRequestTrigger("base-conflict", "github.pull-request-conflicts-with-base", []),
  pullRequestTrigger("review-comment", "github.new-review-comment-from-person", []),
  pullRequestTrigger("bot-finding", "github.new-finding-from-bot", [{ id: "bot", value: "cursor[bot]" }]),
];

export const stackedFollowUpTemplate = (system: IssueTrackerApp) => {
  const tracker = trackerNames[system];
  return WorkflowTemplate.make({
    id: WorkflowNodeId.make(`${system}-stacked-follow-up`),
    name: `${tracker} stacked follow-up`,
    description:
      "Follow up on pull requests in a stack. The agent publishes each push with the publish-pull-request tool. It has the pull request Triggers of the coding pipeline: remove them from your coding pipeline copy, or turn that copy off.",
    document: {
      name: `${tracker} stacked follow-up`,
      workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
      triggers: [
        ...pullRequestFollowUpTriggers,
        pullRequestTrigger("behind-merged", "github.pull-request-behind-merged-pull-request", []),
        pullRequestTrigger("stack-behind-base", "github.pull-request-stack-behind-base", []),
      ],
      operations: [
        {
          id: followUp,
          name: "Follow-up",
          instructionPackage: "stacked-follow-up-agent",
          instruction: "",
          permissionProfile: "full",
          commands: stackedCommandRules,
          connections: ["github"],
          requires: [],
          model: { harness: null, model: null, options: [] },
          forEach: null,
          questions: [
            {
              id: WorkflowNodeId.make("reply"),
              text: "Should this follow-up add a comment?",
              choices: [
                { id: WorkflowNodeId.make("yes"), name: "Yes" },
                { id: WorkflowNodeId.make("no"), name: "No" },
              ],
            },
          ],
          transitions: [
            {
              when: [],
              actions: [
                { entry: WorkflowCatalogKey.make("github.agent-publishes-pull-request"), parameters: [] },
              ],
              handOff: null,
            },
            {
              when: [{ question: WorkflowNodeId.make("reply"), choice: WorkflowNodeId.make("yes") }],
              actions: [
                { entry: WorkflowCatalogKey.make("github.comment-on-this-pull-request"), parameters: [] },
              ],
              handOff: null,
            },
          ],
          hints: [],
        },
      ],
    },
  });
};
