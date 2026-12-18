import * as Predicate from "effect/Predicate";

import type { RowIndex } from "./row-index.ts";
import { Row } from "./row.ts";

const blockPattern =
  /<!-- decisions:(features|out-of-scope|rows|serves)([^>]*)-->\r?\n([\s\S]*?)<!-- decisions:end -->/g;
const beginMarkPattern = /<!-- decisions:(?!end)/g;
const servesLinePattern = /^Serves:(.*)$/m;

const notice = "<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->";

const idsIn = (text: string) => text.split(/[\s,]+/).filter((id) => id !== "");

export const blocksOf = (text: string) =>
  [...text.matchAll(blockPattern)].map(([, part, mark]) => ({ part, ids: idsIn(mark ?? "") }));

export const marksWithNoEnd = (text: string) =>
  [...text.matchAll(beginMarkPattern)].length - blocksOf(text).length;

/** The IDs of the `Serves:` line. `undefined`: the text has no such line, so it is not a build ticket. */
export const servedIds = (body: string) => {
  const line = servesLinePattern.exec(body)?.[1];
  return line === undefined ? undefined : idsIn(line);
};

const oneLine = (text: string) => text.replaceAll(/\s+/g, " ").trim();

const systemLabels = { shared: "shared", chat: "chat only", afk: "AFK" };

const detailOf = (row: Row) =>
  Row.matchOrElse(
    row,
    {
      feature: ({ answer }) => [answer],
      "prototype-item": ({ aspect }) => [aspect],
      assumption: ({ state }) => [state],
    },
    () => [],
  );

const proofLabel = ({ proof }: Row) =>
  Predicate.isString(proof) ? `proof: ${proof}` : `proof: none, ${oneLine(proof.none)}`;

const renderRow = (row: Row) => {
  const labels = [row.kind.replace("-", " "), ...detailOf(row), systemLabels[row.system], proofLabel(row)];
  const reason = row.reason === undefined ? [] : [`Reason: ${oneLine(row.reason)}`];
  const sources = row.sources.map((source, position) => `[${position + 1}](${source})`).join(" ");
  const fields = [oneLine(row.words), ...reason, ...(sources === "" ? [] : [`Sources: ${sources}`])];
  return `**${row.id}** (${labels.join(", ")}) ${fields.join(" · ")}`;
};

const childGroups = (index: RowIndex, row: Row) =>
  Row.matchOrElse(
    row,
    {
      feature: (feature) => [
        { title: "Acceptance lines", ids: index.linesOf(feature.id).map(({ id }) => id) },
        { title: "Rows that bear on it", ids: feature.bears },
      ],
      journey: (journey) => [{ title: "Features", ids: journey.features }],
    },
    () => [],
  );

const renderId = (index: RowIndex, id: string) => {
  const row = index.byId.get(id);
  return row === undefined ? `**${id}** No row has this ID.` : renderRow(row);
};

const renderWithChildren = (index: RowIndex, id: string) => {
  const row = index.byId.get(id);
  const groups = row === undefined ? [] : childGroups(index, row).filter(({ ids }) => ids.length > 0);
  return [
    `- ${renderId(index, id)}`,
    ...groups.flatMap(({ title, ids }) => [
      `  - ${title}`,
      ...ids.map((child) => `    - ${renderId(index, child)}`),
    ]),
  ];
};

const renderRules = (index: RowIndex) => {
  const rules = index.rows.filter(Row.guards.rule);
  if (rules.length === 0) return [];
  return ["", "Rules for each ticket:", "", ...rules.map((rule) => `- ${renderRow(rule)}`)];
};

const renderBlock = (index: RowIndex, part: string, mark: string, ids: ReadonlyArray<string>) =>
  [
    `<!-- decisions:${part}${mark}-->`,
    notice,
    ...ids.flatMap((id) => renderWithChildren(index, id)),
    ...(part === "serves" ? renderRules(index) : []),
    "<!-- decisions:end -->",
  ].join("\n");

/** Writes each part of a spec file again from the rows. A second call changes nothing. */
export const printSpecFile = (index: RowIndex, text: string) =>
  text.replaceAll(blockPattern, (_block, part: string, mark: string) =>
    renderBlock(index, part, mark, idsIn(mark)),
  );

/** Writes the rows of the `Serves:` line into the body of a build ticket. A body with no part gets one. */
export const printTicketBody = (index: RowIndex, body: string) => {
  const ids = servedIds(body);
  if (ids === undefined) return body;
  const hasPart = blocksOf(body).some(({ part }) => part === "serves");
  if (!hasPart) return `${body.trimEnd()}\n\n${renderBlock(index, "serves", " ", ids)}\n`;
  return body.replaceAll(blockPattern, (block, part: string, mark: string) =>
    part === "serves" ? renderBlock(index, part, mark, ids) : block,
  );
};
