import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { temporaryStore, withWorkflows } from "./workflow-fixtures";

layer(NodeServices.layer)((it) => {
  it.effect(
    "ships Stacked follow-up with the pull request Triggers, behind a merged pull request and a stack behind its base among them, and the publish Transition in place of the push",
    () =>
      Effect.gen(function* () {
        const storePath = yield* temporaryStore();
        const templates = yield* withWorkflows(storePath, ({ templates }) => templates);
        const followUp = {
          triggers: [
            { entry: "github.pull-request-checks-failed", parameters: [], start: "follow-up" },
            { entry: "github.pull-request-conflicts-with-base", parameters: [], start: "follow-up" },
            { entry: "github.new-review-comment-from-person", parameters: [], start: "follow-up" },
            { entry: "github.new-finding-from-bot", parameters: ["bot:cursor[bot]"], start: "follow-up" },
            { entry: "github.pull-request-behind-merged-pull-request", parameters: [], start: "follow-up" },
            { entry: "github.pull-request-stack-behind-base", parameters: [], start: "follow-up" },
          ],
          operations: [
            {
              id: "follow-up",
              instructionPackage: "stacked-follow-up-agent",
              permissionProfile: "full",
              choices: ["yes", "no"],
              routes: [
                { when: [], actions: ["github.agent-publishes-pull-request"], handOff: null },
                { when: ["reply:yes"], actions: ["github.comment-on-this-pull-request"], handOff: null },
              ],
            },
          ],
        };

        assert.deepStrictEqual(
          templates
            .filter(({ id }) => id.endsWith("-stacked-follow-up"))
            .map(({ id, document }) => ({
              id: String(id),
              triggers: document.triggers.map(({ entry, parameters, start }) => ({
                entry: String(entry),
                parameters: parameters.map(({ id, value }) => `${id}:${value}`),
                start: String(start),
              })),
              operations: document.operations.map(
                ({ id, instructionPackage, permissionProfile, questions, transitions }) => ({
                  id: String(id),
                  instructionPackage,
                  permissionProfile: String(permissionProfile),
                  choices: questions.flatMap(({ choices }) =>
                    choices.map(({ id: choice }) => String(choice)),
                  ),
                  routes: transitions.map(({ when, actions, handOff }) => ({
                    when: when.map(({ question, choice }) => `${question}:${choice}`),
                    actions: actions.map(({ entry }) => String(entry)),
                    handOff,
                  })),
                }),
              ),
            })),
          [
            { id: "github-stacked-follow-up", ...followUp },
            { id: "linear-stacked-follow-up", ...followUp },
          ],
        );
      }),
  );
});
