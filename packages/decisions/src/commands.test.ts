import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as PlatformError from "effect/PlatformError";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Sink from "effect/Sink";
import * as Stdio from "effect/Stdio";

import { AreaFile, type Audit, AuditFile, digestOf } from "./area.ts";
import { area, areas, map, print, report } from "./commands.ts";
import { GitHub } from "./github.ts";
import { MapCheckFile, type MapTicket } from "./map.ts";
import { chatSpecPath, chatSpecTemplate, rows, workflowsSpecTemplate } from "./report-fixtures.ts";
import type { Ticket } from "./report.ts";
import { RowFile, RowId } from "./row.ts";

interface FakeGitHub {
  readonly tickets: ReadonlyArray<Ticket>;
  readonly written: ReadonlyArray<number>;
  readonly mapTickets: ReadonlyArray<MapTicket>;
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
    Ref.make<FakeGitHub>({ tickets: [openTicket, closedTicket], written: [], mapTickets: [] }),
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
          mapTickets: () => Effect.map(Ref.get(state), ({ mapTickets }) => mapTickets),
          writeBody: (number, body) =>
            Ref.update(state, ({ tickets, written, mapTickets }) => ({
              tickets: tickets.map((ticket) => (ticket.number === number ? { ...ticket, body } : ticket)),
              written: [...written, number],
              mapTickets,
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

const encodeAuditFile = Schema.encodeEffect(AuditFile);

const encodeMapCheckFile = Schema.encodeEffect(MapCheckFile);

type SystemErrorReason = Data.TaggedEnum<{
  Unknown: Omit<ConstructorParameters<typeof PlatformError.SystemError>[0], "_tag">;
}>;
const SystemErrorReason = Data.taggedEnum<SystemErrorReason>();

const stdoutThatFailsWith = (code: string) =>
  Stdio.layerTest({
    stdout: () =>
      Sink.fail(
        PlatformError.systemError(
          SystemErrorReason.Unknown({ module: "Stdio", method: "stdout", cause: { code } }),
        ),
      ),
  });

class Output extends Context.Service<Output, Ref.Ref<string>>()("@cogwork/decisions/commands.test/Output") {
  static readonly layer = Layer.effect(Output, Ref.make(""));
}

const recordedStdout = Layer.provideMerge(
  Layer.unwrap(
    Effect.map(Output, (output) =>
      Stdio.layerTest({
        stdout: () => Sink.forEach((text) => Ref.update(output, (written) => `${written}${String(text)}`)),
      }),
    ),
  ),
  Output.layer,
);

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

const automation = {
  ...threads,
  slug: "automation",
  spec: "workflows" as const,
  about: "The Triggers.",
  features: [RowId.make("AU-03")],
  assumptionIds: { prefix: "AS", from: 200, to: 299 },
};

const auditOf = (slug: string, feature: string, covered = 12, items: Audit["items"] = []) => ({
  area: slug,
  round: 1,
  feature: RowId.make(feature),
  read: "3fa9c21b",
  listed: 12,
  covered,
  items,
});

const mapTicket = { number: 1525, open: false, text: "A thread keeps its name." };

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

  it.effect("report refuses a pull request with a second scope", () =>
    Effect.gen(function* () {
      const { root } = yield* makeCheckout(yield* encodeRowFile(rows));
      const pullRequest = Option.some(30);

      const withASpec = yield* Effect.flip(report(root, { ...chatScope, pullRequest }));
      const withDrafts = yield* Effect.flip(
        report(root, { spec: Option.none(), pullRequest, drafts: Option.some("drafts") }),
      );

      assert.strictEqual(withASpec._tag, "DecisionsError");
      assert.include(withASpec.message, "--pull-request");
      assert.strictEqual(withDrafts._tag, "DecisionsError");
      assert.include(withDrafts.message, "--pull-request");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("report of a folder of drafts shows only the rows of the spec that it names", () =>
    Effect.gen(function* () {
      const draft = { file: "drafts/01-trigger.md", text: "**Blocked by:** None\n\nServes: AU-03\n" };
      const { root } = yield* makeCheckout(yield* encodeRowFile(rows), "[]", [draft]);
      const drafts = Option.some("drafts");

      yield* print(root, drafts);
      yield* report(root, { ...chatScope, spec: Option.some("workflows" as const), drafts });
      const ofTheChatSpec = yield* Effect.flip(report(root, { ...chatScope, drafts }));

      assert.strictEqual(ofTheChatSpec._tag, "GapsFound");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("print and report name the folder of drafts that does not exist", () =>
    Effect.gen(function* () {
      const { root } = yield* makeCheckout(yield* encodeRowFile(rows));
      const drafts = Option.some("no-drafts");

      const printed = yield* Effect.flip(print(root, drafts));
      const reported = yield* Effect.flip(report(root, { ...chatScope, drafts }));

      assert.strictEqual(printed._tag, "DecisionsError");
      assert.include(printed.message, "no-drafts");
      assert.strictEqual(reported._tag, "DecisionsError");
      assert.include(reported.message, "no-drafts");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("area reads an area record and an audit record that continue in a second file as one", () =>
    Effect.gen(function* () {
      const audit = (words: string) =>
        auditOf("threads", "TH-27", 10, [
          {
            words,
            source: "LP-45",
            verdict: "not-covered",
            rows: [],
            resolution: { kind: "rejected", reason: "CM-12 cuts it." },
          },
        ]);
      const { root } = yield* makeCheckout(
        yield* encodeRowFile(rows),
        yield* encodeAreaFile([{ ...threads, features: [RowId.make("TH-27")] }]),
        [
          {
            file: "docs/decisions/areas/threads-2.json",
            text: yield* encodeAreaFile([{ ...threads, features: [RowId.make("TH-30")] }]),
          },
          {
            file: "docs/decisions/audits/chat-threads-1.json",
            text: yield* encodeAuditFile([audit("The field takes 64 characters.")]),
          },
          {
            file: "docs/decisions/audits/chat-threads-1-2.json",
            text: yield* encodeAuditFile([audit("Escape keeps the old name.")]),
          },
        ],
      );

      yield* area(root, "threads", "audit");

      const output = yield* Ref.get(yield* Output);
      assert.include(output, "The area threads, to the stage audit: no gap.");
      assert.include(output, "\n  TH-27  ");
    }).pipe(Effect.provide(Layer.merge(testLayer, recordedStdout))),
  );

  it.effect("areas fails while an area stops at a stage, and passes when each area is closed", () =>
    Effect.gen(function* () {
      const draft = {
        file: "drafts/01-all.md",
        text: "**Blocked by:** None\n\nServes: TH-27, AU-03, JO-01\n",
      };
      const audits = {
        file: "docs/decisions/audits/round-1.json",
        text: yield* encodeAuditFile([auditOf("threads", "TH-27"), auditOf("automation", "AU-03")]),
      };
      const { root } = yield* makeCheckout(
        yield* encodeRowFile(rows),
        yield* encodeAreaFile([threads, automation]),
        [draft, audits],
      );
      const drafts = Option.some("drafts");

      yield* print(root, drafts);
      const withNoTicket = yield* Effect.flip(areas(root));
      yield* areas(root, drafts);

      assert.strictEqual(withNoTicket._tag, "GapsFound");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("map fails for a map with no sub-issue and for a closed ticket with no record", () =>
    Effect.gen(function* () {
      const record = { ticket: 1525, read: digestOf(mapTicket.text), statements: 1, items: [] };
      const { root } = yield* makeCheckout(yield* encodeRowFile(rows), "[]", [
        { file: "docs/decisions/map/1525.json", text: yield* encodeMapCheckFile([record]) },
      ]);
      const state = yield* FakeGitHubState;
      const withMapTickets = (mapTickets: ReadonlyArray<MapTicket>) =>
        Ref.update(state, (github) => ({ ...github, mapTickets }));

      const empty = yield* Effect.flip(map(root, 1510));
      yield* withMapTickets([mapTicket]);
      yield* map(root, 1510);
      yield* withMapTickets([mapTicket, { ...mapTicket, number: 1526 }]);
      const notCompared = yield* Effect.flip(map(root, 1510));

      assert.strictEqual(empty._tag, "DecisionsError");
      assert.include(empty.message, "no sub-issue");
      assert.strictEqual(notCompared._tag, "GapsFound");
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("print ends with no error when the reader of the output closed the pipe", () =>
    Effect.gen(function* () {
      const { root } = yield* makeCheckout(yield* encodeRowFile(rows));

      yield* print(root);

      assert.deepStrictEqual((yield* Ref.get(yield* FakeGitHubState)).written, [10]);
    }).pipe(Effect.provide(Layer.merge(testLayer, stdoutThatFailsWith("EPIPE")))),
  );

  it.effect("print fails when the output fails for a different reason", () =>
    Effect.gen(function* () {
      const { root } = yield* makeCheckout(yield* encodeRowFile(rows));

      const error = yield* Effect.flip(print(root));

      assert.strictEqual(error._tag, "DecisionsError");
      assert.include(error.message, "Stdio.stdout");
    }).pipe(Effect.provide(Layer.merge(testLayer, stdoutThatFailsWith("ENOSPC")))),
  );
});
