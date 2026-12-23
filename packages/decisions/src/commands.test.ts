import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import { AreaFile } from "./area.ts";
import { area, print, report } from "./commands.ts";
import { GitHub } from "./github.ts";
import { chatSpecPath, chatSpecTemplate, rows, workflowsSpecTemplate } from "./report-fixtures.ts";
import type { Ticket } from "./report.ts";
import { RowFile, RowId } from "./row.ts";

interface FakeGitHub {
  readonly tickets: ReadonlyArray<Ticket>;
  readonly written: ReadonlyArray<number>;
}

const openTicket: Ticket = { number: 10, open: true, body: "Serves: TH-27, CM-12\n", mergedPullRequests: [] };
const closedTicket: Ticket = {
  number: 12,
  open: false,
  body: "Serves: AU-03\n",
  mergedPullRequests: [{ number: 13, mergeCommit: "merge-13" }],
};

class FakeGitHubState extends Context.Service<FakeGitHubState, Ref.Ref<FakeGitHub>>()(
  "@cogwork/decisions/commands.test/FakeGitHubState",
) {
  static readonly layer = Layer.effect(
    FakeGitHubState,
    Ref.make<FakeGitHub>({ tickets: [openTicket, closedTicket], written: [] }),
  );
}

const testLayer = Layer.provideMerge(
  Layer.provideMerge(
    Layer.effect(
      GitHub,
      Effect.map(FakeGitHubState, (state) =>
        GitHub.of({
          tickets: Effect.map(Ref.get(state), ({ tickets }) => tickets),
          pullRequest: (number) => Effect.succeed({ number, body: "", closes: [] }),
          mapTickets: () => Effect.succeed([]),
          writeBody: (number, body) =>
            Ref.update(state, ({ tickets, written }) => ({
              tickets: tickets.map((ticket) => (ticket.number === number ? { ...ticket, body } : ticket)),
              written: [...written, number],
            })),
        }),
      ),
    ),
    FakeGitHubState.layer,
  ),
  NodeServices.layer,
);

const rowFilePath = "docs/decisions/rows/threads.json";

const areaFilePath = "docs/decisions/areas/threads.json";

const makeCheckout = Effect.fn("makeCheckout")(function* (
  rowFile: string,
  areaFile = "[]",
  more: ReadonlyArray<{ readonly file: string; readonly text: string }> = [],
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-decisions-" });
  const files = [
    { file: rowFilePath, text: rowFile },
    { file: areaFilePath, text: areaFile },
    { file: chatSpecPath, text: chatSpecTemplate },
    { file: "docs/spec/workflows/automation.md", text: workflowsSpecTemplate },
    ...more,
  ];
  yield* Effect.forEach(
    files,
    ({ file, text }) =>
      Effect.andThen(
        fs.makeDirectory(path.dirname(path.join(root, file)), { recursive: true }),
        fs.writeFileString(path.join(root, file), text),
      ),
    { concurrency: 1 },
  );
  return { root, read: (file: string) => fs.readFileString(path.join(root, file)) };
});

const encodeRowFile = Schema.encodeEffect(RowFile);

const encodeAreaFile = Schema.encodeEffect(AreaFile);

const threads = {
  slug: "threads",
  spec: "chat" as const,
  about: "The thread list.",
  features: [RowId.make("TH-27"), RowId.make("TH-30")],
  rows: [],
  assumptionIds: { prefix: "AS", from: 100, to: 199 },
  reads: [],
  notHere: [],
  toOthers: [],
};

const chatScope = {
  spec: Option.some("chat" as const),
  pullRequest: Option.none<number>(),
  drafts: Option.none<string>(),
};

describe("the commands", () => {
  it.effect("report fails on a spec file that is not printed, and passes after print", () =>
    Effect.gen(function* () {
      const { root } = yield* makeCheckout(yield* encodeRowFile(rows));

      const gaps = yield* Effect.flip(report(root, chatScope));
      yield* print(root);
      yield* report(root, chatScope);

      assert.strictEqual(gaps._tag, "GapsFound");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("print writes the spec files and the open build tickets one time", () =>
    Effect.gen(function* () {
      const { root, read } = yield* makeCheckout(yield* encodeRowFile(rows));
      const state = yield* FakeGitHubState;

      yield* print(root);
      const printed = yield* read(chatSpecPath);
      yield* print(root);

      const { tickets, written } = yield* Ref.get(state);
      assert.include(printed, "**TH-27.1** (acceptance line");
      assert.strictEqual(yield* read(chatSpecPath), printed);
      assert.deepStrictEqual(written, [10]);
      assert.include(tickets.find(({ number }) => number === 10)?.body, "**CM-12** (decision");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("print with a folder of drafts writes the drafts, and nothing on GitHub", () =>
    Effect.gen(function* () {
      const draft = {
        file: "drafts/01-rename.md",
        text: "**Blocked by:** None\n\nServes: TH-27, AU-03, JO-01\n",
      };
      const { root, read } = yield* makeCheckout(yield* encodeRowFile(rows), "[]", [draft]);
      const state = yield* FakeGitHubState;
      const drafts = Option.some("drafts");

      yield* print(root, drafts);
      yield* report(root, { ...chatScope, drafts });

      assert.include(yield* read(draft.file), "**TH-27.1** (acceptance line");
      assert.deepStrictEqual((yield* Ref.get(state)).written, []);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("area passes the stage that the area completed, and fails on the next stage", () =>
    Effect.gen(function* () {
      const { root } = yield* makeCheckout(yield* encodeRowFile(rows), yield* encodeAreaFile([threads]));

      yield* area(root, "threads", "write");
      const unread = yield* Effect.flip(area(root, "threads", "audit"));
      const unknown = yield* Effect.flip(area(root, "thread", "write"));

      assert.strictEqual(unread._tag, "GapsFound");
      assert.strictEqual(unknown._tag, "DecisionsError");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("area names the area file that has a key that the schema does not have", () =>
    Effect.gen(function* () {
      const areaFile = yield* encodeAreaFile([threads]);
      const withAKey = areaFile.replace('"slug"', '"owner":"nobody","slug"');
      const { root } = yield* makeCheckout(yield* encodeRowFile(rows), withAKey);

      const error = yield* Effect.flip(area(root, "threads", "write"));

      assert.strictEqual(error._tag, "DecisionsError");
      assert.include(error.message, areaFilePath);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("report names the data file that it cannot decode", () =>
    Effect.gen(function* () {
      const { root } = yield* makeCheckout('[{ "id": "TH-27", "kind": "feature" }]');

      const error = yield* Effect.flip(report(root, chatScope));

      assert.strictEqual(error._tag, "DecisionsError");
      assert.include(error.message, rowFilePath);
    }).pipe(Effect.provide(testLayer)),
  );
});
