// PROTOTYPE — throwaway (#1739).
import { settingDefinitions, settingRowId, type SettingsPageId } from "./settings-prototype-definitions";
import { settingsPageIds, settingsPages } from "./settings-prototype-pages";

export interface SettingsSearchItem {
  readonly id: string;
  readonly targetId: string;
  readonly title: string;
  readonly page: SettingsPageId;
  readonly sectionTitle: string;
  readonly searchTerms: ReadonlyArray<string>;
}

const definitionItems = (page: SettingsPageId, sectionId: string, sectionTitle: string) =>
  settingDefinitions
    .filter((definition) => definition.page === page && definition.section === sectionId)
    .map((definition): SettingsSearchItem => ({
      id: settingRowId(definition.key),
      targetId: definition.searchTargetId ?? settingRowId(definition.key),
      title: definition.title,
      page,
      sectionTitle,
      searchTerms: [definition.key, definition.searchTerms ?? ""],
    }));

export const settingsSearchItems: ReadonlyArray<SettingsSearchItem> = settingsPageIds.flatMap((page) =>
  settingsPages[page].sections.flatMap((section) => [
    ...definitionItems(page, section.id, section.title),
    ...(section.customTargets ?? []).map((target): SettingsSearchItem => ({
      id: target.id,
      targetId: target.id,
      title: target.title,
      page,
      sectionTitle: section.title,
      searchTerms: [target.searchTerms ?? ""],
    })),
  ]),
);

const placedKeys = new Set(settingsSearchItems.map((item) => item.id));

export const settingKeysWithNoPlace = settingDefinitions
  .filter((definition) => !placedKeys.has(settingRowId(definition.key)))
  .map((definition) => definition.key);

export const searchResultBreadcrumb = (item: SettingsSearchItem) =>
  `${settingsPages[item.page].label} › ${item.sectionTitle}`;

const normalizeSearchText = (text: string) => text.toLowerCase().trim().replaceAll(/\s+/g, " ");

const titleRanks: ReadonlyArray<{
  readonly rank: number;
  readonly matches: (title: string, query: string, tokens: ReadonlyArray<string>) => boolean;
}> = [
  { rank: 5, matches: (title, query) => title === query },
  { rank: 4, matches: (title, query) => title.startsWith(query) },
  { rank: 3, matches: (title, query) => title.includes(query) },
  { rank: 2, matches: (title, _query, tokens) => tokens.every((token) => title.includes(token)) },
];

const titleMatchRank = (title: string, query: string, tokens: ReadonlyArray<string>) =>
  titleRanks.find((candidate) => candidate.matches(title, query, tokens))?.rank ?? 0;

function rankedMatch(
  item: SettingsSearchItem,
  index: number,
  normalizedQuery: string,
  tokens: ReadonlyArray<string>,
) {
  const title = normalizeSearchText(item.title);
  const fields = [
    title,
    normalizeSearchText(settingsPages[item.page].label),
    normalizeSearchText(item.sectionTitle),
    ...item.searchTerms.map(normalizeSearchText),
  ];
  if (!tokens.every((token) => fields.some((field) => field.includes(token)))) return [];
  const fieldRank = fields.some((field) => field.includes(normalizedQuery)) ? 1 : 0;
  return [{ item, index, rank: Math.max(titleMatchRank(title, normalizedQuery, tokens), fieldRank) }];
}

export function searchSettings(query: string): ReadonlyArray<SettingsSearchItem> {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length === 0) return [];
  const tokens = normalizedQuery.split(" ");
  return settingsSearchItems
    .flatMap((item, index) => rankedMatch(item, index, normalizedQuery, tokens))
    .toSorted((left, right) => right.rank - left.rank || left.index - right.index)
    .map(({ item }) => item);
}
