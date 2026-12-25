import { describe, expect, it } from "@effect/vitest";

import { digestOf } from "./area.ts";
import { mapFindings, type MapCheck } from "./map.ts";
import { nameDecision, rows } from "./report-fixtures.ts";
import { indexRows } from "./row-index.ts";
import { RowId } from "./row.ts";

const index = indexRows(rows);

const closed = { number: 1525, open: false, text: "A thread keeps its name.\n\nThe maintainer agrees." };

const record: MapCheck = {
  ticket: 1525,
  read: digestOf(closed.text),
  statements: 2,
  items: [{ words: "A thread keeps its name.", rows: [nameDecision.id] }],
};

const messagesOf = (tickets: Parameters<typeof mapFindings>[1], records: ReadonlyArray<MapCheck>) =>
  mapFindings(index, tickets, records).map(({ subject, message }) => `${subject}: ${message}`);

describe("the check of the map against the rows", () => {
  it("has no finding when a record read each closed ticket as it is now", () => {
    expect(messagesOf([closed, { number: 1538, open: true, text: "Write the spec." }], [record])).toEqual([]);
  });

  it("shows a closed ticket that has no record, with the text to record", () => {
    expect(messagesOf([closed], [])).toEqual([
      `#1525: no record compares it with the rows: its text is ${record.read}`,
    ]);
  });

  it("shows a ticket whose text changed after the check", () => {
    const changed = { ...closed, text: `${closed.text}\n\nA new comment.` };

    expect(messagesOf([changed], [record])).toEqual([
      `#1525: the check read the text ${record.read}, and the text is now ${digestOf(changed.text)}: compare it again`,
    ]);
  });

  it("shows a record of a ticket that the map does not have, and an open ticket whose record is old", () => {
    const open = { ...closed, open: true, text: `${closed.text}\n\nInput from a different ticket.` };

    expect(messagesOf([], [record])).toEqual(["#1525: the map has no such ticket"]);
    expect(messagesOf([open], [])).toEqual([]);
    expect(messagesOf([open], [record])).toEqual([
      `#1525: the check read the text ${record.read}, and the text is now ${digestOf(open.text)}: compare it again`,
    ]);
  });

  it("shows a statement that names no row and gives no reason, and a row that does not exist", () => {
    const open = { ...record, items: [{ words: "A fork point is the end of a turn.", rows: [] }] };
    const unknown = {
      ...record,
      items: [{ words: "A thread keeps its name.", rows: [RowId.make("ZZ-99")] }],
    };
    const withReason = {
      ...record,
      items: [{ words: "The run took 48 seconds.", rows: [], none: "A fact of one run." }],
    };

    expect(messagesOf([closed], [open])).toEqual([
      "#1525: a statement has no row and no reason: A fork point is the end of a turn.",
    ]);
    expect(messagesOf([closed], [unknown])).toEqual([
      "#1525: a statement names ZZ-99, and no row has this ID",
    ]);
    expect(messagesOf([closed], [withReason])).toEqual([]);
  });
});
