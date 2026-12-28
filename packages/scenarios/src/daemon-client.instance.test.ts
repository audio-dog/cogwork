import { DaemonEvent, WorkspaceRegistrationError } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import { Effect, Stream } from "effect";

import { acquireCogwork } from "./acquire-cogwork.ts";
import { CommandError, daemonClient, sendCommand } from "./daemon-client.ts";
import type { Cogwork } from "./start-cogwork.mjs";

const refusedNames = [
  { command: "NoSuchCommand", message: "The daemon has no command `NoSuchCommand`." },
  {
    command: "WatchEvents",
    message: "`WatchEvents` gives a stream, and `send` is for one answer. Use `daemonClient`.",
  },
];

const githubConnection = {
  establishment: {
    system: "github" as const,
    source: { _tag: "Env" as const, name: "GITHUB_TOKEN" },
  },
};

const registration = (checkoutPath: string) => ({
  registration: {
    displayName: "example",
    checkoutPath,
    issueTracker: { type: "github", connectionId: "github/cogwork-scenario" },
  },
});

const rejectionOf = <A>(send: () => Promise<A>) =>
  Effect.promise(send).pipe(Effect.as("The command gave an answer."), Effect.catchDefect(Effect.succeed));

// The clock of the instance gives each load of the page the same `performance.timeOrigin`.
const markPage = ({ window }: Cogwork) =>
  Effect.promise(() => window.evaluate("globalThis.isMarkedPage = true"));

const isMarkedPage = ({ window }: Cogwork) =>
  Effect.promise(() => window.evaluate<boolean>("globalThis.isMarkedPage === true"));

const checkChangeInWindow = Effect.fn("checkChangeInWindow")(function* (cogwork: Cogwork) {
  const link = cogwork.window.getByRole("link", { name: "example" });
  yield* markPage(cogwork);
  assert.strictEqual(yield* Effect.promise(() => link.count()), 0);

  yield* Effect.promise(() => cogwork.send("EstablishConnection", githubConnection));
  yield* Effect.promise(() => cogwork.send("RegisterWorkspace", registration(cogwork.github.checkout)));

  const status = yield* Effect.promise(() => cogwork.send("GetStatus"));
  assert.deepStrictEqual(
    status.workspaces.map(({ displayName }) => displayName),
    ["example"],
  );
  yield* Effect.promise(() => link.waitFor());
  assert.isTrue(yield* isMarkedPage(cogwork));
});

const checkRefusals = Effect.fn("checkRefusals")(function* (cogwork: Cogwork) {
  const refused = yield* rejectionOf(() => cogwork.send("RegisterWorkspace", registration("example")));
  assert.instanceOf(refused, CommandError);
  assert.strictEqual(refused.message, "The command `RegisterWorkspace` failed.");
  assert.deepStrictEqual(
    refused.cause,
    new WorkspaceRegistrationError({ message: "Workspace checkout path must be absolute" }),
  );
  for (const { command, message } of refusedNames) {
    const refusal = yield* Effect.flip(sendCommand(cogwork.dataFolder, command, undefined));
    assert.strictEqual(refusal.message, message);
  }
});

const checkStream = Effect.fn("checkStream")(function* (cogwork: Cogwork) {
  const client = yield* daemonClient(cogwork.dataFolder);
  const events = yield* client("WatchEvents", undefined).pipe(
    Stream.takeUntil(DaemonEvent.guards.SeedEnd),
    Stream.runCollect,
  );
  assert.isTrue(events.some(DaemonEvent.guards.WorkspaceChanged));
}, Effect.scoped);

describe("the daemon client of an instance", () => {
  it.live("[AS-2320] changes the open window from a second client, and gives each refusal", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork();
      yield* checkChangeInWindow(cogwork);
      yield* checkRefusals(cogwork);
      yield* checkStream(cogwork);
      const status = yield* Effect.promise(() => cogwork.send("GetStatus"));
      assert.strictEqual(status.workspaces.length, 1);
    }),
  );
});
