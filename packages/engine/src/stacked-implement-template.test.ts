import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { temporaryStore, withWorkflows } from "./workflow-fixtures";

layer(NodeServices.layer)((it) => {
  it.effect(
    "ships Stacked implement with the ready-for-agent Trigger, the blockers-have-open-pull-requests filter, and only the publish Transition",
    () =>
      Effect.gen(function* () {
        const storePath = yield* temporaryStore();
        const templates = yield* withWorkflows(storePath, ({ templates }) => templates);

        assert.deepStrictEqual(
          templates
            .filter(({ id }) => id.endsWith("-stacked-implement"))
            .map(({ id, document }) => ({
              id: String(id),
              triggers: document.triggers.map(({ entry, parameters, filters, start }) => ({
                entry: String(entry),
                parameters: parameters.map(({ id, value }) => `${id}:${value}`),
                filters: filters?.map(({ entry: filter }) => String(filter)),
                start: String(start),
              })),
              operations: document.operations.map(
                ({ id, instructionPackage, permissionProfile, questions, transitions }) => ({
                  id: String(id),
                  instructionPackage,
                  permissionProfile,
                  questions: questions.length,
                  routes: transitions.map(({ when, actions, handOff }) => ({
                    when: when.length,
                    actions: actions.map(({ entry }) => String(entry)),
                    handOff,
                  })),
                }),
              ),
            })),
          [
            {
              id: "github-stacked-implement",
              triggers: [
                {
                  entry: "github.issue-has-label",
                  parameters: ["label:ready-for-agent"],
                  filters: ["github.blockers-have-open-pull-requests"],
                  start: "implement",
                },
              ],
              operations: [
                {
                  id: "implement",
                  instructionPackage: "stacked-implement-agent",
                  permissionProfile: "full",
                  questions: 0,
                  routes: [{ when: 0, actions: ["github.agent-publishes-pull-request"], handOff: null }],
                },
              ],
            },
            {
              id: "linear-stacked-implement",
              triggers: [
                {
                  entry: "linear.issue-has-label",
                  parameters: ["label:state:ready-for-agent"],
                  filters: ["linear.blockers-have-open-pull-requests"],
                  start: "implement",
                },
              ],
              operations: [
                {
                  id: "implement",
                  instructionPackage: "stacked-implement-agent",
                  permissionProfile: "full",
                  questions: 0,
                  routes: [{ when: 0, actions: ["github.agent-publishes-pull-request"], handOff: null }],
                },
              ],
            },
          ],
        );
      }),
  );
});
