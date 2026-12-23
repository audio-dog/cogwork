import * as Predicate from "effect/Predicate";

import { type RowIndex, rowsOf, type SpecName } from "./row-index.ts";
import { type Feature, needsPicture, type ProofKind, proofKindOf, Row } from "./row.ts";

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
const noScreenPattern = /^[ \t]*(?:[-*][ \t]+)?\**screen\**[ \t]*:\**[ \t]*none\b/im;

const notice = "<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->";

// oxfmt changes the text of a row (`*x*` to `_x_`), and the printed view is then stale. It honours these marks.
const formatOff = "<!-- prettier-ignore-start -->";
const formatOn = "<!-- prettier-ignore-end -->";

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

export const hasNoScreen = (body: string) => noScreenPattern.test(withoutFences(body));

// Words that hold a mark would end the part early, and the next print would then change the text again.
const oneLine = (text: string) => text.replaceAll("<!--", "&lt;!--").replaceAll(/\s+/g, " ").trim();

const ruleLabelOf = (when: string) =>
  when === "feature" ? "for a ticket that builds a feature" : `for a ticket with a row of ${when}`;

const systemLabels = { shared: "shared", chat: "chat only", afk: "AFK" };

const detailOf = (row: Row) =>
  Row.matchOrElse(
    row,
    {
      feature: ({ answer }) => [answer],
      "prototype-item": ({ aspect }) => [aspect],
      assumption: ({ state }) => [state],
      rule: ({ when }) => (when === undefined ? [] : [ruleLabelOf(when)]),
    },
    () => [],
  );

const proofLabel = ({ proof }: Row) =>
  Predicate.isString(proof) ? `proof: ${proof}` : `proof: none, ${oneLine(proof.none)}`;

