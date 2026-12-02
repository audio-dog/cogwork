import {
  IssueTrackerType,
  LineageId,
  RunId,
  WorkflowActionOrigin,
  WorkflowId,
  WorkItemKey,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import type { RegisteredWorkspace } from "../projector";
import { readOnlyRegistry, WorkspaceRegistry } from "../registry-service";
import { SourceControlProvider } from "../source-control";
import { GitHubClient, type RawIssueComment } from "./client";
import { wireCodec } from "./markers";
import { layer } from "./provider";

const reviewer = "maintainer";
const summary = "Pushed the review fixes.";

const workspace: RegisteredWorkspace = {
  source: "control-store:cogwork",
  repository: "colonylabs/cogwork",
  contributions: [],
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("cogwork"),
    displayName: "cogwork",
    checkoutPath: "/repos/cogwork",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    linearHistory: false,
  }),
};

const pullRequest = {
  number: 943,
  url: "https://github.com/colonylabs/cogwork/pull/943",
  headBranch: "903-follow-up",
  baseBranch: "main",
};

const origin = (writeKey: string) =>
  WorkflowActionOrigin.make({
    item: WorkItemKey.make("pull-request:cogwork:943"),
    workflow: WorkflowId.make("follow-up"),
    attempt: RunId.make("run-1"),
    writeKey,
    lineage: { root: LineageId.make("pull-request:cogwork:943"), parent: null, hop: 0 },
  });

const visibleText = (body: string) =>
  wireCodec
    .scan(body)
    .reduceRight((text, { start, end }) => text.slice(0, start) + text.slice(end), body)
    .trim();

class GitHubWriteProbe extends Context.Service<
  GitHubWriteProbe,
  {
    readonly comments: Ref.Ref<ReadonlyArray<RawIssueComment>>;
    readonly requested: Ref.Ref<Array<string>>;
    readonly closed: Ref.Ref<ReadonlyArray<number>>;
  }
>()("@cogwork/engine/github/provider.test/GitHubWriteProbe") {
  static readonly layer = Layer.effect(
    GitHubWriteProbe,
    Effect.all(
      {
        comments: Ref.make<ReadonlyArray<RawIssueComment>>([]),
        requested: Ref.make<Array<string>>([]),
        closed: Ref.make<ReadonlyArray<number>>([]),
      },
      { concurrency: 1 },
    ),
  );
}

const clientLayer = Layer.unwrap(
  Effect.map(GitHubWriteProbe, ({ comments, requested, closed }) =>
    Layer.mock(GitHubClient, {
      authenticatedLogin: () => Effect.succeed("cogwork-bot"),
      listAllComments: () => Ref.get(comments),
      createComment: (_target, _number, body) =>
        Ref.update(comments, (current) => [
          ...current,
          {
            id: current.length,
            authorLogin: "cogwork-bot",
            authorAssociation: "OWNER",
            body,
            createdAtMillis: 0,
          },
        ]),
      listRequestedReviewers: () => Ref.get(requested),
      requestReview: (_target, _number, login) => Ref.update(requested, (current) => [...current, login]),
      closeIssue: (_target, number) => Ref.update(closed, (current) => [...current, number]),
    }),
  ),
);

const providerLayer = layer.pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      clientLayer,
      Layer.succeed(WorkspaceRegistry, readOnlyRegistry({ workspaces: [workspace], failures: [] })),
    ),
  ),
  Layer.provideMerge(GitHubWriteProbe.layer),
);

it.effect(
  "a pushing follow-up round writes one visible comment and one review request, even when repeated",
  () =>
    Effect.gen(function* () {
      const provider = yield* SourceControlProvider;
      const probe = yield* GitHubWriteProbe;

      yield* Effect.forEach(
        ["first", "repeat"],
        () =>
          Effect.all(
            [
              provider.recordPullRequestPush(workspace, pullRequest, origin("write-0")),
              provider.requestReview(workspace, pullRequest, reviewer, origin("write-1")),
              provider.commentPullRequest(workspace, pullRequest, summary, origin("write-2")),
            ],
            { concurrency: 1, discard: true },
          ),
        { concurrency: 1 },
      );

      assert.deepStrictEqual(
        (yield* Ref.get(probe.comments)).map(({ body }) => visibleText(body)),
        [summary],
      );
      assert.deepStrictEqual(yield* Ref.get(probe.requested), [reviewer]);
    }).pipe(Effect.provide(providerLayer)),
);

it.effect("posts a comment on a pull request, then closes it", () =>
  Effect.gen(function* () {
    const provider = yield* SourceControlProvider;
    const probe = yield* GitHubWriteProbe;

    yield* provider.closePullRequest(workspace, pullRequest, summary);

    assert.deepStrictEqual(
      (yield* Ref.get(probe.comments)).map(({ body }) => body),
      [summary],
    );
    assert.deepStrictEqual(yield* Ref.get(probe.closed), [pullRequest.number]);
  }).pipe(Effect.provide(providerLayer)),
);
