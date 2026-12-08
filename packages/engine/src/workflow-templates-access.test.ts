import { RunPlanSandbox, type WorkflowTemplate } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { CredentialStore } from "./credential-store";
import { resolveRunAccess } from "./run-access";
import { stackedCommandRules } from "./stacked-command-rules";
import { gateDecision } from "./tools/policy";
import { temporaryStore, withWorkflows } from "./workflow-fixtures";

const operationPolicy = (templates: ReadonlyArray<WorkflowTemplate>, template: string, operation: string) => {
  const found = templates
    .find(({ id }) => id === template)
    ?.document.operations.find(({ id }) => id === operation);
  if (!found) return Effect.die(`no template Operation ${template}/${operation}`);
  return resolveRunAccess(
    RunPlanSandbox.make({
      workspace: null,
      policy: found.permissionProfile,
      commands: found.commands,
      connections: [],
    }),
    null,
  ).pipe(
    Effect.map(({ policy }) => policy),
    Effect.provide(Layer.mock(CredentialStore, {})),
  );
};

layer(NodeServices.layer)((it) => {
  it.effect("grants coding and stacked Operations the GitHub Connection and their deny lists", () =>
    Effect.gen(function* () {
      const storePath = yield* temporaryStore();
      const templates = yield* withWorkflows(storePath, ({ templates }) => templates);
      const none = { commands: { allow: [], deny: [] }, connections: [] };
      const coding = {
        commands: {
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
        },
        connections: ["github"],
      } as const;
      const stacked = { commands: stackedCommandRules, connections: ["github"] } as const;

      assert.deepStrictEqual(
        Object.fromEntries(
          templates.flatMap(({ id, document }) =>
            document.operations.map(({ id: operation, commands, connections }) => [
              `${id}/${operation}`,
              { commands, connections },
            ]),
          ),
        ),
        {
          "granola-to-github-issue/extract": none,
          "github-staleness-sweep/judge": none,
          "github-coding-pipeline/triage": none,
          "github-coding-pipeline/implement": coding,
          "github-coding-pipeline/follow-up": coding,
          "github-stacked-implement/implement": stacked,
          "github-stacked-follow-up/follow-up": stacked,
          "granola-to-linear-issue/extract": none,
          "linear-staleness-sweep/judge": none,
          "linear-coding-pipeline/triage": none,
          "linear-coding-pipeline/implement": coding,
          "linear-coding-pipeline/follow-up": coding,
          "linear-stacked-implement/implement": stacked,
          "linear-stacked-follow-up/follow-up": stacked,
          "slack-to-github-review/classify": none,
          "slack-to-github-review/review": none,
        },
      );
      const decisions = [
        ["gh pr merge 12 --squash", "deny"],
        ["git push && gh pr merge 12", "deny"],
        ["gh pr review 12 --approve", "deny"],
        ["gh pr review 12 -a", "deny"],
        ["gh pr close 12", "deny"],
        ["gh issue close 7 --reason completed", "deny"],
        ["gh repo delete audio-dog/cogwork", "deny"],
        ["gh secret set TOKEN", "deny"],
        ["GH_TOKEN=x gh auth token", "deny"],
        ["true & gh pr merge 12", "deny"],
        ["echo | gh pr merge 12", "deny"],
        ["(gh pr merge 12)", "deny"],
        ["! gh pr merge 12", "deny"],
        ["FOO=1 gh pr merge 12", "deny"],
        ["if true; then gh pr merge 12; fi", "deny"],
        ["true & git push origin b", "deny"],
        ["gh pr review 12 --comment -b 'Fixed.'", "allow"],
        ["gh pr view 12 --json mergeable", "allow"],
      ] as const;
      const codingPolicy = yield* operationPolicy(templates, "github-coding-pipeline", "implement");
      assert.deepStrictEqual(
        decisions.map(([command]) => gateDecision(codingPolicy, "bash", command)),
        decisions.map(([, decision]) => decision),
      );
      const stackedDecisions = [
        ["git push", "deny"],
        ["git push origin 1452-stacked", "deny"],
        ["pnpm test && git push", "deny"],
        ["cd repo; git push --force-with-lease", "deny"],
        ["git commit -m 'feat: x'", "allow"],
        ["gh pr comment 12 -b 'Fixed.'", "allow"],
        ["gh pr edit 12 --base 1452-stacked", "allow"],
        ["gh api -X PATCH repos/audio-dog/cogwork/pulls/12 -f base=1452-stacked", "allow"],
        ["gh pr reopen 12", "allow"],
        ["gh api -X PATCH repos/audio-dog/cogwork/pulls/12 -f state=open", "allow"],
        ["gh api -X POST repos/audio-dog/cogwork/stacks/3/add -F 'pull_requests[]=12'", "allow"],
        ["gh api 'repos/audio-dog/cogwork/stacks?pull_request=11'", "allow"],
        [
          "gh api repos/audio-dog/cogwork/commits/4f2a9c1/pulls --jq '.[] | select(.merged_at) | .number'",
          "allow",
        ],
        [
          'gh api graphql -f query=\'query { repository(owner: "audio-dog", name: "cogwork") { pullRequest(number: 12) { timelineItems(last: 1, itemTypes: [HEAD_REF_FORCE_PUSHED_EVENT]) { nodes { ... on HeadRefForcePushedEvent { beforeCommit { oid } } } } } } }\'',
          "allow",
        ],
        ["gh api -X PUT repos/audio-dog/cogwork/pulls/12/merge", "deny"],
        [
          "gh api graphql -f query='mutation { mergePullRequest(input: {pullRequestId: $id}) { clientMutationId } }'",
          "deny",
        ],
        [
          "gh api graphql -f query='mutation { enablePullRequestAutoMerge(input: {pullRequestId: $id}) { clientMutationId } }'",
          "deny",
        ],
        [
          "gh api graphql -f query='mutation { enqueuePullRequest(input: {pullRequestId: $id}) { clientMutationId } }'",
          "deny",
        ],
        ["gh api repos/audio-dog/cogwork/pulls/12/reviews -f event=APPROVE", "deny"],
        ["gh api -X PATCH repos/audio-dog/cogwork/pulls/12 -f state=closed", "deny"],
        [
          "gh api graphql -f query='mutation { closePullRequest(input: {pullRequestId: $id}) { clientMutationId } }'",
          "deny",
        ],
        [
          "gh api graphql -f query='mutation { updatePullRequest(input: {pullRequestId: $id, state: CLOSED}) { clientMutationId } }'",
          "deny",
        ],
        ["gh api -X DELETE repos/audio-dog/cogwork/git/refs/heads/1452-stacked", "deny"],
        [
          "gh api graphql -f query='mutation { deleteRef(input: {refId: $id}) { clientMutationId } }'",
          "deny",
        ],
        ["gh api -X POST repos/audio-dog/cogwork/stacks/3/unstack", "deny"],
        ["gh stack unstack", "deny"],
        ["gh api -X PATCH repos/audio-dog/cogwork/git/refs/heads/1452-stacked -F force=true", "deny"],
        [
          "gh api repos/audio-dog/cogwork/git/refs/heads/1452-stacked -X PATCH -F sha=abc -F force=true",
          "deny",
        ],
        ["gh api --method PATCH repos/audio-dog/cogwork/git/refs/heads/1452-stacked", "deny"],
        ["gh api -X PATCH -F force=true repos/audio-dog/cogwork/git/refs/heads/1452-stacked", "deny"],
        ["gh api repos/audio-dog/cogwork/git/refs -f ref=refs/heads/1452-stacked -f sha=abc", "deny"],
        ["gh api repos/audio-dog/cogwork/git/refs/heads/1452-stacked --input body.json", "deny"],
        ["gh api repos/audio-dog/cogwork/git/refs/heads/1452-stacked --field sha=abc", "deny"],
        ["gh api repos/audio-dog/cogwork/git/refs/heads/1452-stacked --raw-field sha=abc", "deny"],
        [
          'gh api graphql -f query=\'mutation{updateRef(input:{refId:"x",oid:"y",force:true}){clientMutationId}}\'',
          "deny",
        ],
        [
          'gh api graphql -f query=\'mutation{createRef(input:{repositoryId:"x",name:"refs/heads/b",oid:"y"}){clientMutationId}}\'',
          "deny",
        ],
        ["gh api repos/audio-dog/cogwork/git/refs/heads/1452-stacked", "allow"],
        ["gh api repos/audio-dog/cogwork/git/refs/heads/my-feature-fix --jq .object.sha", "allow"],
      ] as const;
      const stackedPolicy = yield* operationPolicy(templates, "github-stacked-implement", "implement");
      assert.deepStrictEqual(
        stackedDecisions.map(([command]) => gateDecision(stackedPolicy, "bash", command)),
        stackedDecisions.map(([, decision]) => decision),
      );
    }),
  );
});
