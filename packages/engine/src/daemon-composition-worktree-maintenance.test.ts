import {
  Cause,
  ConnectionSource,
  connectionIdOf,
  DaemonRpcs,
  LineageId,
  WorkItemId,
  WorkItemRef,
  WorkspaceState,
} from "@cogwork/contracts";
import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as RpcClient from "effect/rpc/RpcClient";
import * as TestClock from "effect/testing/TestClock";

import { Coordination } from "./coordination";
import {
  Fixture,
  githubResponse,
  githubSourceControl,
  githubType,
  reconcileWorktrees,
  startHeartbeats,
  testLayer,
} from "./daemon-composition-fixtures";
import { StackSelection } from "./stack-selection";

const isPullListRead = (request: Request) =>
  request.method === "GET" && new URL(request.url).pathname.endsWith("/pulls");

const registerWorktreeWorkspace = Effect.fn("DaemonCompositionTest.registerWorktreeWorkspace")(function* () {
  const fixture = yield* Fixture;
  const rpc = yield* RpcClient.make(DaemonRpcs);
  yield* rpc.EstablishConnection({
    establishment: { system: "github", source: ConnectionSource.cases.Stored.make({}) },
  });
  const connectionId = connectionIdOf("github", "owner");
  const registration = yield* rpc.RegisterWorkspace({
    registration: {
      displayName: "github",
      checkoutPath: fixture.checkoutPath,
      issueTracker: { type: githubType, connectionId },
      sourceControl: { type: githubSourceControl, connectionId },
      worktrees: { reapAfterMillis: 1 },
      linearHistory: false,
    },
  });
  if (!WorkspaceState.guards.Registered(registration))
    return yield* Effect.die("Workspace registration failed");
  return registration.id;
});

type FetchMock = ReturnType<typeof vi.fn<typeof globalThis.fetch>>;

const withUnansweredPullStates = <A, E, R>(test: (pullStateReads: FetchMock) => Effect.Effect<A, E, R>) => {
  const pullStateReads = vi.fn<typeof globalThis.fetch>();
  const unanswered = Promise.withResolvers<Response>();
  const github: typeof globalThis.fetch = (input, init) =>
    new Request(input, init)
      .clone()
      .text()
      .then((body) =>
        body.includes("query PullStates")
          ? (pullStateReads(input, init), unanswered.promise)
          : githubResponse(["needs-triage"], [])(input, init),
      );
  return test(pullStateReads).pipe(Effect.provide(testLayer({ github })), Effect.scoped);
};

describe("daemon composition", () => {
  it.effect("maintains worktrees and reads pull requests once per poll interval", () =>
    Effect.gen(function* () {
      const fixture = yield* Fixture;
      reconcileWorktrees.mockClear();
      const workspace = yield* registerWorktreeWorkspace();
      const pullListReads = () =>
        fixture.fetchStub.mock.calls.filter(([input, init]) => isPullListRead(new Request(input, init)))
          .length;
      const readsBeforeHeartbeats = pullListReads();

      yield* startHeartbeats();
      yield* TestClock.adjust("50 seconds");

      assert.deepStrictEqual(
        reconcileWorktrees.mock.calls.map(([workspace]) => workspace.config.id),
        [workspace],
      );
      const heartbeatReads = pullListReads() - readsBeforeHeartbeats;
      assert.isAbove(heartbeatReads, 0);
      assert.isAtMost(heartbeatReads, 2);
    }).pipe(Effect.provide(testLayer()), Effect.scoped),
  );

  it.effect("maintains worktrees while GitHub has not answered the stacked-on pull request read", () =>
    withUnansweredPullStates((pullStateReads) =>
      Effect.gen(function* () {
        reconcileWorktrees.mockClear();
        const workspace = yield* registerWorktreeWorkspace();
        const item = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#1") });
        const coordination = yield* Coordination;
        yield* coordination.observe(item, "issue:1", Cause.cases.Unknown.make({}));
        const claim = yield* coordination.claim(item, {
          operation: { workflow: "implement", operation: "implement" },
          lineage: { root: LineageId.make("issue:1"), parent: null, hop: 0 },
          stackSelection: StackSelection.cases.StackedOn.make({
            pullRequest: 10,
            headBranch: "1-below",
            stack: null,
          }),
        });
        yield* coordination.release(item, claim);

        yield* startHeartbeats();
        yield* TestClock.adjust("50 seconds");

        assert.isAbove(pullStateReads.mock.calls.length, 0);
        assert.deepStrictEqual(
          reconcileWorktrees.mock.calls.map(([maintained]) => maintained.config.id),
          [workspace],
        );
      }),
    ),
  );
});
