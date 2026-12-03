import { ResourceReference, type RunPlanWorkContextProse } from "@cogwork/contracts";

const linkPattern = /https?:\/\/[^\s<>()[\]{}|"'`]+/gi;
const trailingPunctuation = /(?<![.,;:!?*_~])[.,;:!?*_~]+$/;
const notionIdPattern = /([0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const notionHosts = new Set(["notion.so", "www.notion.so", "notion.com", "www.notion.com", "app.notion.com"]);

const isNotionHost = (host: string) => notionHosts.has(host) || host.endsWith(".notion.site");

const isNotionLink = (url: URL) =>
  url.protocol === "https:" &&
  url.username === "" &&
  url.password === "" &&
  url.port === "" &&
  isNotionHost(url.hostname);

const notionIdOf = (text: string) => notionIdPattern.exec(text)?.[1]?.replaceAll("-", "").toLowerCase();

const pathIdOf = (url: URL) =>
  url.pathname
    .split("/")
    .flatMap((segment) => notionIdOf(segment) ?? [])
    .at(-1);

const notionReferenceOf = (link: string) => {
  const url = URL.parse(link);
  if (url === null || !isNotionLink(url)) return [];
  const id = notionIdOf(url.searchParams.get("p") ?? "") ?? pathIdOf(url);
  if (id === undefined) return [];
  const anchor = notionIdOf(url.hash.slice(1));
  const reference = { system: "notion", id, url: url.href } as const;
  return [ResourceReference.make(anchor ? { ...reference, anchor } : reference)];
};

// Slack message text escapes `&` as `&amp;`, also inside links.
const linksIn = (text: string) =>
  [...text.matchAll(linkPattern)].map(([link]) =>
    link.replace(trailingPunctuation, "").replaceAll("&amp;", "&"),
  );

const keyOf = ({ id, anchor }: ResourceReference) => `${id}#${anchor ?? ""}`;

const firstByKey = (byKey: Map<string, ResourceReference>, reference: ResourceReference) =>
  byKey.has(keyOf(reference)) ? byKey : byKey.set(keyOf(reference), reference);

export const resourceReferencesOf = (prose: RunPlanWorkContextProse) => [
  ...[prose.body, ...prose.comments.map(({ body }) => body)]
    .flatMap(linksIn)
    .flatMap(notionReferenceOf)
    .reduce(firstByKey, new Map<string, ResourceReference>())
    .values(),
];
