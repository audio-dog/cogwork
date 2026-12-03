import {
  WorkflowCatalogKey,
  WorkflowNodeId,
  WorkflowTemplate,
  WorkflowWorkspaceSelection,
} from "@cogwork/contracts";

const nodeId = (id: string) => WorkflowNodeId.make(id);
const catalogKey = (key: string) => WorkflowCatalogKey.make(key);

export const slackReviewTemplate = WorkflowTemplate.make({
  id: nodeId("slack-to-github-review"),
  name: "Slack → Review",
  description: "Review a GitHub pull request when someone asks in Slack.",
  document: {
    name: "Slack → Review",
    workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
    triggers: [
      {
        id: nodeId("slack-mention"),
        entry: catalogKey("slack.i-am-mentioned"),
        parameters: [],
        start: nodeId("classify"),
      },
    ],
    operations: [
      {
        id: nodeId("classify"),
        name: "Classify",
        instructionPackage: null,
        instruction:
          "Decide whether the Slack message asks for a pull request review, asks a question, or needs no action.",
        permissionProfile: "read-only",
        commands: { allow: [], deny: [] },
        connections: [],
        requires: [],
        model: { harness: null, model: null, options: [] },
        forEach: null,
        questions: [
          {
            id: nodeId("ask"),
            text: "What does the Slack message ask for?",
            choices: [
              { id: nodeId("review-request"), name: "Review request" },
              { id: nodeId("question"), name: "Question" },
              { id: nodeId("not-actionable"), name: "Not actionable" },
            ],
          },
        ],
        transitions: [
          {
            when: [{ question: nodeId("ask"), choice: nodeId("review-request") }],
            actions: [
              { entry: catalogKey("slack.add-reaction"), parameters: [{ id: "emoji", value: "eyes" }] },
              { entry: catalogKey("slack.reply-in-thread"), parameters: [] },
            ],
            handOff: nodeId("review"),
          },
          {
            when: [{ question: nodeId("ask"), choice: nodeId("question") }],
            actions: [{ entry: catalogKey("slack.draft-reply-in-slack"), parameters: [] }],
            handOff: null,
          },
          {
            when: [{ question: nodeId("ask"), choice: nodeId("not-actionable") }],
            actions: [{ entry: catalogKey("cogwork.stop"), parameters: [] }],
            handOff: null,
          },
        ],
        hints: [{ field: "reply", text: "Say that you are reviewing the pull request." }],
      },
      {
        id: nodeId("review"),
        name: "Review",
        instructionPackage: null,
        instruction:
          "Read the pull request named in the Slack thread. Review the frozen commit and choose a verdict.",
        permissionProfile: "read-only",
        commands: { allow: [], deny: [] },
        connections: [],
        requires: [],
        model: { harness: null, model: null, options: [] },
        forEach: null,
        questions: [
          {
            id: nodeId("verdict"),
            text: "What is the review verdict?",
            choices: [
              { id: nodeId("approve"), name: "Approve" },
              { id: nodeId("comment"), name: "Comment" },
              { id: nodeId("request-changes"), name: "Request changes" },
              { id: nodeId("cannot-review"), name: "Cannot review" },
            ],
          },
        ],
        transitions: [
          {
            when: [{ question: nodeId("verdict"), choice: nodeId("approve") }],
            actions: [
              { entry: catalogKey("github.post-review"), parameters: [{ id: "event", value: "approve" }] },
              { entry: catalogKey("cogwork.wait-for-approval"), parameters: [] },
              { entry: catalogKey("slack.reply-in-thread"), parameters: [] },
            ],
            handOff: null,
          },
          {
            when: [{ question: nodeId("verdict"), choice: nodeId("comment") }],
            actions: [
              { entry: catalogKey("github.post-review"), parameters: [{ id: "event", value: "comment" }] },
              { entry: catalogKey("slack.reply-in-thread"), parameters: [] },
            ],
            handOff: null,
          },
          {
            when: [{ question: nodeId("verdict"), choice: nodeId("request-changes") }],
            actions: [
              {
                entry: catalogKey("github.post-review"),
                parameters: [{ id: "event", value: "request-changes" }],
              },
              { entry: catalogKey("cogwork.wait-for-approval"), parameters: [] },
              { entry: catalogKey("slack.reply-in-thread"), parameters: [] },
            ],
            handOff: null,
          },
          {
            when: [{ question: nodeId("verdict"), choice: nodeId("cannot-review") }],
            actions: [{ entry: catalogKey("cogwork.hand-to-me"), parameters: [] }],
            handOff: null,
          },
        ],
        hints: [
          { field: "pull_request", text: "Name the pull request from the Slack thread." },
          { field: "reply", text: "Say that you reviewed the pull request." },
        ],
      },
    ],
  },
});
