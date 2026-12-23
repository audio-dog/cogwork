const groups = [
  { group: "data", title: "The data of a row is wrong" },
  { group: "spec", title: "Decided, and not in a spec" },
  { group: "ticket", title: "In a spec, and in no build ticket" },
  { group: "merge", title: "In a build ticket, and in no merged pull request" },
  { group: "proof", title: "No proof of the kind that the row names" },
  { group: "ticket-ids", title: "A build ticket names no ID, or an ID that no row has" },
  { group: "ticket-size", title: "The body of a build ticket is too large for an issue" },
  { group: "ticket-blocker", title: "A build ticket does not say what a blocker gives" },
  {
    group: "ticket-screen",
    title: "A build ticket with no screen serves a row that needs a picture compare",
  },
  { group: "reference", title: "The pull request does not say what it took from a file of t3code" },
  {
    group: "unlisted",
    title: "No feature lists the row, no `rows` part names it, and it is not a rule for each ticket",
  },
  {
    group: "prototype-line",
    title: "No acceptance line cites the row: a prototype row of behaviour or state",
  },
  {
    group: "prototype-picture",
    title: "The prototype row of words or layout has no picture compare that agrees",
  },
  { group: "assumption", title: "The assumption is open" },
  {
    group: "live-run",
    title: "Each feature of the journey is merged, and a Harness has no live run that passed",
  },
  { group: "view", title: "A printed view does not agree with its rows" },
  { group: "map", title: "A ticket of the map is not compared with the rows as it is now" },
  { group: "plan", title: "The areas do not split the features, the rows or the IDs" },
  { group: "area-row", title: "The area does not place a row that is its work" },
  {
    group: "feature-line",
    title: "A feature lists the row, and no acceptance line of that feature cites it",
  },
  { group: "line-form", title: "An acceptance line has no source, or a form that a Scenario cannot run" },
  {
    group: "audit",
    title: "The audit of a feature, or of the rows of an area with no feature, is not clean",
  },
] as const;

export type FindingGroup = (typeof groups)[number]["group"];

export interface Finding {
  readonly group: FindingGroup;
  readonly subject: string;
  readonly message: string;
}

export const finding = (group: FindingGroup, subject: string, message: string) => ({
  group,
  subject,
  message,
});

const renderGroup = (title: string, findings: ReadonlyArray<Finding>) => {
  if (findings.length === 0) return [];
  const width = Math.max(...findings.map(({ subject }) => subject.length));
  return [
    `${title} (${findings.length})`,
    ...findings.map(({ subject, message }) => `  ${subject.padEnd(width)}  ${message}`),
    "",
  ];
};

export const renderFindings = (scope: string, findings: ReadonlyArray<Finding>) => {
  if (findings.length === 0) return `${scope}: no gap.`;
  const byGroup = Map.groupBy(findings, ({ group }) => group);
  return [
    `${scope}: ${findings.length} gap(s).`,
    "",
    ...groups.flatMap(({ group, title }) => renderGroup(title, byGroup.get(group) ?? [])),
  ]
    .join("\n")
    .trimEnd();
};