const renderRow = (row: Row) => {
  const labels = [row.kind.replace("-", " "), ...detailOf(row), systemLabels[row.system], proofLabel(row)];
  const reasonText = oneLine(row.reason ?? "");
  const reason = reasonText === "" ? [] : [`Reason: ${reasonText}`];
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

type Places = ReadonlyMap<string, string>;

const noPlaces: Places = new Map();

interface View {
  readonly index: RowIndex;
  readonly places: Places;
  readonly own?: ReadonlySet<string>;
  readonly noScreen?: boolean;
}

const otherFeatures = ({ own }: View, features: ReadonlyArray<Feature>) =>
  own === undefined ? [] : features.filter(({ id }) => !own.has(id));

const manyFeatures = 6;

const isMany = (others: ReadonlyArray<Feature>) => others.length > manyFeatures;

const alsoOfTexts: ReadonlyArray<{
  readonly applies: (others: ReadonlyArray<Feature>) => boolean;
  readonly text: (others: ReadonlyArray<Feature>) => string;
}> = [
  { applies: (others) => others.length === 0, text: () => "" },
  { applies: isMany, text: (others) => ` · Also of ${others.length} other features` },
  { applies: () => true, text: (others) => ` · Also of ${others.map(({ id }) => id).join(", ")}` },
];

const alsoOf = (view: View, features: ReadonlyArray<Feature>) => {
  const others = otherFeatures(view, features);
  return alsoOfTexts.find(({ applies }) => applies(others))?.text(others) ?? "";
};

const namedOthers = (view: View, features: ReadonlyArray<Feature>) => {
  const others = otherFeatures(view, features);
  return isMany(others) ? [] : others;
};

const renderId = (view: View, id: string) => {
  const row = view.index.byId.get(id);
  return row === undefined
    ? `**${id}** No row has this ID.`
    : `${renderRow(row)}${alsoOf(view, view.index.listedBy(id))}`;
};

const renderChildren = (view: View, ids: ReadonlyArray<string>) => [
  ...ids
    .values()
    .filter((id) => !view.places.has(id))
    .map((id) => `    - ${renderId(view, id)}`),
  ...[...new Set(ids.flatMap((id) => view.places.get(id) ?? []))].map(
    (place) => `    - In ${place}: ${ids.filter((id) => view.places.get(id) === place).join(", ")}`,
  ),
];

const referenceFolder = ".repos/t3code";

const renderReference = (view: View, row: Row | undefined) => {
  if (row === undefined || !Row.guards.feature(row)) return [];
  const files = row.files ?? [];
  return [
    ...(row.does === undefined ? [] : [`  - In t3code: ${oneLine(row.does)}`]),
    ...(files.length === 0
      ? []
      : [
          "  - Files of t3code to read before the build",
          ...files.map(
            (file) => `    - \`${referenceFolder}/${file}\`${alsoOf(view, view.index.readersOf(file))}`,
          ),
        ]),
  ];
};

const renderWithChildren = (view: View, id: string) => {
  const row = view.index.byId.get(id);
  const groups = row === undefined ? [] : childGroups(view.index, row).filter(({ ids }) => ids.length > 0);
  return [
    `- ${renderId(view, id)}`,
    ...renderReference(view, row),
    ...groups.flatMap(({ title, ids }) => [`  - ${title}`, ...renderChildren(view, ids)]),
  ];
};

const featureOfLine = (index: RowIndex) => (id: string) => {
  const row = index.byId.get(id);
  return row !== undefined && Row.guards["acceptance-line"](row) ? [row.feature] : [];
};

const partFeaturesOf = (index: RowIndex, ids: ReadonlyArray<string>) =>
  [...new Set(ids.flatMap(featureOfLine(index)))].filter((feature) => !ids.includes(feature));

const noOtherTicket = "no other ticket";

const renderSeam = (view: View, own: ReadonlySet<string>, feature: Feature) => {
  const atTheSeam = view.index
    .linesOf(feature.id)
    .filter(({ id, cites }) => !own.has(id) && cites.some((cited) => own.has(cited)));
  if (atTheSeam.length === 0) return [];
  const byTicket = Map.groupBy(atTheSeam, ({ id }) => view.places.get(id) ?? noOtherTicket);
  return [
    "  - Lines of the feature that cite a row of this ticket, and that this ticket does not build. A control of this part whose action is one of these lines is enabled, shows its tooltip, and does nothing at a click",
    ...[...byTicket].flatMap(([ticket, lines]) => [
      `    - In ${ticket}`,
      ...lines.map(({ id, words }) => `      - **${id}** ${oneLine(words)}`),
    ]),
  ];
};

const renderFeaturesOfLines = (view: View, ids: ReadonlyArray<string>, own: ReadonlySet<string>) =>
  rowsOf(view.index, partFeaturesOf(view.index, ids))
    .filter(Row.guards.feature)
    .flatMap((feature) => [
      `- A part of ${renderId(view, feature.id)}`,
      ...renderReference(view, feature),
      ...renderSeam(view, own, feature),
    ]);

export const ownFeaturesOf = (index: RowIndex, ids: ReadonlyArray<string>) =>
  rowsOf(index, [...ids, ...partFeaturesOf(index, ids)]).filter(Row.guards.feature);

const printedRowsOf = ({ index, places }: View, ids: ReadonlyArray<string>) => {
  const children = rowsOf(index, ids)
    .filter(Row.guards.feature)
    .flatMap((feature) => childGroups(index, feature).flatMap((group) => group.ids))
    .filter((id) => !places.has(id));
  return rowsOf(index, [...new Set([...ids, ...children])]);
};

const hasProof = (kind: ProofKind) => (row: Row) => proofKindOf(row) === kind;

const owedProofs: ReadonlyArray<{ readonly applies: (row: Row) => boolean; readonly title: string }> = [
  { applies: hasProof("scenario"), title: "A Scenario has the row as a tag or as a step" },
  { applies: hasProof("harness-case"), title: "A case of the Harness test set names the row" },
  { applies: hasProof("module-test"), title: "A test of a module names the row" },
  { applies: hasProof("structure-check"), title: "A structure check names the row" },
  { applies: hasProof("document"), title: "A document has the row in a `Proves:` line" },
];

const pictureProofs = (view: View) => {
  const buildsAFeature = (view.own?.size ?? 0) > 0;
  const hasABuiltTwin = ({ id }: Row) =>
    otherFeatures(view, view.index.listedBy(id)).some(({ answer }) => answer === "In");
  const isShared = (row: Row) => view.places.has(row.id) || (buildsAFeature && hasABuiltTwin(row));
  return [
    {
      applies: (row: Row) => needsPicture(row) && !isShared(row),
      title: "A picture compare of the built screen and the prototype agrees",
    },
    {
      applies: (row: Row) => needsPicture(row) && isShared(row),
      title:
        "A picture compare agrees for the part of the row that this ticket builds. A different ticket builds a part of the row also: the ticket that builds the last part writes the result",
    },
  ];
};

const idsWith = (rows: ReadonlyArray<Row>, applies: (row: Row) => boolean) =>
  rows.flatMap((row) => (applies(row) ? [row.id] : []));

const renderProof = (rows: ReadonlyArray<Row>) => (proof: (typeof owedProofs)[number]) => {
  const ids = idsWith(rows, proof.applies);
  return ids.length === 0 ? [] : [`- ${proof.title}: ${ids.join(", ")}`];
};

const renderProofs = (view: View, rows: ReadonlyArray<Row>) => {
  const pictures = view.noScreen === true ? [] : pictureProofs(view);
  const owed = [...owedProofs, ...pictures].flatMap(renderProof(rows));
  if (owed.length === 0) return [];
  return [
    "Proof that this ticket owes. A proof that exists stays green. A proof that does not exist is this ticket's to add.",
    "",
    ...owed,
    "",
  ];
};

const renderOtherFeatures = (view: View, own: ReadonlyArray<Feature>, rows: ReadonlyArray<Row>) => {
  const named = [
    ...rows.flatMap(({ id }) => namedOthers(view, view.index.listedBy(id))),
    ...own.flatMap((feature) =>
      (feature.files ?? []).flatMap((file) => namedOthers(view, view.index.readersOf(file))),
    ),
  ];
  const others = [...new Map(named.map((feature) => [feature.id, feature])).values()];
  const hasAMark =
    rows.some(({ id }) => otherFeatures(view, view.index.listedBy(id)).length > 0) ||
    own.some((feature) =>
      (feature.files ?? []).some((file) => otherFeatures(view, view.index.readersOf(file)).length > 0),
    );
  if (!hasAMark) return [];
  return [
    "",
    'A row or a file above that has "Also of" is also of a feature that this ticket does not build. Build from it only what the lines and the rows of this ticket need.',
    ...(others.length === 0
      ? []
      : ["", ...others.map(({ id, answer, words }) => `- **${id}** (${answer}) ${oneLine(words)}`)]),
  ];
};

type Rule = Extract<Row, { readonly kind: "rule" }>;

interface TicketRows {
  readonly rows: ReadonlyArray<Row>;
  readonly buildsAFeature: boolean;
  readonly hasAScreen: boolean;
}

const hasARowWith =
  (kind: ProofKind) =>
  ({ rows }: TicketRows) =>
    rows.some(hasProof(kind));

const ruleScopes: Record<NonNullable<Rule["when"]>, (ticket: TicketRows) => boolean> = {
  feature: ({ buildsAFeature }) => buildsAFeature,
  "prototype-item": ({ rows, hasAScreen }) => hasAScreen && rows.some(Row.guards["prototype-item"]),
  scenario: hasARowWith("scenario"),
  "harness-case": hasARowWith("harness-case"),
  "module-test": hasARowWith("module-test"),
  "structure-check": hasARowWith("structure-check"),
  document: hasARowWith("document"),
};

const isForTheTicket = (index: RowIndex, ticket: TicketRows) => (rule: Rule) =>
  rule.when === undefined ? index.listedBy(rule.id).length === 0 : ruleScopes[rule.when](ticket);

const renderRules = (index: RowIndex, ids: ReadonlyArray<string>, ticket: TicketRows) => {
  const ofParts = rowsOf(index, partFeaturesOf(index, ids))
    .filter(Row.guards.feature)
    .flatMap(({ bears }) => rowsOf(index, bears))
    .filter(Row.guards.rule);
  const forTheTicket = index.rows.filter(Row.guards.rule).filter(isForTheTicket(index, ticket));
  const rules = [...new Set([...forTheTicket, ...ofParts])];
  if (rules.length === 0) return [];
  return ["", "Rules for this ticket:", "", ...rules.map((rule) => `- ${renderRow(rule)}`)];
};

const citedIdsOf = (index: RowIndex, ids: ReadonlyArray<string>) => {
  const cited = rowsOf(index, ids)
    .filter(Row.guards["acceptance-line"])
    .flatMap(({ cites }) => cites);
  return [...new Set<string>(cited)].filter((id) => !ids.includes(id));
};

const renderCited = (view: View, cited: ReadonlyArray<string>) =>
  cited.length === 0
    ? []
    : ["- Rows that the lines of this ticket cite", ...cited.map((id) => `  - ${renderId(view, id)}`)];

const renderServes = (base: View, ids: ReadonlyArray<string>) => {
  const own = ownFeaturesOf(base.index, ids);
  const view = { ...base, own: new Set(own.map(({ id }) => id)) };
  const rows = printedRowsOf(view, ids);
  const cited = citedIdsOf(view.index, ids);
  return [
    ...renderProofs(view, rows),
    ...renderFeaturesOfLines(view, ids, new Set([...ids, ...cited])),
    ...ids.flatMap((id) => renderWithChildren(view, id)),
    ...renderCited(view, cited),
    ...renderOtherFeatures(view, own, rows),
    ...renderRules(view.index, ids, {
      rows: [...rows, ...rowsOf(view.index, cited)],
      buildsAFeature: own.length > 0,
      hasAScreen: view.noScreen !== true,
    }),
  ];
};

const renderBlock = (view: View, part: string, mark: string, ids: ReadonlyArray<string>) => {
  const body =
    part === "serves" ? renderServes(view, ids) : ids.flatMap((id) => renderWithChildren(view, id));
  return [
    `<!-- decisions:${part}${mark}-->`,
    notice,
    ...(body.length === 0 ? [] : [formatOff, ...body, formatOn]),
    "<!-- decisions:end -->",
  ].join("\n");
};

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
  const placesOf = new Map(
    Map.groupBy(specFiles, ({ spec }) => spec)
      .entries()
      .map(([spec, files]) => [spec, rowsPartFiles(files)] as const),
  );
  return specFiles.map((file) => ({
    ...file,
    printed: file.text.replaceAll(blockPattern, (_block, part: string, mark: string) =>
      renderBlock({ index, places: placesOf.get(file.spec) ?? noPlaces }, part, mark, idsIn(mark)),
    ),
  }));
};

interface NamedTicket {
  readonly label: string;
  readonly body: string;
}

export const namedInOtherTickets = (tickets: ReadonlyArray<NamedTicket>) => {
  const named = tickets.flatMap(({ label, body }) =>
    (servedIds(body) ?? []).map((id) => [id, label] as const),
  );
  return (label: string) => new Map(named.filter(([, other]) => other !== label));
};

export const printTicketBody = (index: RowIndex, body: string, elsewhere: Places = noPlaces) => {
  const ids = servedIds(body);
  if (ids === undefined) return body;
  const hasPart = blocksOf(body).some(({ part }) => part === "serves");
  const view = { index, places: elsewhere, noScreen: hasNoScreen(body) };
  if (!hasPart) return `${body.trimEnd()}\n\n${renderBlock(view, "serves", " ", ids)}\n`;
  return body.replaceAll(blockPattern, (block, part: string, mark: string) =>
    part === "serves" ? renderBlock(view, part, mark, ids) : block,
  );
};
