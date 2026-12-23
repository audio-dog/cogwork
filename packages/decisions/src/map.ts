import * as Hash from "effect/Hash";
import * as Schema from "effect/Schema";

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
  read: Schema.String,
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

export const textReadOfTicket = (text: string) => (Hash.string(text) >>> 0).toString(16).padStart(8, "0");

const itemMessages =
  (index: RowIndex) =>
  ({ words, rows, none }: (typeof Item)["Type"]) => [
    ...(rows.length === 0 && none === undefined
      ? [`a statement has no row and no reason: ${words.slice(0, 80)}`]
      : []),
    ...rows
      .filter((id) => !index.byId.has(id))
      .map((id) => `a statement names ${id}, and no row has this ID`),
  ];

const recordFindings =
  (index: RowIndex, tickets: ReadonlyMap<number, MapTicket>) =>
  ({ ticket, read, items }: MapCheck) => {
    const text = tickets.get(ticket)?.text;
    const now = text === undefined ? undefined : textReadOfTicket(text);
    const isStale = now !== undefined && now !== read;
    return [
      ...(text === undefined ? ["the map has no such ticket"] : []),
      ...(isStale ? [`the check read the text ${read}, and the text is now ${now}: compare it again`] : []),
      ...items.flatMap(itemMessages(index)),
    ].map((message) => finding("map", `#${ticket}`, message));
  };

export const mapFindings = (
  index: RowIndex,
  tickets: ReadonlyArray<MapTicket>,
  records: ReadonlyArray<MapCheck>,
) => {
  const compared = new Set(records.map(({ ticket }) => ticket));
  const notCompared = tickets.flatMap(({ number, open, text }) =>
    open || compared.has(number)
      ? []
      : [
          finding(
            "map",
            `#${number}`,
            `no record compares it with the rows: its text is ${textReadOfTicket(text)}`,
          ),
        ],
  );
  return [
    ...notCompared,
    ...records.flatMap(recordFindings(index, new Map(tickets.map((each) => [each.number, each])))),
  ];
};
