import * as Schema from "effect/Schema";

import { digestOf } from "./area.ts";
import { finding } from "./finding.ts";
import type { RowIndex } from "./row-index.ts";
import { RowId } from "./row.ts";

const Item = Schema.Struct({
  words: Schema.NonEmptyString,
  rows: Schema.Array(RowId),
  none: Schema.optionalKey(Schema.NonEmptyString),
});

export const MapCheck = Schema.Struct({
  ticket: Schema.Int,
  read: Schema.NonEmptyString,
  statements: Schema.Int,
  items: Schema.Array(Item),
});
export type MapCheck = typeof MapCheck.Type;

export const MapCheckFile = Schema.fromJsonString(Schema.Array(MapCheck));

export interface MapTicket {
  readonly number: number;
  readonly open: boolean;
  readonly text: string;
}

const itemMessages =
  (index: RowIndex) =>
  ({ words, rows, none }: (typeof Item)["Type"]) => {
    const hasNoRowAndNoReason = rows.length === 0 && none === undefined;
    return [
      ...(hasNoRowAndNoReason ? [`a statement has no row and no reason: ${words.slice(0, 80)}`] : []),
      ...rows
        .filter((id) => !index.byId.has(id))
        .map((id) => `a statement names ${id}, and no row has this ID`),
    ];
  };

const textFaults = (read: string, ticket: MapTicket | undefined) => {
  if (ticket === undefined) return ["the map has no such ticket"];
  const now = digestOf(ticket.text);
  return now === read
    ? []
    : [`the check read the text ${read}, and the text is now ${now}: compare it again`];
};

const recordFindings =
  (index: RowIndex, tickets: ReadonlyMap<number, MapTicket>) =>
  ({ ticket, read, items }: MapCheck) =>
    [...textFaults(read, tickets.get(ticket)), ...items.flatMap(itemMessages(index))].map((message) =>
      finding("map", `#${ticket}`, message),
    );

export const mapFindings = (
  index: RowIndex,
  tickets: ReadonlyArray<MapTicket>,
  records: ReadonlyArray<MapCheck>,
) => {
  const compared = new Set(records.map(({ ticket }) => ticket));
  const needsARecord = ({ number, open }: MapTicket) => !open && !compared.has(number);
  const notCompared = tickets.flatMap((ticket) =>
    !needsARecord(ticket)
      ? []
      : [
          finding(
            "map",
            `#${ticket.number}`,
            `no record compares it with the rows: its text is ${digestOf(ticket.text)}`,
          ),
        ],
  );
  return [
    ...notCompared,
    ...records.flatMap(recordFindings(index, new Map(tickets.map((each) => [each.number, each])))),
  ];
};
