// @vitest-environment happy-dom

import {
  applyDaemonEvent,
  DaemonEvent,
  initialBoard,
  IssueTrackerType,
  ReadModelItem,
  WorkItemId,
  WorkspaceId,
  WorkspaceState,
} from "@cogwork/contracts";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { createRoot } from "react-dom/client";

import { initialActivitySession } from "../features/activity-session";
import { ActivitySessionContext } from "../features/activity-session-context";
import { settle } from "../testing/settle";
import { AttentionList } from "./attention-rail";

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const cogwork = WorkspaceId.make("01a1a28e-b763-7ccb-9208-2b284d962dae");
const web = WorkspaceId.make("01a1ebe3-5c4d-7a8b-9c0d-1e2f3a4b5c6d");
const github = IssueTrackerType.make("github");

const registered = (id: WorkspaceId, displayName: string) =>
  DaemonEvent.cases.WorkspaceChanged.make({
    emittedAtMillis: 0,
    workspace: WorkspaceState.cases.Registered.make({
      id,
      displayName,
      checkoutPath: `/repos/${displayName}`,
      issueTracker: github,
      record: {
        displayName,
        checkoutPath: `/repos/${displayName}`,
        issueTracker: { type: github, connectionId: "unbound" },
        linearHistory: false,
      },
      contributions: [],
    }),
  });

const readyToMerge = (workspace: WorkspaceId, id: string, title: string) =>
  DaemonEvent.cases.ItemChanged.make({
    emittedAtMillis: 0,
    workspace,
    item: ReadModelItem.cases.ReadyToMerge.make({
      id: WorkItemId.make(id),
      title,
      url: null,
      pr: {
        number: 7,
        url: "https://example.test/pr/7",
        checks: "passing",
        review: "ready",
        baseDivergence: "none",
        waitingSinceMillis: 0,
      },
    }),
  });

const leafTexts = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>("*")].flatMap((node) =>
    node.children.length === 0 ? [node.textContent?.trim() ?? ""] : [],
  );

it.effect("names workspaces by display name in the rows and the filter, and filters by workspace id", () =>
  Effect.gen(function* () {
    const board = [
      registered(cogwork, "cogwork"),
      registered(web, "web"),
      readyToMerge(cogwork, "#53", "Fix the badge"),
      readyToMerge(web, "#61", "Fix the rail"),
    ].reduce(applyDaemonEvent, initialBoard);
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    yield* settle(() =>
      root.render(
        <ActivitySessionContext value={{ ...initialActivitySession, connection: "live", board }}>
          <AttentionList />
        </ActivitySessionContext>,
      ),
    );

    assert.includeMembers(leafTexts(container), ["cogwork", "web"]);

    const filter = container.querySelector<HTMLButtonElement>('button[aria-label="Filter workspaces"]');
    yield* settle(() => filter?.click());
    const menu = [...document.body.querySelectorAll("label")];
    assert.deepStrictEqual(
      menu.map((label) => label.textContent),
      ["cogwork1", "web1"],
    );

    yield* settle(() => menu[0]?.querySelector("input")?.click());

    assert.include(container.textContent, "Fix the badge");
    assert.notInclude(container.textContent, "Fix the rail");
    assert.notInclude(document.body.textContent, cogwork);
    assert.notInclude(document.body.textContent, web);
    yield* settle(() => root.unmount());
    container.remove();
  }),
);
