import {
  WorkflowCatalogKey,
  WorkflowNodeId,
  WorkflowTemplate,
  WorkflowWorkspaceSelection,
} from "@cogwork/contracts";

import { registeredActionRowsFor } from "./workflow-action-registry";
import type { IssueTrackerApp } from "./workflow-actions-issue";
import type { WorkflowCatalogContribution } from "./workflow-catalog";

const nodeId = (id: string) => WorkflowNodeId.make(id);
const catalogKey = (key: string) => WorkflowCatalogKey.make(key);

const trackerNames = {
  github: "GitHub",
  linear: "Linear",
} as const;

const triageLabels = {
  github: "needs-triage",
  linear: "state:needs-triage",
} as const;

const noCommandRules = { allow: [], deny: [] };

const codingCommandRules = {
  allow: [],
  deny: [
    "*gh pr merge*",
    "*gh pr review*--approve*",
    "*gh pr review* -a*",
    "*gh pr close*",
    "*gh issue close*",
    "*gh repo*",
    "*gh secret*",
    "*gh auth*",
  ],
};

const roleLabel = (system: "github" | "linear", role: string) =>
  system === "github" ? role : `state:${role}`;

const stalenessSweepTemplate = (system: "github" | "linear") => {
  const tracker = trackerNames[system];
  return WorkflowTemplate.make({
    id: nodeId(`${system}-staleness-sweep`),
    name: `${tracker} staleness sweep`,
    description: "Review parked issues and keep, retire, or refresh each one.",
    document: {
      name: `${tracker} staleness sweep`,
      workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
      triggers: [
        {
          id: nodeId("sweep"),
          entry: catalogKey("schedule.sweep"),
          parameters: [
            { id: "hour", value: "9" },
            { id: "minute", value: "0" },
            { id: "zone", value: "UTC" },
            { id: "source", value: "trackers" },
            { id: "state", value: "parked" },
            { id: "idle-days", value: "30" },
          ],
          start: nodeId("judge"),
        },
      ],
      operations: [
        {
          id: nodeId("judge"),
          name: "Judge",
          instructionPackage: null,
          instruction:
            "Review why this issue is parked. Keep it, retire it with a short explanation, or refresh it for triage.",
          permissionProfile: "read-only",
          commands: noCommandRules,
          connections: [],
          requires: [],
          model: { harness: null, model: null, options: [] },
          forEach: null,
          questions: [
            {
              id: nodeId("verdict"),
              text: "What should happen to this issue?",
              choices: [
                { id: nodeId("keep"), name: "Keep" },
                { id: nodeId("retire"), name: "Retire" },
                { id: nodeId("refresh"), name: "Refresh" },
              ],
            },
          ],
          transitions: [
            {
              when: [{ question: nodeId("verdict"), choice: nodeId("keep") }],
              actions: [{ entry: catalogKey("cogwork.stop"), parameters: [] }],
              handOff: null,
            },
            {
              when: [{ question: nodeId("verdict"), choice: nodeId("retire") }],
              actions: [
                { entry: catalogKey("cogwork.wait-for-approval"), parameters: [] },
                { entry: catalogKey(`${system}.comment-this-item`), parameters: [] },
                { entry: catalogKey(`${system}.close-this-issue`), parameters: [] },
              ],
              handOff: null,
            },
            {
              when: [{ question: nodeId("verdict"), choice: nodeId("refresh") }],
              actions: [
                {
                  entry: catalogKey(`${system}.add-label`),
                  parameters: [{ id: "label", value: triageLabels[system] }],
                },
              ],
              handOff: null,
            },
          ],
          hints: [
            { field: "approval_request", text: "Summarize the proposed retirement for approval." },
            { field: "comment", text: "Explain briefly why this issue is being retired." },
          ],
        },
      ],
    },
  });
};

