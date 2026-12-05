import {
  WorkflowCatalogKey,
  WorkflowNodeId,
  WorkflowTemplate,
  WorkflowWorkspaceSelection,
} from "@cogwork/contracts";

import { stackedCommandRules } from "./stacked-command-rules";
import type { IssueTrackerApp } from "./workflow-actions-issue";

const readyForAgent = {
  github: { tracker: "GitHub", label: "ready-for-agent" },
  linear: { tracker: "Linear", label: "state:ready-for-agent" },
} as const;

export const stackedImplementTemplate = (system: IssueTrackerApp) => {
  const { tracker, label } = readyForAgent[system];
  return WorkflowTemplate.make({
    id: WorkflowNodeId.make(`${system}-stacked-implement`),
    name: `${tracker} stacked implement`,
    description: `Implement ready ${tracker} issues. The agent publishes each pull request with the publish-pull-request tool.`,
    document: {
      name: `${tracker} stacked implement`,
      workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
      triggers: [
        {
          id: WorkflowNodeId.make("ready-for-agent"),
          entry: WorkflowCatalogKey.make(`${system}.issue-has-label`),
          parameters: [{ id: "label", value: label }],
          filters: [{ entry: WorkflowCatalogKey.make(`${system}.blockers-have-open-pull-requests`) }],
          start: WorkflowNodeId.make("implement"),
        },
      ],
      operations: [
        {
          id: WorkflowNodeId.make("implement"),
          name: "Implement",
          instructionPackage: "stacked-implement-agent",
          instruction: "",
          permissionProfile: "full",
          commands: stackedCommandRules,
          connections: ["github"],
          requires: [],
          model: { harness: null, model: null, options: [] },
          forEach: null,
          questions: [],
          transitions: [
            {
              when: [],
              actions: [
                { entry: WorkflowCatalogKey.make("github.agent-publishes-pull-request"), parameters: [] },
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
