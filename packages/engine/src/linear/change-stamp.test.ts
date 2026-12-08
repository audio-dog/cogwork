import { IssueTrackerType, WorkspaceConfig, WorkspaceId } from "@cogwork/contracts";
import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";

import { CredentialStore } from "../credential-store";
import * as RequestBudget from "../request-budget";
import { countingFetch } from "../testing/provider-request-counting";
import { runCriticalCaller } from "../testing/request-caller";
import { LinearClient, layer } from "./client";
import { issueReadsOf } from "./host";
import { type FakeLinear, fakeLinear } from "./request-count-fixtures";

const workspace = {
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("linear-workspace"),
    displayName: "linear-workspace",
    checkoutPath: "/repos/linear",
    issueTracker: { type: IssueTrackerType.make("linear"), connectionId: "unbound", teams: ["AUD"] },
    linearHistory: false,
  }),
};

const updatedAtMillis = Date.UTC(2026, 10, 1);
const commentedAtMillis = Date.UTC(2026, 10, 2);

const clientLayer = Layer.mergeAll(
  layer.pipe(
    Layer.provide(
      Layer.mock(CredentialStore, {
        bearerToken: () => Effect.succeed({ source: "env", token: Redacted.make("token"), identity: null }),
      }),
    ),
    Layer.provide(RequestBudget.layer),
  ),
  runCriticalCaller,
);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Linear change time", () => {
  it.effect("moves with a new comment that leaves the issue's updatedAt", () =>
    Effect.gen(function* () {
      const issue = {
        identifier: "AUD-1",
        createdAtMillis: updatedAtMillis,
        updatedAtMillis,
        labels: ["ready-for-agent"],
        blockerIds: [],
        comments: 0,
        commentedAtMillis: updatedAtMillis,
      };
      const linear: FakeLinear = new Map([[issue.identifier, issue]]);
      vi.stubGlobal("fetch", countingFetch(fakeLinear(linear)).fetch);
      const reads = issueReadsOf(yield* LinearClient);
      const changedAt = () =>
        reads
          .openItemsWithLabel(workspace, "ready-for-agent")
          .pipe(
            Effect.map(({ targets }) =>
              targets.flatMap(({ items }) => items.map((item) => item.changedAtMillis)),
            ),
          );

      const before = yield* changedAt();
      linear.set(issue.identifier, { ...issue, comments: 1, commentedAtMillis });
      const after = yield* changedAt();

      assert.deepStrictEqual([before, after], [[updatedAtMillis], [commentedAtMillis]]);
    }).pipe(Effect.provide(clientLayer)),
  );
});