const granolaIssueTemplate = (system: "github" | "linear") => {
  const tracker = trackerNames[system];
  return WorkflowTemplate.make({
    id: nodeId(`granola-to-${system}-issue`),
    name: `Granola → ${tracker} Issue`,
    description: `Turn commitments from a completed Granola note into ${tracker} issues or comments.`,
    document: {
      name: `Granola → ${tracker} Issue`,
      workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
      triggers: [
        {
          id: nodeId("note-generated"),
          entry: catalogKey("granola.note-generated"),
          parameters: [],
          start: nodeId("extract"),
        },
      ],
      operations: [
        {
          id: nodeId("extract"),
          name: "Extract",
          instructionPackage: null,
          instruction:
            "Extract every concrete commitment from the note. For each commitment, find related issues and decide whether it is new, duplicate, or related.",
          permissionProfile: "read-only",
          commands: noCommandRules,
          connections: [],
          requires: [],
          model: { harness: null, model: null, options: [] },
          forEach: "commitment",
          questions: [
            {
              id: nodeId("match"),
              text: "How does this commitment relate to an existing issue?",
              choices: [
                { id: nodeId("new"), name: "New" },
                { id: nodeId("duplicate"), name: "Duplicate" },
                { id: nodeId("related"), name: "Related" },
              ],
            },
          ],
          transitions: [
            {
              when: [{ question: nodeId("match"), choice: nodeId("new") }],
              actions: [
                {
                  entry: catalogKey(`${system}.create-issue`),
                  parameters: [{ id: "label", value: triageLabels[system] }],
                },
              ],
              handOff: null,
            },
            {
              when: [{ question: nodeId("match"), choice: nodeId("duplicate") }],
              actions: [{ entry: catalogKey(`${system}.comment-issue`), parameters: [] }],
              handOff: null,
            },
            {
              when: [{ question: nodeId("match"), choice: nodeId("related") }],
              actions: [{ entry: catalogKey(`${system}.comment-issue`), parameters: [] }],
              handOff: null,
            },
          ],
          hints: [],
        },
      ],
    },
  });
};

