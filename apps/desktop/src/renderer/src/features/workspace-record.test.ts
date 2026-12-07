import { applyDaemonEvent, DaemonEvent, initialBoard, WorkspaceId, WorkspaceState } from "@cogwork/contracts";
import { assert, describe, expect, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import {
  changedFieldCount,
  draftAfterSubmission,
  emptyDraft,
  seededDraft,
  workspaceLabelById,
  workspaceRecordDraftError,
  workspaceRecordWritable,
  workspaceUpdateFromDraft,
} from "./workspace-record";

const decodeDaemonEvent = Schema.decodeUnknownEffect(DaemonEvent);
const decodeWorkspaceState = Schema.decodeEffect(WorkspaceState);
const DaemonEventInput = Data.taggedEnum<typeof DaemonEvent.Encoded>();
const WorkspaceStateInput = Data.taggedEnum<typeof WorkspaceState.Encoded>();

const registered = (id: string, displayName: string) =>
  decodeDaemonEvent(
    DaemonEventInput.WorkspaceChanged({
      emittedAtMillis: 0,
      workspace: WorkspaceStateInput.Registered({
        id,
        displayName,
        checkoutPath: "/tmp/checkout",
        issueTracker: "github",
        record: {
          displayName,
          checkoutPath: "/tmp/checkout",
          issueTracker: { type: "github" },
          linearHistory: false,
        },
        contributions: [],
      }),
    }),
  ).pipe(Effect.map((event) => applyDaemonEvent(initialBoard, event)));

describe("workspaceLabelById", () => {
  it.effect("reads the name a person gave the workspace", () =>
    Effect.gen(function* () {
      const board = yield* registered("01a05d92-f135-7e4a-b80b-40484b5d9775", "cogwork");

      assert.strictEqual(
        workspaceLabelById(board, WorkspaceId.make("01a05d92-f135-7e4a-b80b-40484b5d9775")),
        "cogwork",
      );
    }),
  );

  it("falls back to the id for a workspace the board has never seen", () => {
    expect(workspaceLabelById(initialBoard, WorkspaceId.make("01a05d92-f5a6-769c-99d7-b8f5332baa72"))).toBe(
      "01a05d92-f5a6-769c-99d7-b8f5332baa72",
    );
  });
});

describe("workspace record draft", () => {
  it.effect("round-trips every editable registration field", () =>
    Effect.gen(function* () {
      const state = yield* decodeWorkspaceState(
        WorkspaceStateInput.Registered({
          id: "01a05d92-f135-7e4a-b80b-40484b5d9775",
          displayName: "cogwork",
          checkoutPath: "/repos/cogwork",
          issueTracker: "linear",
          record: {
            displayName: "cogwork",
            checkoutPath: "/repos/cogwork",
            issueTracker: {
              type: "linear",
              connectionId: "linear/acme",
              teams: ["ENG"],
              organization: "acme",
            },
            sourceControl: {
              type: "github",
              connectionId: "github/acme",
              botAllowlist: ["dependabot"],
            },
            linearHistory: true,
            worktrees: {
              root: "/worktrees",
              linkPaths: ["config/a,b.json"],
              setup: ["pnpm install --filter=a,b"],
            },
            concurrency: 3,
            mcpSkills: [],
          },
          contributions: [],
        }),
      );

      const draft = seededDraft(state);
      const update = workspaceUpdateFromDraft(draft);
      assert(WorkspaceState.guards.Registered(state), "expected record");
      const { checkoutPath: _checkoutPath, ...expected } = state.record;

      assert.deepStrictEqual(update, {
        ...expected,
        issueTracker: {
          ...expected.issueTracker,
          assigneeAllowlist: undefined,
          botAllowlist: undefined,
          priority: undefined,
        },
        worktrees: {
          ...expected.worktrees,
          remote: undefined,
          baseBranch: undefined,
          reapAfterMillis: undefined,
        },
      });
    }),
  );

  const registeredWith = (worktrees: { readonly setup?: "not-needed" | ReadonlyArray<string> } | undefined) =>
    decodeWorkspaceState(
      WorkspaceStateInput.Registered({
        id: "01a05d92-f135-7e4a-b80b-40484b5d9775",
        displayName: "cogwork",
        checkoutPath: "/repos/cogwork",
        issueTracker: "github",
        record: {
          displayName: "cogwork",
          checkoutPath: "/repos/cogwork",
          issueTracker: { type: "github", connectionId: "github/acme" },
          linearHistory: false,
          worktrees,
        },
        contributions: [],
      }),
    );

  it.effect.each([
    { name: "an undeclared Worktree setup", worktrees: undefined },
    { name: "a not-needed Worktree setup", worktrees: { setup: "not-needed" as const } },
    { name: "Worktree setup commands", worktrees: { setup: ["pnpm install"] } },
  ])("round-trips $name through the draft", ({ worktrees }) =>
    Effect.gen(function* () {
      const draft = seededDraft(yield* registeredWith(worktrees));
      const update = workspaceUpdateFromDraft(draft);

      assert.deepStrictEqual(update?.worktrees?.setup, worktrees?.setup);
      assert.deepStrictEqual(draftAfterSubmission(draft, "/repos/cogwork", update ?? null), draft);
    }),
  );

  it.effect("saves the No setup needed switch over typed setup commands", () =>
    Effect.gen(function* () {
      const seeded = seededDraft(yield* registeredWith({ setup: ["pnpm install"] }));
      const draft = { ...seeded, worktreeSetupNotNeeded: true };

      assert.deepStrictEqual(
        {
          saved: workspaceUpdateFromDraft(draft)?.worktrees?.setup,
          changed: changedFieldCount(draft, seeded),
        },
        { saved: "not-needed", changed: 1 },
      );
    }),
  );

  it.effect("keeps failed workspace records read-only while preserving their checkout path", () =>
    Effect.gen(function* () {
      const state = yield* decodeWorkspaceState(
        WorkspaceStateInput.Failed({
          id: "01a05d92-f135-7e4a-b80b-40484b5d9775",
          displayName: "cogwork",
          source: "/repos/cogwork",
          message: "Workspace input failed",
        }),
      );

      assert.strictEqual(seededDraft(state).checkoutPath, "/repos/cogwork");
      assert.strictEqual(workspaceRecordWritable(state), false);
    }),
  );

  it("rejects an invalid priority field ID instead of clearing it", () => {
    expect(
      workspaceUpdateFromDraft({
        ...emptyDraft,
        displayName: "cogwork",
        issueTrackerConnectionId: "github/acme",
        priorityFieldId: "not-a-field-id",
      }),
    ).toBeNull();
  });

  it("treats blank MCP skills as an empty list", () => {
    expect(
      workspaceUpdateFromDraft({
        ...emptyDraft,
        displayName: "cogwork",
        issueTrackerConnectionId: "github/acme",
        mcpSkills: "",
      })?.mcpSkills,
    ).toEqual([]);
  });

  it("rejects unbound Connections before save", () => {
    expect(workspaceUpdateFromDraft({ ...emptyDraft, displayName: "cogwork" })).toBeNull();
    expect(
      workspaceUpdateFromDraft({
        ...emptyDraft,
        displayName: "cogwork",
        issueTrackerConnectionId: "github/acme",
        sourceControlType: "github",
      }),
    ).toBeNull();
  });

  it("names the missing Connection that prevents save", () => {
    expect(workspaceRecordDraftError(emptyDraft)).toBe("Choose an issue tracker Connection.");
    expect(
      workspaceRecordDraftError({
        ...emptyDraft,
        issueTrackerConnectionId: "github/acme",
        sourceControlType: "github",
      }),
    ).toBe("Choose a source control Connection.");
    expect(
      workspaceRecordDraftError({
        ...emptyDraft,
        issueTrackerConnectionId: "github/acme",
      }),
    ).toBe("Check the workspace fields. JSON and positive numbers must be valid.");
  });

  it("holds every normalized field after submission", () => {
    const draft = {
      ...emptyDraft,
      displayName: "  cogwork  ",
      issueTrackerConnectionId: "github/acme",
      teams: ["ENG", "APP"],
      assigneeAllowlist: ["taylorfsteele", "cogwork-bot"],
      priorityFieldId: " 12 ",
      worktreeRoot: " /worktrees ",
      worktreeLinkPaths: " package.json \n config.json ",
      worktreeReapAfterMillis: " 60000 ",
      concurrency: " 3 ",
    };
    const update = workspaceUpdateFromDraft(draft);

    expect(update).not.toBeNull();
    expect(draftAfterSubmission(draft, "/repos/cogwork", update)).toMatchObject({
      displayName: "cogwork",
      checkoutPath: "/repos/cogwork",
      teams: ["ENG", "APP"],
      assigneeAllowlist: ["taylorfsteele", "cogwork-bot"],
      priorityFieldId: "12",
      worktreeRoot: "/worktrees",
      worktreeLinkPaths: "package.json\nconfig.json",
      worktreeReapAfterMillis: "60000",
      concurrency: "3",
    });
  });

  it("counts a list field as changed only when its entries differ", () => {
    const draft = { ...emptyDraft, teams: ["ENG"] };

    expect(changedFieldCount(draft, { ...emptyDraft, teams: ["ENG"] })).toBe(0);
    expect(changedFieldCount(draft, { ...emptyDraft, teams: ["APP"] })).toBe(1);
  });
});
