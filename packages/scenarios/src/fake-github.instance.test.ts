import { assert, describe, it } from "@effect/vitest";
import { Effect, Schema } from "effect";

import { acquireClone, receivedPercent } from "./acquire-clone.ts";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { addPeople } from "./acquire-fake-github.ts";
import { acquireInstance } from "./acquire-instance.ts";
import { sendRequests } from "./proxy-requests.mjs";
import { registerWorkspace, registrationOf } from "./registered-workspace.ts";

const PullAnswer = Schema.Struct({
  status: Schema.Finite,
  body: Schema.fromJsonString(Schema.Struct({ state: Schema.String, merged: Schema.Boolean })),
});

describe("the fake GitHub of an instance", () => {
  it.live("[AS-2315] gives the merged state to a client that uses the proxy of the instance", () =>
    Effect.gen(function* () {
      const { github, launch } = yield* acquireInstance();
      const { number } = yield* Effect.promise(() =>
        github.openPullRequest({ title: "A change", branch: "change" }),
      );
      yield* Effect.promise(() => github.mergePullRequest(number));
      const [answer] = yield* Effect.promise(() =>
        sendRequests(launch.env, [
          {
            url: `https://api.github.com/repos/acme/example/pulls/${number}`,
            headers: { authorization: `Bearer ${github.token}` },
          },
        ]),
      );
      assert.deepStrictEqual(yield* Schema.decodeUnknownEffect(PullAnswer)(answer), {
        status: 200,
        body: { state: "closed", merged: true },
      });
    }),
  );

  it.live(
    "[AS-2325, AS-2316] gives the engine the people with write access, and the labels of each repository",
    () =>
      Effect.gen(function* () {
        const cogwork = yield* acquireCogwork();
        const { github, send } = cogwork;
        yield* addPeople(github);
        const docs = yield* Effect.promise(() => github.repository("docs"));
        yield* Effect.promise(() => github.openIssue({ title: "An issue", labels: ["only-example"] }));
        yield* Effect.promise(() =>
          github.openIssue({ title: "A page", labels: ["only-docs"], repository: docs.repository }),
        );
        const { id: inExample } = yield* Effect.promise(() => registerWorkspace(cogwork));
        const { id: inDocs } = yield* Effect.promise(() =>
          send("RegisterWorkspace", registrationOf(docs.checkout)),
        );
        assert.isDefined(inExample);
        assert.isDefined(inDocs);

        const people = yield* Effect.promise(() =>
          send("GetIssueTrackerPeople", { workspace: inExample, connection: "github/cogwork-scenario" }),
        );
        assert.deepStrictEqual(people, [
          { identity: github.login, label: github.login },
          { identity: "ada", label: "ada" },
        ]);
        const labels = yield* Effect.promise(() =>
          send("ListWorkflowOptions", {
            entry: "github.add-label",
            parameter: "label",
            workspaces: [inExample, inDocs],
          }),
        );
        assert.deepStrictEqual(labels, [
          { value: "only-example", name: "only-example", listedIn: [inExample] },
          { value: "only-docs", name: "only-docs", listedIn: [inDocs] },
        ]);
      }),
  );

  it.live("[AS-2348] moves the clock of the daemon while a clone is on hold", () =>
    Effect.gen(function* () {
      const { github, homeFolder, instanceFolder, moveClock, send } = yield* acquireCogwork();
      yield* Effect.promise(() => github.holdClone({ after: "part" }));
      const clone = yield* acquireClone(homeFolder, `${instanceFolder}/scenario/clone`);
      assert.isBelow(yield* receivedPercent(clone), 100);
      // The window can show before the daemon records its start time, and the uptime then misses the move.
      yield* Effect.promise(() => send("GetStatus"));

      yield* Effect.promise(() => moveClock({ seconds: 21 }));
      const { health, uptimeMillis } = yield* Effect.promise(() => send("GetStatus"));
      assert.strictEqual(health, "running");
      assert.isAtLeast(uptimeMillis, 21_000);

      yield* Effect.promise(() => github.releaseClone());
      assert.strictEqual(yield* Effect.promise(() => clone.exitCode), 0);
    }),
  );
});
