// @vitest-environment happy-dom

import {
  ParkReason,
  RunId,
  WorkflowActionTarget,
  WorkflowAttention,
  WorkflowCatalog,
  WorkflowNotification,
  WorkflowRecord,
  WorkflowTouchpointFailure,
  WorkItemId,
  WorkItemRef,
  WorkflowWorkspaceSelection,
  WorkspaceId,
} from "@cogwork/contracts";
import { useAtom } from "@effect/atom-react";
import { assert, beforeEach, describe, it, vi } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";
import { act, useId } from "react";
import { createRoot } from "react-dom/client";

import { Attention } from "../components/attention-board";
import { type AttentionClient, AttentionClientProvider, type AttentionSnapshot } from "./attention-session";

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const decodeAttention = Schema.decodeUnknownEffect(WorkflowAttention);
const decodeCatalog = Schema.decodeUnknownEffect(WorkflowCatalog);
const decodeNotifications = Schema.decodeUnknownEffect(Schema.Array(WorkflowNotification));
const decodeWorkflow = Schema.decodeUnknownEffect(WorkflowRecord);

const ReasonInput = Data.taggedEnum<typeof ParkReason.Encoded>();
const TargetInput = Data.taggedEnum<typeof WorkflowActionTarget.Encoded>();

const item = WorkItemRef.cases.Issue.make({
  workspace: WorkspaceId.make("acme"),
  id: WorkItemId.make("#817"),
});
const attempt = RunId.make("run-817");
const lineage = { root: "issue:acme:%23817", parent: null, hop: 0 };
const operation = {
  id: "review",
  name: "Review",
  instructionPackage: null,
  instruction: "",
  permissionProfile: "read-only",
  commands: { allow: [], deny: [] },
  connections: [],
  requires: [],
  model: { harness: null, model: null, options: [] },
  forEach: null,
  questions: [
    {
      id: "decision",
      text: "What should happen?",
      choices: [
        { id: "ready", name: "Ready" },
        { id: "needs-info", name: "Needs info" },
      ],
    },
  ],
  transitions: [
    { when: [{ question: "decision", choice: "ready" }], actions: [], handOff: null },
    {
      when: [{ question: "decision", choice: "needs-info" }],
      actions: [{ entry: "github.comment-this-item", parameters: [] }],
      handOff: null,
    },
  ],
  hints: [
    { field: "comment", text: "Question for the reporter" },
    { field: "label", text: "Label to add" },
  ],
};
const workflow = {
  id: "triage",
  principal: "person",
  workingCopy: {
    name: "Triage",
    workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
    triggers: [],
    operations: [operation],
  },
  workingRevision: 4,
  publishedCopy: {
    name: "Triage",
    workspaces: WorkflowWorkspaceSelection.cases.Every.make({}),
    triggers: [],
    operations: [operation],
  },
  publishedRevision: 4,
  enabled: true,
  diagnostics: [],
  readiness: [],
};
const catalog = {
  entries: [
    {
      key: "github.comment-this-item",
      name: "Comment on this item",
      kind: "action",
      system: "github",
      connection: "github",
      requires: [],
      parameters: [],
      itemKind: "issue",
      actsOn: ["issue"],
      requiresWorkspace: true,
      workspaceSource: "item-else-agent",
      permissionProfile: "read-only",
      agentInputs: ["comment", "label"],
      emits: [],
    },
    {
      key: "cogwork.wait-for-approval",
      name: "Wait for my approval",
      kind: "action",
      system: null,
      connection: null,
      requires: [],
      parameters: [],
      itemKind: null,
      actsOn: [],
      requiresWorkspace: false,
      workspaceSource: null,
      permissionProfile: "read-only",
      agentInputs: ["approval_request"],
      emits: [],
    },
  ],
  instructionPackages: [],
  harnesses: [],
};

const plan = {
  item: "issue:acme:%23817",
  workflow: "triage",
  attempt,
  operation: "review",
  revision: "revision-2",
  createdAtMillis: 20,
  consumedHandbackAtMillis: 0,
  digest: "shown-digest",
  workflowRevision: 4,
  summary: "Ready to comment",
  answers: { decision: "needs-info" },
  inputs: { approval_request: "Run this plan", comment: "Original question" },
  workspace: "acme",
  lineage,
  handOff: null,
  steps: [
    {
      position: 0,
      entry: "cogwork.wait-for-approval",
      parameters: [],
      inputs: { approval_request: "Run this plan" },
      target: TargetInput.Cogwork(),
      writeKey: "approval",
      status: "pending",
      failures: 0,
      artifact: null,
    },
    {
      position: 1,
      entry: "github.comment-this-item",
      parameters: [],
      inputs: { comment: "Original question" },
      target: TargetInput.CurrentIssue({
        workspace: "acme",
        app: "github",
        issueTracker: { type: "github" },
        repository: "taylor/cogwork",
        issue: "#817",
      }),
      writeKey: "comment",
      status: "pending",
      failures: 0,
      artifact: null,
    },
  ],
};

