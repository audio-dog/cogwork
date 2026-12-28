import {
  NeedIdentity,
  type PluginContribution,
  PluginContributionLoad,
  RunPlanWorkContextProse,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { RunLedger } from "./run-ledger";
import { noInitializeEndpoint } from "./tool-gate-fixtures";
import { TriggerObservation } from "./triggers/trigger-observation";
import { admission } from "./workflow-run-admissions-fixtures";
import { requirements, testProgram } from "./workflow-run-fixtures";

const notionNeed = NeedIdentity.make("plugin:notion/mcp/notion");
const notionServer = (
  credentialAvailable: boolean,
  endpoint = "https://mcp.notion.com/mcp",
): PluginContribution => ({
  id: notionNeed,
  authority: "plugin:notion",
  kind: "mcp-server",
  localName: "notion",
  summary: "Notion MCP server",
  file: "/plugins/notion/mcp/notion.json",
  load: PluginContributionLoad.cases.Loaded.make({
    mcpServer: {
      endpoint,
      secretEnv: null,
      tools: { read: ["notion-fetch"], write: [] },
      reads: ["notion"],
      credentialAvailable,
    },
  }),
});
const notionLink = "Follow https://www.notion.so/acme/Plan-418901189afa81488871fa3f216fdedf.";
const notionWaiting =
  "The work links Notion, and no MCP server that reads Notion is ready. Readers: plugin:notion/mcp/notion";
const done = { summary: "Done", stuck: false, answers: { done: "yes" }, inputs: { notification: "Done" } };

const notionProgram = Effect.fn("WorkflowRunTest.notionProgram")(function* (
  body: string,
  servers: ReadonlyArray<PluginContribution>,
) {
  const contributions = yield* Ref.make(servers);
  const rejection = yield* Ref.make<string | null>(null);
  const observation = yield* TriggerObservation;
  const { runner, coordination } = yield* testProgram([done, done], {
    pluginContributions: Ref.get(contributions),
  }).pipe(
    Effect.provideService(TriggerObservation, {
      ...observation,
      recordRejection: (_admission, reason) => Ref.set(rejection, reason),
      clearRejection: () => Ref.set(rejection, null),
    }),
  );
  const linked = {
    ...admission,
    event: { ...admission.event, workContext: RunPlanWorkContextProse.make({ body, comments: [] }) },
  };
  const attempt = Effect.fn("WorkflowRunTest.notionAttempt")(function* () {
    const outcome = yield* runner.execute(linked);
    const [run] = yield* (yield* RunLedger).listRuns(1);
    const plan = run ? yield* (yield* RunLedger).getRunPlan(run.id) : null;
    return {
      outcome,
      mcp: plan?.mcp.map(({ identity }) => identity) ?? null,
      rejection: yield* Ref.get(rejection),
      attempts: (yield* Ref.get(coordination.attempts)).length,
      parks: (yield* Ref.get(coordination.parks)).length,
    };
  });
  return { contributions, attempt };
});

describe("WorkflowRun resource needs", () => {
  it.effect.each([
    { name: "its Notion Connection is revoked", held: notionServer(false), rejection: notionWaiting },
    {
      name: "its Notion server fails initialize",
      held: notionServer(true, noInitializeEndpoint),
      rejection:
        "The required MCP server plugin:notion/mcp/notion is not ready: initialize returned HTTP 503",
    },
  ])("holds a Notion-linked item while $name, then admits it with Notion", ({ held, rejection }) =>
    Effect.gen(function* () {
      const { contributions, attempt } = yield* notionProgram(notionLink, [held]);
      const waiting = yield* attempt();
      yield* Ref.set(contributions, [notionServer(true)]);
      const ready = yield* attempt();

      assert.deepStrictEqual(
        { waiting, ready },
        {
          waiting: { outcome: "waiting", mcp: null, rejection, attempts: 0, parks: 0 },
          ready: { outcome: "completed", mcp: [notionNeed], rejection: null, attempts: 1, parks: 0 },
        },
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect.each([
    { name: "an item without a Notion link", body: "No links here.", servers: [notionServer(false)] },
    { name: "a Notion link no installed server reads", body: notionLink, servers: [] },
  ])("never holds $name on Notion", ({ body, servers }) =>
    Effect.gen(function* () {
      const { attempt } = yield* notionProgram(body, servers);

      assert.deepStrictEqual(yield* attempt(), {
        outcome: "completed",
        mcp: [],
        rejection: null,
        attempts: 1,
        parks: 0,
      });
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
