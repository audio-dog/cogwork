import { assert, describe, it } from "@effect/vitest";
import { Effect, Schema } from "effect";

import { acquireCogwork } from "./acquire-cogwork.ts";
import { addPeople } from "./acquire-fake-github.ts";
import { prepareInstance } from "./instance.mjs";
import { sendRequests } from "./proxy-requests.mjs";
import { registerWorkspace } from "./registered-workspace.ts";

const prepare = () => Effect.promise(() => prepareInstance());

const acquireInstance = () => Effect.acquireRelease(prepare(), ({ remove }) => Effect.promise(remove));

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

  it.live("[AS-2325] gives the engine the people with write access, and not a reader or a bot", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork();
      const { github, send } = cogwork;
      yield* addPeople(github);
      yield* Effect.promise(() => registerWorkspace(cogwork));
      const { workspaces } = yield* Effect.promise(() => send("GetStatus"));
      const [workspace] = workspaces;
      assert.isDefined(workspace);
      const people = yield* Effect.promise(() =>
        send("GetIssueTrackerPeople", { workspace: workspace.id, connection: "github/cogwork-scenario" }),
      );
      assert.deepStrictEqual(people, [
        { identity: github.login, label: github.login },
        { identity: "ada", label: "ada" },
      ]);
    }),
  );
});