const attentionWith = <Plan,>(
  reason: typeof ParkReason.Encoded,
  commands: ReadonlyArray<string>,
  activePlan: Plan,
  summary = "Ready to comment",
  parked: { readonly lineage: unknown; readonly parentRun: unknown } = { lineage, parentRun: null },
) => ({
  parks: [
    {
      item,
      workflow: "triage",
      publishedRevision: 4,
      operation: "review",
      ...parked,
      summary,
      changedSinceParked: false,
      commands,
      reason,
      attempt,
      parkedAtMillis: 30,
      plan: activePlan,
    },
  ],
  skipped: [],
});

const notification = {
  id: "triage:review:revision-2",
  item,
  workflow: "triage",
  operation: "review",
  summary: "Commented on #817",
  answers: { decision: "needs-info" },
  artifacts: [],
  atMillis: 40,
};

const snapshot = (attention: ReturnType<typeof attentionWith>, notifications: ReadonlyArray<unknown> = []) =>
  Effect.gen(function* () {
    return {
      attention: yield* decodeAttention(attention),
      notifications: yield* decodeNotifications(notifications),
      workflows: [yield* decodeWorkflow(workflow)],
      catalog: yield* decodeCatalog(catalog),
    } satisfies AttentionSnapshot;
  });

const defaultClient = (): AttentionClient => ({
  approve: () => Promise.resolve("approved-digest"),
  reject: () => Promise.resolve(),
  handBack: () => Promise.resolve(),
  chooseAnswer: () => Promise.resolve(),
  dismiss: () => Promise.resolve(),
});

const actOn = <A,>(run: () => A) => Effect.promise(() => act(() => Promise.resolve(run())));

const harnessFocusAtom = Atom.family((_instance: string) => Atom.make<string | null>("issue:acme:%23817"));

const renderAttention = (value: {
  snapshot: AttentionSnapshot;
  client: AttentionClient;
  notificationFailure?: string;
  onOpenNotificationSettings?: () => void;
}) =>
  Effect.gen(function* () {
    function Harness() {
      const [focus, setFocus] = useAtom(harnessFocusAtom(useId()));
      return (
        <AttentionClientProvider
          snapshot={value.snapshot}
          client={value.client}
          layout="list"
          focus={focus}
          onFocusChange={setFocus}
          onLayoutChange={() => undefined}
          onOpenItem={() => undefined}
          onRefresh={() => undefined}
          notificationFailure={value.notificationFailure ?? null}
          onOpenNotificationSettings={value.onOpenNotificationSettings ?? (() => undefined)}
        >
          <Attention.Frame>
            <Attention.Lanes />
          </Attention.Frame>
        </AttentionClientProvider>
      );
    }
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    yield* actOn(() => root.render(<Harness />));
    return { container, root };
  });

const button = (container: HTMLElement, label: string) =>
  [...container.querySelectorAll("button")].find((candidate) => candidate.textContent?.trim() === label);

const element = (container: ParentNode, label: string) =>
  [...container.querySelectorAll<HTMLElement>("*")].find(
    (candidate) => candidate.children.length === 0 && candidate.textContent?.trim() === label,
  );

const changeTextarea = (textarea: HTMLTextAreaElement, value: string) =>
  actOn(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(textarea, value);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });

