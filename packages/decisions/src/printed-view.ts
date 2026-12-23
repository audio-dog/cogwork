import * as Predicate from "effect/Predicate";

import type { RowIndex, SpecName } from "./row-index.ts";
import { Row } from "./row.ts";

export interface SpecFile {
  readonly spec: SpecName;
  readonly path: string;
  readonly text: string;
}

const blockPattern =
  /<!-- decisions:(features|out-of-scope|rows|serves)([^>]*)-->\r?\n((?:(?!<!-- decisions:)[\s\S])*?)<!-- decisions:end -->/g;
const beginMarkPattern = /<!-- decisions:(?!end)/g;
const fencePattern = /^(```|~~~)[\s\S]*?^\1/gm;
const servesLinePattern = /^[ \t]*(?:[-*][ \t]+)?\**serves\**[ \t]*:\**(.*)$/gim;
const idEdgePattern = /^[`*]+|[`*.]+$/g;

const notice = "<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->";

export const idsIn = (text: string) =>
  text
    .split(/[\s,]+/)
    .values()
    .map((id) => id.replaceAll(idEdgePattern, ""))
    .filter((id) => id !== "")
    .toArray();

export const withoutFences = (text: string) => text.replaceAll(fencePattern, "");

export const blocksOf = (text: string) =>
  [...text.matchAll(blockPattern)].map(([, part, mark]) => ({ part, ids: idsIn(mark ?? "") }));

export const marksWithNoEnd = (text: string) =>
  [...text.matchAll(beginMarkPattern)].length - blocksOf(text).length;

export const servedIds = (body: string) => {
  const lines = [...withoutFences(body).matchAll(servesLinePattern)];
  return lines.length === 0 ? undefined : lines.flatMap(([, ids]) => idsIn(ids ?? ""));
};

// Words that hold a mark would end the part early, and the next print would then change the text again.
const oneLine = (text: string) => text.replaceAll("<!--", "&lt;!--").replaceAll(/\s+/g, " ").trim();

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

type RowsFiles = ReadonlyMap<string, string>;

const noRowsFiles: RowsFiles = new Map();

const renderChildren = (index: RowIndex, rowsFiles: RowsFiles, ids: ReadonlyArray<string>) => [
  ...ids
    .values()
    .filter((id) => !rowsFiles.has(id))
    .map((id) => `    - ${renderId(index, id)}`),
  ...[...new Set(ids.flatMap((id) => rowsFiles.get(id) ?? []))].map(
    (place) => `    - In ${place}: ${ids.filter((id) => rowsFiles.get(id) === place).join(", ")}`,
  ),
];

export const referenceFolder = ".repos/t3code";

const renderReference = (row: Row | undefined) => {
  if (row === undefined || !Row.guards.feature(row)) return [];
  const files = row.files ?? [];
  return [
    ...(row.does === undefined ? [] : [`  - In t3code: ${oneLine(row.does)}`]),
    ...(files.length === 0
      ? []
      : [
          "  - Files of t3code to read before the build",
          ...files.map((file) => `    - \`${referenceFolder}/${file}\``),
        ]),
  ];
};

const renderWithChildren = (index: RowIndex, rowsFiles: RowsFiles, id: string) => {
  const row = index.byId.get(id);
  const groups = row === undefined ? [] : childGroups(index, row).filter(({ ids }) => ids.length > 0);
  return [
    `- ${renderId(index, id)}`,
    ...renderReference(row),
    ...groups.flatMap(({ title, ids }) => [`  - ${title}`, ...renderChildren(index, rowsFiles, ids)]),
  ];
};

const featureOfLine = (index: RowIndex) => (id: string) => {
  const row = index.byId.get(id);
  return row !== undefined && Row.guards["acceptance-line"](row) ? [row.feature] : [];
};

// A ticket that names lines and not their feature builds a part of the feature.
const renderFeaturesOfLines = (index: RowIndex, ids: ReadonlyArray<string>) =>
  [...new Set(ids.flatMap(featureOfLine(index)))]
    .filter((feature) => !ids.includes(feature))
    .flatMap((feature) => [
      `- A part of ${renderId(index, feature)}`,
      ...renderReference(index.byId.get(feature)),
    ]);

const renderRules = (index: RowIndex) => {
  const rules = index.rows.filter(Row.guards.rule);
  if (rules.length === 0) return [];
  return ["", "Rules for each ticket:", "", ...rules.map((rule) => `- ${renderRow(rule)}`)];
};

const renderBlock = (
  index: RowIndex,
  part: string,
  mark: string,
  ids: ReadonlyArray<string>,
  rowsFiles = noRowsFiles,
) =>
  [
    `<!-- decisions:${part}${mark}-->`,
    notice,
    ...(part === "serves" ? renderFeaturesOfLines(index, ids) : []),
    ...ids.flatMap((id) => renderWithChildren(index, rowsFiles, id)),
    ...(part === "serves" ? renderRules(index) : []),
    "<!-- decisions:end -->",
  ].join("\n");

export const fileNameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

const linkTo = (file: string) => `[${file}](${file})`;

const rowsPartFiles = (specFiles: ReadonlyArray<SpecFile>) =>
  new Map(
    specFiles.flatMap(({ path, text }) =>
      blocksOf(text)
        .filter(({ part }) => part === "rows")
        .flatMap(({ ids }) => ids.map((id) => [id, linkTo(fileNameOf(path))] as const)),
    ),
  );

export const printSpecFiles = (index: RowIndex, specFiles: ReadonlyArray<SpecFile>) => {
  const rowsFilesOf = new Map(
    Map.groupBy(specFiles, ({ spec }) => spec)
      .entries()
      .map(([spec, files]) => [spec, rowsPartFiles(files)] as const),
  );
  return specFiles.map((file) => ({
    ...file,
    printed: file.text.replaceAll(blockPattern, (_block, part: string, mark: string) =>
      renderBlock(index, part, mark, idsIn(mark), rowsFilesOf.get(file.spec)),
    ),
  }));
};

export interface NamedTicket {
  readonly label: string;
  readonly body: string;
}

// A row that a different ticket names in its `Serves:` line has its words there.
export const namedInOtherTickets = (tickets: ReadonlyArray<NamedTicket>) => {
  const named = tickets.flatMap(({ label, body }) =>
    (servedIds(body) ?? []).map((id) => [id, label] as const),
  );
  return (label: string): RowsFiles => new Map(named.filter(([, other]) => other !== label));
};

export const printTicketBody = (index: RowIndex, body: string, elsewhere: RowsFiles = noRowsFiles) => {
  const ids = servedIds(body);
  if (ids === undefined) return body;
  const hasPart = blocksOf(body).some(({ part }) => part === "serves");
  if (!hasPart) return `${body.trimEnd()}\n\n${renderBlock(index, "serves", " ", ids, elsewhere)}\n`;
  return body.replaceAll(blockPattern, (block, part: string, mark: string) =>
    part === "serves" ? renderBlock(index, part, mark, ids, elsewhere) : block,
  );
};
