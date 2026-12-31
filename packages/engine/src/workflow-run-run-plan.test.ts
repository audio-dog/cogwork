import {
  keyOf,
  NeedIdentity,
  ParkReason,
  type PluginContribution,
  PluginContributionLoad,
  WorkflowActionArtifact,
  WorkflowActionOrigin,
  WorkflowActionPlan,
  WorkflowDocument,
  WorkspaceConfig,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as Struct from "effect/Struct";

import { externalHarnessDeclaration } from "./external-harness-runtime";
import type { HarnessRequest, HarnessRunner } from "./harness";
import type { RegisteredWorkspace } from "./projects/projector";
import { emptyRegistry } from "./projects/projector";
import { RunLedger } from "./run-ledger";
import { RunRecorder } from "./run-recorder";
import { emptyService as emptySourceControl } from "./source-control";
import {
  callGate,
  GateClient,
  linearBearer,
  linearConnection,
  linearGatedServer,
  VendorCalls,
} from "./tool-gate-fixtures";
import type { GateMessage } from "./tool-gate-http";
import { WorkflowArtifactStore } from "./workflow-artifact-store";
import { make as makeNotifications } from "./workflow-notification";
import { admission, granolaAdmission } from "./workflow-run-admissions-fixtures";
import {
  decodeRun,
  decodeWorkItem,
  decodeWorkspace,
  document,
  harnessName,
  notifyEntry,
  postReviewCatalogEntry,
  reviewDocument,
  reviewOutput,
  reviewWorkspace,
  waitForApprovalCatalogEntry,
  workflow,
  workflowService,
  workflowServiceFor,
  workflowServiceWith,
} from "./workflow-run-documents-fixtures";
import { requirements, resultEvent, testProgram } from "./workflow-run-fixtures";

const gatedEndpointOf = (request: HarnessRequest) => {
  const [server] = request.plan.mcp;
  return server && "endpoint" in server ? server.endpoint : "";
};

const gateTokenOf = (request: HarnessRequest) =>
  request.mcpCredentials.get(request.plan.mcp[0]?.identity ?? "") ?? null;

describe("WorkflowRun", () => {
  it.effect("includes artifacts already created by the lineage in Work context", () =>
    Effect.gen(function* () {
      const artifact = WorkflowActionArtifact.make({
        kind: "IssueCreated",
        workspace: decodeWorkspace("cogwork"),
        issue: decodeWorkItem("#99"),
        url: "https://example.test/issues/99",
        origin: WorkflowActionOrigin.make({
          item: keyOf(granolaAdmission.event.key),
          workflow,
          attempt: decodeRun("prior-run"),
          writeKey: "prior-write",
          lineage: granolaAdmission.lineage,
        }),
      });
      yield* (yield* WorkflowArtifactStore).record(artifact);
      const { runner } = yield* testProgram([
        {
          summary: "Captured",
          stuck: false,
          answers: { done: "yes" },
          inputs: { notification: "Captured" },
        },
      ]);

      yield* runner.execute(granolaAdmission);
      const [run] = yield* (yield* RunLedger).listRuns(10);
      assert.isDefined(run);
      if (!run) return;
      const plan = yield* (yield* RunLedger).getRunPlan(run.id);

      assert.include(plan?.workContext.prose.body ?? "", "https://example.test/issues/99");
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("writes frozen Notify me text and keeps the Run workspace-free", () =>
    Effect.gen(function* () {
      const { runner } = yield* testProgram([
        {
          summary: "All clear",
          stuck: false,
          answers: { done: "yes" },
          inputs: { notification: "Deploy ready" },
        },
      ]);
      yield* runner.execute(admission);
      const ledger = yield* RunLedger;
      const [run] = yield* ledger.listRuns(10);
      assert.isDefined(run);
      if (!run) return;
      const plan = yield* ledger.getRunPlan(run.id);
      const activities = yield* (yield* RunRecorder).replay(run).pipe(Stream.runCollect);
      const actionPlan = activities.find(
        ({ event }) => event.type === "CUSTOM" && event.name === "workflow.action-plan",
      );
      const frozenPlan = yield* Schema.decodeUnknownEffect(Schema.Struct({ object: WorkflowActionPlan }))(
        actionPlan?.event.value,
      ).pipe(Effect.map(({ object }) => object));
      yield* Effect.forEach(
        Array.from({ length: 101 }, (_, index) => index),
        (index) =>
          ledger.insertRun({
            ...run,
            id: decodeRun(`noise-${index}`),
            startedAtMillis: run.startedAtMillis + index + 1,
          }),
        { discard: true, concurrency: 1 },
      );
      const restartedNotifications = yield* makeNotifications;

      assert.strictEqual(run.status, "succeeded");
      assert.isNull(plan?.sandbox.workspace);
      assert.isEmpty(plan?.tools ?? []);
      assert.isDefined(actionPlan);
      assert.strictEqual(frozenPlan.steps[0]?.entry, notifyEntry);
      assert.deepStrictEqual(frozenPlan.steps[0]?.inputs, { notification: "Deploy ready" });
      assert.strictEqual(
        plan?.instructions.find(({ source }) => source === "workflow-operation")?.content,
        "implement-agent:Summarize the day.",
      );
      assert.deepStrictEqual(
        (yield* restartedNotifications.list).map(({ summary, answers }) => ({ summary, answers })),
        [{ summary: "Deploy ready", answers: { done: "yes" } }],
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  const pluginServer = (pluginId: string, credentialAvailable: boolean): PluginContribution => ({
    id: `plugin:${pluginId}/mcp/${pluginId}`,
    authority: `plugin:${pluginId}`,
    kind: "mcp-server",
    localName: pluginId,
    summary: `${pluginId} MCP server`,
    file: `/plugins/${pluginId}/mcp/${pluginId}.json`,
    load: PluginContributionLoad.cases.Loaded.make({
      mcpServer: {
        endpoint: `https://mcp.${pluginId}.example.test/mcp`,
        secretEnv: null,
        tools: { read: ["list_items"], write: [] },
        reads: [],
        credentialAvailable,
      },
    }),
  });

  it.effect(
    "lists a ready Plugin MCP server and records why one whose Connection is not ready stays out",
    () =>
      Effect.gen(function* () {
        const { runner } = yield* testProgram(
          [{ summary: "Done", stuck: false, answers: { done: "yes" }, inputs: { notification: "Done" } }],
          {
            pluginContributions: Effect.succeed([pluginServer("linear", true), pluginServer("slack", false)]),
          },
        );

        yield* runner.execute(admission);
        const [run] = yield* (yield* RunLedger).listRuns(1);
        const plan = run ? yield* (yield* RunLedger).getRunPlan(run.id) : null;

        assert.deepStrictEqual(
          {
            mcp: plan?.mcp.map((server) => [
              server.identity,
              "endpoint" in server ? server.endpoint : null,
              "unavailableReason" in server ? server.unavailableReason : null,
            ]),
            dropped: plan?.provenance.resolution.flatMap(({ dropped }) =>
              dropped.map(({ candidate, reason }) => [candidate.value, reason]),
            ),
          },
          {
            mcp: [["plugin:linear/mcp/linear", "http://127.0.0.1:4100/mcp", null]],
            dropped: [["plugin:slack/mcp/slack", "its required Connection is not ready"]],
          },
        );
      }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  const linearContribution: PluginContribution = Struct.assign(pluginServer("linear", true), {
    load: PluginContributionLoad.cases.Loaded.make({
      mcpServer: {
        endpoint: linearGatedServer.endpoint,
        secretEnv: null,
        tools: linearGatedServer.tools,
        reads: [],
        credentialAvailable: true,
        connectionId: linearConnection,
      },
    }),
  });
  const getIssue = {
    jsonrpc: "2.0",
    id: 7,
    method: "tools/call",
    params: { name: "get_issue", arguments: { id: "LIN-1" } },
  } satisfies GateMessage;

  it.effect(
    "a read-only Run calls a Linear read tool through the Tool gate, and the gate refuses its token after the Run",
    () =>
      Effect.gen(function* () {
        const gateClient = yield* GateClient;
        const seen = yield* Ref.make<
          ReadonlyArray<{ readonly request: HarnessRequest; readonly reply: unknown }>
        >([]);
        const { runner } = yield* testProgram([], {
          pluginContributions: Effect.succeed([linearContribution]),
          run: (request) =>
            Stream.fromEffect(
              callGate(gatedEndpointOf(request), gateTokenOf(request), getIssue).pipe(
                Effect.provideService(GateClient, gateClient),
                Effect.orDie,
                Effect.tap(({ body }) => Ref.update(seen, (calls) => [...calls, { request, reply: body }])),
                Effect.andThen(
                  resultEvent({
                    summary: "Read",
                    stuck: false,
                    answers: { done: "yes" },
                    inputs: { notification: "Read" },
                  }),
                ),
              ),
            ),
        });

        yield* runner.execute(admission);
        const [call] = yield* Ref.get(seen);
        const request = call?.request;
        const afterRun = request
          ? yield* callGate(gatedEndpointOf(request), gateTokenOf(request), getIssue)
          : null;

        assert.deepStrictEqual(
          {
            profile: request?.plan.harness.profile,
            endpoints: request?.plan.mcp.map((server) => ("endpoint" in server ? server.endpoint : null)),
            credentials: [...(request?.mcpCredentials.values() ?? [])].map(
              (credential) => Redacted.value(credential) === linearBearer,
            ),
            reply: call?.reply,
            vendorAuthorization: (yield* Ref.get(yield* VendorCalls)).map(
              ({ authorization }) => authorization,
            ),
            afterRunStatus: afterRun?.status,
          },
          {
            profile: "read-only",
            endpoints: ["http://127.0.0.1:4100/mcp"],
            credentials: [false],
            reply: {
              jsonrpc: "2.0",
              id: 7,
              result: { content: [{ type: "text", text: "vendor ran get_issue" }] },
            },
            vendorAuthorization: [`Bearer ${linearBearer}`],
            afterRunStatus: 401,
          },
        );
      }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  const releaseNeed = NeedIdentity.make("local:user/skill/release");
  const skillProgram = Effect.fn("WorkflowRunTest.skillProgram")(function* (
    projectedMembers: HarnessRunner["projectedMembers"],
  ) {
    const skillWorkspace: RegisteredWorkspace = {
      source: "test",
      repository: "owner/repo",
      contributions: [
        {
          id: "local:repo/skill/release",
          authority: "local:repo",
          kind: "skill",
          localName: "release",
          file: "/repo/.agents/skills/release/SKILL.md",
        },
        {
          id: releaseNeed,
          authority: "local:user",
          kind: "skill",
          localName: "release",
          file: "/home/.agents/skills/release/SKILL.md",
        },
        {
          id: "local:repo/rules/style",
          authority: "local:repo",
          kind: "rules",
          localName: "style",
          file: "/repo/.agents/rules/style.md",
        },
      ],
      config: yield* Schema.decodeEffect(WorkspaceConfig)({
        id: "repo",
        displayName: "repo",
        checkoutPath: "/repo",
        issueTracker: { type: "github" },
      }),
    };
    const requiredDocument = WorkflowDocument.make({
      ...document,
      operations: document.operations.map((candidate) => ({ ...candidate, requires: [releaseNeed] })),
    });
    const { runner, coordination } = yield* testProgram(
      [{ summary: "Done", stuck: false, answers: { done: "yes" }, inputs: { notification: "Done" } }],
      {
        projectedMembers,
        registry: { ...emptyRegistry, workspaces: [skillWorkspace] },
        pluginContributions: Effect.succeed([
          {
            id: "plugin:linear/skill/triage-notes",
            authority: "plugin:linear",
            kind: "skill",
            localName: "triage-notes",
            summary: "Triage notes",
            file: "/plugins/linear/skills/triage-notes/SKILL.md",
            load: PluginContributionLoad.cases.Loaded.make({}),
          },
        ]),
      },
      Struct.assign(workflowServiceWith(requiredDocument), {
        catalog: workflowService.catalog.pipe(
          Effect.map((result) => ({ ...result, machine: { ...result.machine, readyNeeds: [releaseNeed] } })),
        ),
      }),
    );
    yield* runner.execute({
      ...admission,
      event: { ...admission.event, workspace: decodeWorkspace("repo") },
    });
    const [run] = yield* (yield* RunLedger).listRuns(1);
    const plan = run ? yield* (yield* RunLedger).getRunPlan(run.id) : null;
    return { plan, parks: yield* Ref.get(coordination.parks) };
  });

  it.effect(
    "admits a required Skill over a same-named Skill, and Plugin Skills, into the Run Plan of an External Harness",
    () =>
      Effect.gen(function* () {
        const { plan } = yield* skillProgram(externalHarnessDeclaration.projectedMembers);

        assert.deepStrictEqual(
          plan?.skills.map(({ identity, name, source }) => ({ identity, name, source })),
          [
            { identity: releaseNeed, name: "release", source: "/home/.agents/skills/release/SKILL.md" },
            {
              identity: "plugin:linear/skill/triage-notes",
              name: "triage-notes",
              source: "/plugins/linear/skills/triage-notes/SKILL.md",
            },
          ],
        );
        assert.deepStrictEqual(
          plan?.provenance.projection
            .filter(({ member }) => member === "Tools" || member === "Skills")
            .map(({ member, disposition }) => ({ member, disposition })),
          [
            { member: "Tools", disposition: "projected" },
            { member: "Skills", disposition: "projected" },
          ],
        );
      }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("rejects the Run Plan when the Harness cannot supply a required Skill", () =>
    Effect.gen(function* () {
      const { plan, parks } = yield* skillProgram(["Tools"]);

      assert.isNull(plan);
      assert.deepStrictEqual(
        parks.at(-1)?.reason,
        ParkReason.cases.PlanRejected.make({
          reason: `${harnessName} does not project Skills, so it cannot supply the required Skill ${releaseNeed}`,
          entry: admission.event.entry,
        }),
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("parks a github grant before launch when the Workspace has no GitHub Connection", () =>
    Effect.gen(function* () {
      const launches = yield* Ref.make(0);
      const unconnectedWorkspace: RegisteredWorkspace = {
        source: "test",
        repository: "owner/repo",
        contributions: [],
        config: yield* Schema.decodeEffect(WorkspaceConfig)({
          id: "repo",
          displayName: "repo",
          checkoutPath: "/repo",
          issueTracker: { type: "github" },
        }),
      };
      const grantedDocument = WorkflowDocument.make({
        ...document,
        operations: document.operations.map((candidate) => ({ ...candidate, connections: ["github"] })),
      });
      const { runner, coordination } = yield* testProgram(
        [],
        {
          registry: { ...emptyRegistry, workspaces: [unconnectedWorkspace] },
          run: () => Stream.fromEffect(Ref.update(launches, (count) => count + 1)).pipe(Stream.drain),
        },
        workflowServiceWith(grantedDocument),
      );

      yield* runner.execute({
        ...admission,
        event: { ...admission.event, workspace: decodeWorkspace("repo") },
      });

      assert.strictEqual(yield* Ref.get(launches), 0);
      assert.deepStrictEqual(yield* (yield* RunLedger).listRuns(1), []);
      assert.deepStrictEqual(
        (yield* Ref.get(coordination.parks)).at(-1)?.reason,
        ParkReason.cases.PlanRejected.make({
          reason: "the Operation grants the github Connection, but Workspace repo has no github Connection",
          entry: admission.event.entry,
        }),
      );
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("adds the pull request tool and rejects a head change after its read", () =>
    Effect.gen(function* () {
      const pullReads = yield* Ref.make(0);
      const sourceControl = {
        ...emptySourceControl,
        readPullRequest: () =>
          Ref.getAndUpdate(pullReads, (count) => count + 1).pipe(
            Effect.map((count) => ({
              number: 826,
              url: "https://github.com/owner/repo/pull/826",
              headBranch: "826-review-actions",
              baseBranch: "main",
              headSha: count === 0 ? "abc123" : "new-head",
              title: "Review actions",
              description: "Adds review actions.",
              diff: "",
              changedFiles: [],
              comments: [],
            })),
          ),
      };
      const { runner, coordination } = yield* testProgram(
        [reviewOutput],
        {
          registry: { ...emptyRegistry, workspaces: [reviewWorkspace] },
          sourceControl,
          run: (request) => {
            const execute = request.engineTools?.find(({ name }) => name === "pull-request")?.execute;
            if (!execute) return Stream.die("pull request tool is unavailable");
            return Stream.fromEffect(
              Effect.promise(() =>
                Promise.resolve(execute({ workspace: "repo", pull_request: "#826" })),
              ).pipe(Effect.andThen(resultEvent(reviewOutput))),
            );
          },
        },
        workflowServiceFor(reviewDocument, [postReviewCatalogEntry, waitForApprovalCatalogEntry]),
      );

      yield* runner.execute(admission);
      const [run] = yield* (yield* RunLedger).listRuns(1);
      assert.isDefined(run);
      if (!run) return;
      const plan = yield* (yield* RunLedger).getRunPlan(run.id);

      assert.deepStrictEqual(plan?.tools, ["pull-request"]);
      assert.strictEqual(run.status, "failed");
      assert.include((yield* Ref.get(coordination.attempts))[0]?.reason ?? "", "received a new commit");
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("records the event's title and link on the Run and gives the link to the agent", () =>
    Effect.gen(function* () {
      const { runner } = yield* testProgram([
        {
          summary: "All clear",
          stuck: false,
          answers: { done: "yes" },
          inputs: { notification: "Deploy ready" },
        },
      ]);
      const subject = { title: "Fix login", url: "https://github.com/acme/web/issues/7" };
      yield* runner.execute({ ...admission, event: { ...admission.event, subject } });
      const ledger = yield* RunLedger;
      const [run] = yield* ledger.listRuns(10);
      const plan = run ? yield* ledger.getRunPlan(run.id) : null;

      assert.deepStrictEqual(run?.subject, subject);
      assert.strictEqual(plan?.workContext.reference.url, subject.url);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