describe("AttentionClientProvider", () => {
  beforeEach(() => document.body.replaceChildren());

  it.effect("shows a named pull request and its line comments", () =>
    Effect.gen(function* () {
      const reviewPlan = {
        ...plan,
        inputs: {
          pull_request: "#826",
          review_body: "Review body",
          review_comments: [{ path: "src/review.ts", line: 12, body: "Check this." }],
        },
        steps: [
          {
            position: 0,
            entry: "github.post-review",
            parameters: [{ id: "event", value: "comment" }],
            inputs: {
              pull_request: "#826",
              review_body: "Review body",
              review_comments: [{ path: "src/review.ts", line: 12, body: "Check this." }],
            },
            target: TargetInput.NamedPullRequest({
              workspace: "acme",
              app: "github",
              issueTracker: { type: "github" },
              repository: "taylor/cogwork",
              number: 826,
              url: "https://github.com/taylor/cogwork/pull/826",
              headBranch: "review-actions",
              baseBranch: "main",
              headSha: "abc123",
            }),
            writeKey: "review",
            status: "pending",
            failures: 0,
            artifact: null,
          },
        ],
      };
      const { container, root } = yield* renderAttention({
        snapshot: yield* snapshot(
          attentionWith(
            ReasonInput.AwaitingApproval({ plan: "run-817", digest: "shown-digest", revision: "revision-2" }),
            ["approve", "reject"],
            reviewPlan,
          ),
        ),
        client: defaultClient(),
      });

      assert.include(container.textContent ?? "", "PR #826");
      yield* actOn(() => container.querySelector<HTMLButtonElement>('[aria-label="More"]')?.click());
      yield* actOn(() => element(document.body, "Edit")?.click());
      assert.strictEqual(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Review Comments"]')?.value,
        "src/review.ts:12 — Check this.",
      );
      yield* actOn(() => root.unmount());
    }),
  );

  it.effect("sends the shown digest and edited text, and shows a stale refusal", () =>
    Effect.gen(function* () {
      const approve = vi.fn<AttentionClient["approve"]>().mockRejectedValueOnce(
        new WorkflowTouchpointFailure({
          reason: "stale-digest",
          message: "The plan changed after it was displayed",
        }),
      );
      const { container, root } = yield* renderAttention({
        snapshot: yield* snapshot(
          attentionWith(
            ReasonInput.AwaitingApproval({ plan: "run-817", digest: "shown-digest", revision: "revision-2" }),
            ["approve", "reject", "hand-back"],
            plan,
          ),
        ),
        client: Struct.assign(defaultClient(), { approve }),
      });

      yield* actOn(() => container.querySelector<HTMLButtonElement>('[aria-label="More"]')?.click());
      yield* actOn(() => element(document.body, "Edit")?.click());
      const input = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Comment"]');
      assert.isNotNull(input);
      yield* changeTextarea(input, "Edited question");
      yield* actOn(() => button(container, "Approve")?.click());

      assert.deepInclude(approve.mock.calls, [
        {
          item,
          attempt,
          digest: "shown-digest",
          edits: { comment: "Edited question" },
        },
      ]);
      assert.include(container.textContent ?? "", "The plan changed after it was displayed");
      yield* actOn(() => root.unmount());
    }),
  );

  it.effect("requires the empty input for a chosen answer before sending it", () =>
    Effect.gen(function* () {
      const chooseAnswer = vi.fn<AttentionClient["chooseAnswer"]>();
      const handedPlan = { ...plan, answers: {}, inputs: { comment: "", label: "" }, steps: [] };
      const { container, root } = yield* renderAttention({
        snapshot: yield* snapshot(
          attentionWith(ReasonInput.HandedToYou(), ["choose-answer", "hand-back"], handedPlan),
        ),
        client: Struct.assign(defaultClient(), { chooseAnswer }),
      });

      yield* actOn(() => button(container, "Needs info")?.click());
      const input = container.querySelector<HTMLTextAreaElement>(
        'textarea[aria-label="Question for the reporter"]',
      );
      const label = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Label to add"]');
      const confirm = button(container, "Needs info");
      assert.isNotNull(input);
      assert.isNotNull(label);
      assert.isTrue(confirm?.disabled);
      yield* changeTextarea(input, "Which macOS version?");
      assert.isTrue(confirm?.disabled);
      yield* changeTextarea(label, "needs-reproduction");
      yield* actOn(() => button(container, "Needs info")?.click());

      assert.deepInclude(chooseAnswer.mock.calls, [
        {
          item,
          attempt,
          answers: { decision: "needs-info" },
          inputs: { comment: "Which macOS version?", label: "needs-reproduction" },
        },
      ]);
      yield* actOn(() => root.unmount());
    }),
  );

  it.effect("sends the handback note", () =>
    Effect.gen(function* () {
      const handBack = vi.fn<AttentionClient["handBack"]>();
      const { container, root } = yield* renderAttention({
        snapshot: yield* snapshot(
          attentionWith(ReasonInput.Stuck({ summary: "Need a person" }), ["hand-back"], null),
        ),
        client: Struct.assign(defaultClient(), { handBack }),
      });

      yield* actOn(() => button(container, "Hand back")?.click());
      const note = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Note"]');
      assert.isNotNull(note);
      yield* changeTextarea(note, "Use the newer report");
      yield* actOn(() => button(container, "Hand back")?.click());
      assert.deepInclude(handBack.mock.calls, [
        {
          item,
          note: "Use the newer report",
        },
      ]);
      yield* actOn(() => root.unmount());
    }),
  );

  it.effect("shows what to do, the worktree path, and the unmerged files for a blocked worktree", () =>
    Effect.gen(function* () {
      const instruction = "Branch 947 has a merge in progress in its worktree. Finish or abort it.";
      const { container, root } = yield* renderAttention({
        snapshot: yield* snapshot(
          attentionWith(
            ReasonInput.WorktreeBlocked({
              reason: "operation-in-progress",
              branch: "947",
              path: "/worktrees/947",
              operation: "merge",
              unmergedPaths: ["src/a.ts", "src/b.ts"],
            }),
            ["hand-back"],
            null,
            instruction,
          ),
        ),
        client: defaultClient(),
      });

      const text = container.textContent ?? "";
      assert.lengthOf(text.split(instruction), 2);
      assert.include(text, "/worktrees/947");
      assert.include(text, "src/a.ts");
      assert.include(text, "src/b.ts");
      yield* actOn(() => root.unmount());
    }),
  );

  const parentRunId = "8a30130e-a15e-411b-87c3-6b23cc581c24";
  it.effect.each([
    {
      parent: parentRunId,
      parentRun: { operation: "review", startedAtMillis: 0 },
      label: /^Review · started /,
    },
    { parent: parentRunId, parentRun: null, label: /^Earlier Run$/ },
    { parent: "issue:acme:%2353", parentRun: null, label: /^#53$/ },
  ])("labels the lineage parent without its raw id ($label)", ({ parent, parentRun, label }) =>
    Effect.gen(function* () {
      const { container, root } = yield* renderAttention({
        snapshot: yield* snapshot(
          attentionWith(
            ReasonInput.Stuck({ summary: "Need a person" }),
            ["hand-back"],
            null,
            "Need a person",
            {
              lineage: { ...lineage, parent, hop: 1 },
              parentRun,
            },
          ),
        ),
        client: defaultClient(),
      });

      yield* actOn(() =>
        [...container.querySelectorAll("button")]
          .find((candidate) => candidate.textContent?.includes("From #817"))
          ?.click(),
      );

      const titles = [...container.querySelectorAll('[data-slot="trace-title"]')].map(
        (node) => node.textContent,
      );
      assert.isTrue(titles.some((title) => label.test(title ?? "")));
      assert.notInclude(container.textContent ?? "", parent);
      yield* actOn(() => root.unmount());
    }),
  );

  it.effect("dismisses a notification through the client", () =>
    Effect.gen(function* () {
      const dismiss = vi.fn<AttentionClient["dismiss"]>();
      const { container, root } = yield* renderAttention({
        snapshot: yield* snapshot(
          attentionWith(ReasonInput.Stuck({ summary: "Need a person" }), ["hand-back"], null),
          [notification],
        ),
        client: Struct.assign(defaultClient(), { dismiss }),
      });

      yield* actOn(() =>
        element(container, "Commented on #817")
          ?.closest<HTMLElement>('[data-slot="collapsible-trigger"]')
          ?.click(),
      );
      yield* actOn(() => button(container, "Dismiss")?.click());

      assert.deepInclude(dismiss.mock.calls, [{ id: "triage:review:revision-2" }]);
      yield* actOn(() => root.unmount());
    }),
  );

  it.effect("keeps the Attention list visible and points to System Settings when OS delivery fails", () =>
    Effect.gen(function* () {
      const openSettings = vi.fn<() => void>();
      const { container, root } = yield* renderAttention({
        snapshot: yield* snapshot(
          attentionWith(ReasonInput.Stuck({ summary: "Need a person" }), ["hand-back"], null),
        ),
        client: defaultClient(),
        notificationFailure: "Notifications are not allowed",
        onOpenNotificationSettings: openSettings,
      });

      assert.include(container.textContent ?? "", "Need a person");
      assert.include(container.textContent ?? "", "Parks still appear here");
      yield* actOn(() => button(container, "System Settings")?.click());
      assert.lengthOf(openSettings.mock.calls, 1);
      yield* actOn(() => root.unmount());
    }),
  );
});
