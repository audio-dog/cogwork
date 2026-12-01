import { applyDaemonEvent, DaemonEvent, initialBoard, ReadModelItem } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { attentionEntries, filterAttention } from "./attention";

const decodeDaemonEvent = Schema.decodeUnknownEffect(DaemonEvent);
const DaemonEventInput = Data.taggedEnum<typeof DaemonEvent.Encoded>();
const ItemInput = Data.taggedEnum<typeof ReadModelItem.Encoded>();
const itemChanged = (workspace: string, item: typeof ReadModelItem.Encoded) =>
  decodeDaemonEvent(DaemonEventInput.ItemChanged({ workspace, item, emittedAtMillis: 0 }));

const pr = (waitingSinceMillis: number) => ({
  number: 7,
  url: "https://example.test/pr/7",
  checks: "passing" as const,
  review: "ready" as const,
  baseDivergence: "none" as const,
  waitingSinceMillis,
});

const board = (events: ReadonlyArray<Effect.Effect<DaemonEvent, Schema.SchemaError>>) =>
  Effect.all(events, { concurrency: 1 }).pipe(
    Effect.map((decoded) => decoded.reduce(applyDaemonEvent, initialBoard)),
  );

describe("attentionEntries", () => {
  it.effect("orders pull requests by longest wait", () =>
    Effect.gen(function* () {
      const entries = attentionEntries(
        yield* board([
          itemChanged("acme", ItemInput.ReadyToMerge({ id: "3", title: "Newer PR", url: null, pr: pr(40) })),
          itemChanged("acme", ItemInput.ReadyToMerge({ id: "4", title: "Older PR", url: null, pr: pr(5) })),
        ]),
      );

      assert.deepStrictEqual(
        entries.map(({ item }) => item.id),
        ["4", "3"],
      );
    }),
  );
});

describe("filterAttention", () => {
  it.effect("treats an empty workspace set as all and filters selected workspaces", () =>
    Effect.gen(function* () {
      const entries = attentionEntries(
        yield* board([
          itemChanged("beta", ItemInput.ReadyToMerge({ id: "2", title: "PR", url: null, pr: pr(10) })),
        ]),
      );

      assert.deepStrictEqual(
        filterAttention(entries, new Set()).map((entry) => entry.item.id),
        ["2"],
      );
      assert.deepStrictEqual(
        filterAttention(entries, new Set(["beta"])).map((entry) => entry.item.id),
        ["2"],
      );
      assert.deepStrictEqual(filterAttention(entries, new Set(["acme"])), []);
    }),
  );
});