const codingPipelineTemplate = (system: "github" | "linear") => {
  const tracker = trackerNames[system];
  const issueTrigger = `${system}.issue-has-label`;
  const issueCommentTrigger = `${system}.new-comment-from-person`;
  const trackerAction = (id: string) => catalogKey(`${system}.${id}`);
  const labelAction = (role: string) => ({
    entry: trackerAction("add-label"),
    parameters: [{ id: "label", value: roleLabel(system, role) }],
  });
  const commentAction = { entry: trackerAction("comment-this-item"), parameters: [] };
  const removeTriageLabel = {
    entry: trackerAction("remove-label"),
    parameters: [{ id: "label", value: roleLabel(system, "needs-triage") }],
  };
  const triageTransition = (
    role: string,
    trailingActions: ReadonlyArray<{
      readonly entry: WorkflowCatalogKey;
      readonly parameters: ReadonlyArray<never>;
    }>,
  ) => ({
    when: [{ question: nodeId("role"), choice: nodeId(role) }],
    actions: [commentAction, labelAction(role), removeTriageLabel, ...trailingActions],
    handOff: null,
  });
  const handToMe = { entry: catalogKey("cogwork.hand-to-me"), parameters: [] };
  return WorkflowTemplate.make({
    id: nodeId(`${system}-coding-pipeline`),
    name: `${tracker} coding pipeline`,
    description: `Triage ${tracker} issues, implement ready work, and follow up on pull requests.`,
    document: {
      name: `${tracker} coding pipeline`,
      workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
      triggers: [
        {
          id: nodeId("needs-triage"),
          entry: catalogKey(issueTrigger),
          parameters: [{ id: "label", value: roleLabel(system, "needs-triage") }],
          start: nodeId("triage"),
        },
        {
          id: nodeId("ready-for-agent"),
          entry: catalogKey(issueTrigger),
          parameters: [{ id: "label", value: roleLabel(system, "ready-for-agent") }],
          filters: [{ entry: catalogKey(`${system}.issue-not-blocked`) }],
          start: nodeId("implement"),
        },
        {
          id: nodeId("needs-info-comment"),
          entry: catalogKey(issueCommentTrigger),
          parameters: [{ id: "label", value: roleLabel(system, "needs-info") }],
          start: nodeId("triage"),
        },
        {
          id: nodeId("checks-failed"),
          entry: catalogKey("github.pull-request-checks-failed"),
          parameters: [],
          start: nodeId("follow-up"),
        },
        {
          id: nodeId("base-conflict"),
          entry: catalogKey("github.pull-request-conflicts-with-base"),
          parameters: [],
          start: nodeId("follow-up"),
        },
        {
          id: nodeId("review-comment"),
          entry: catalogKey("github.new-review-comment-from-person"),
          parameters: [],
          start: nodeId("follow-up"),
        },
        {
          id: nodeId("bot-finding"),
          entry: catalogKey("github.new-finding-from-bot"),
          parameters: [{ id: "bot", value: "cursor[bot]" }],
          start: nodeId("follow-up"),
        },
      ],
      operations: [
        {
          id: nodeId("triage"),
          name: "Triage",
          instructionPackage: "triage-agent",
          instruction: "",
          permissionProfile: "read-only",
          commands: noCommandRules,
          connections: [],
          requires: [],
          model: { harness: null, model: null, options: [] },
          forEach: null,
          questions: [
            {
              id: nodeId("role"),
              text: "What should happen next?",
              choices: [
                { id: nodeId("ready-for-agent"), name: "Ready for agent" },
                { id: nodeId("needs-info"), name: "Needs info" },
                { id: nodeId("ready-for-human"), name: "Ready for human" },
                { id: nodeId("wontfix"), name: "Won't fix" },
              ],
            },
          ],
          transitions: [
            triageTransition("ready-for-agent", []),
            triageTransition("needs-info", [handToMe]),
            triageTransition("ready-for-human", [handToMe]),
            triageTransition("wontfix", [{ entry: trackerAction("close-this-issue"), parameters: [] }]),
          ],
          hints: [],
        },
        {
          id: nodeId("implement"),
          name: "Implement",
          instructionPackage: "implement-agent",
          instruction: "",
          permissionProfile: "full",
          commands: codingCommandRules,
          connections: ["github"],
          requires: [],
          model: { harness: null, model: null, options: [] },
          forEach: null,
          questions: [
            {
              id: nodeId("remaining-work"),
              text: "Does work remain that this pull request does not do?",
              choices: [
                { id: nodeId("none"), name: "None" },
                { id: nodeId("follow-up-ticket"), name: "File a follow-up ticket" },
              ],
            },
          ],
          transitions: [
            {
              when: [],
              actions: [{ entry: catalogKey("github.open-pull-request"), parameters: [] }],
              handOff: null,
            },
            {
              when: [{ question: nodeId("remaining-work"), choice: nodeId("follow-up-ticket") }],
              actions: [
                {
                  entry: trackerAction("create-issue"),
                  parameters: [{ id: "label", value: roleLabel(system, "needs-triage") }],
                },
              ],
              handOff: null,
            },
          ],
          hints: [
            { field: "issue_title", text: "Name the remaining work, not this work item." },
            {
              field: "issue_body",
              text: "Link this work item, state the remaining work and why this pull request does not do it.",
            },
          ],
        },
        {
          id: nodeId("follow-up"),
          name: "Follow-up",
          instructionPackage: "follow-up-agent",
          instruction: "",
          permissionProfile: "full",
          commands: codingCommandRules,
          connections: ["github"],
          requires: [],
          model: { harness: null, model: null, options: [] },
          forEach: null,
          questions: [
            {
              id: nodeId("reply"),
              text: "Should this follow-up add a comment?",
              choices: [
                { id: nodeId("yes"), name: "Yes" },
                { id: nodeId("no"), name: "No" },
              ],
            },
          ],
          transitions: [
            {
              when: [],
              actions: [{ entry: catalogKey("github.push-to-this-pull-request"), parameters: [] }],
              handOff: null,
            },
            {
              when: [{ question: nodeId("reply"), choice: nodeId("yes") }],
              actions: [{ entry: catalogKey("github.comment-on-this-pull-request"), parameters: [] }],
              handOff: null,
            },
          ],
          hints: [],
        },
      ],
    },
  });
};

export const issueTrackerWorkflowCatalogContribution = (system: IssueTrackerApp) =>
  ({
    entries: registeredActionRowsFor(system),
    templates: [granolaIssueTemplate(system), stalenessSweepTemplate(system), codingPipelineTemplate(system)],
  }) satisfies WorkflowCatalogContribution;
