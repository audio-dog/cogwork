import { ResourceReference, type RunPlanWorkContextProse } from "@cogwork/contracts";

const linkPattern = /https?:\/\/[^\s<>()[\]{}|"'`]+/gi;
const trailingPunctuation = /[.,;:!?*_~]+$/;
const notionIdPattern = /([0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const notionHosts = new Set(["notion.so", "www.notion.so", "notion.com", "www.notion.com", "app.notion.com"]);

const isNotionHost = (host: string) => notionHosts.has(host) || host.endsWith(".notion.site");

const notionIdOf = (text: string) => notionIdPattern.exec(text)?.[1]?.replaceAll("-", "").toLowerCase();

const pathIdOf = (url: URL) =>
  url.pathname
    .split("/")
    .flatMap((segment) => notionIdOf(segment) ?? [])
    .at(-1);

const notionReferenceOf = (link: string) => {
  const url = URL.parse(link);
  if (url === null || !isNotionHost(url.hostname)) return [];
  const id = notionIdOf(url.searchParams.get("p") ?? "") ?? pathIdOf(url);
  if (id === undefined) return [];
  const anchor = notionIdOf(url.hash.slice(1));
  return [ResourceReference.make({ system: "notion", id, url: link, ...(anchor ? { anchor } : {}) })];
};

const linksIn = (text: string) =>
  [...text.matchAll(linkPattern)].map(([link]) => link.replace(trailingPunctuation, ""));

const keyOf = ({ system, id, anchor }: ResourceReference) => `${system}:${id}#${anchor ?? ""}`;

export const resourceReferencesOf = (prose: RunPlanWorkContextProse) => {
  const references = [prose.body, ...prose.comments.map(({ body }) => body)]
    .flatMap(linksIn)
    .flatMap(notionReferenceOf);
  return [...new Map(references.map((reference) => [keyOf(reference), reference])).values()];
};
