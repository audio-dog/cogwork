import { ResourceReference, type ResourceSystem, type RunPlanWorkContextProse } from "@cogwork/contracts";

const linkPattern = /https?:\/\/[^\s<>()[\]{}|"'`]+/gi;
const trailingPunctuation = /(?<![.,;:!?*_~])[.,;:!?*_~]+$/;
const notionIdPattern = /([0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const notionHosts = new Set(["notion.so", "www.notion.so", "notion.com", "www.notion.com", "app.notion.com"]);
const magicPatternsHosts = new Set(["magicpatterns.com", "www.magicpatterns.com"]);
const magicPatternsProjectHost = /^project-([^.]+)\.magicpatterns\.app$/;
const magicPatternsKinds = new Set(["c", "s", "inspiration", "os"]);

interface Resource {
  readonly id: string;
  readonly anchor: string | undefined;
}

const isNotionHost = (host: string) => notionHosts.has(host) || host.endsWith(".notion.site");

const isPlainHttps = (url: URL) =>
  url.protocol === "https:" && url.username === "" && url.password === "" && url.port === "";

const notionIdOf = (text: string) => notionIdPattern.exec(text)?.[1]?.replaceAll("-", "").toLowerCase();

const pathIdOf = (url: URL) =>
  url.pathname
    .split("/")
    .flatMap((segment) => notionIdOf(segment) ?? [])
    .at(-1);

const notionResourceOf = (url: URL) => {
  if (!isNotionHost(url.hostname)) return undefined;
  const id = notionIdOf(url.searchParams.get("p") ?? "") ?? pathIdOf(url);
  if (id === undefined) return undefined;
  return { id, anchor: notionIdOf(url.hash.slice(1)) };
};

const osFileOf = (url: URL) => url.searchParams.get("file")?.trim() || undefined;

const magicPatternsSiteResourceOf = (url: URL) => {
  if (!magicPatternsHosts.has(url.hostname)) return undefined;
  const [, kind = "", id] = url.pathname.split("/");
  if (!magicPatternsKinds.has(kind) || !id) return undefined;
  return { id, anchor: kind === "os" ? osFileOf(url) : undefined };
};

const magicPatternsProjectResourceOf = (url: URL) => {
  const slug = magicPatternsProjectHost.exec(url.hostname)?.[1];
  return slug === undefined ? undefined : { id: slug, anchor: undefined };
};

const resourceReaders: ReadonlyArray<readonly [ResourceSystem, (url: URL) => Resource | undefined]> = [
  ["notion", notionResourceOf],
  ["magic-patterns", (url) => magicPatternsProjectResourceOf(url) ?? magicPatternsSiteResourceOf(url)],
];

const referenceOf = (system: ResourceSystem, url: URL, { id, anchor }: Resource) => {
  const reference = { system, id, url: url.href };
  return ResourceReference.make(anchor ? { ...reference, anchor } : reference);
};

const referencesAt = (system: ResourceSystem, url: URL, resource: Resource | undefined) =>
  resource ? [referenceOf(system, url, resource)] : [];

const referencesOf = (link: string) => {
  const url = URL.parse(link);
  if (url === null || !isPlainHttps(url)) return [];
  return resourceReaders.flatMap(([system, read]) => referencesAt(system, url, read(url)));
};

// Slack message text escapes `&` as `&amp;`, also inside links.
const linksIn = (text: string) =>
  [...text.matchAll(linkPattern)].map(([link]) =>
    link.replace(trailingPunctuation, "").replaceAll("&amp;", "&"),
  );

const keyOf = ({ system, id, anchor }: ResourceReference) => `${system}:${id}#${anchor ?? ""}`;

const firstByKey = (byKey: Map<string, ResourceReference>, reference: ResourceReference) =>
  byKey.has(keyOf(reference)) ? byKey : byKey.set(keyOf(reference), reference);

export const resourceReferencesOf = (prose: RunPlanWorkContextProse) => [
  ...[prose.body, ...prose.comments.map(({ body }) => body)]
    .flatMap(linksIn)
    .flatMap(referencesOf)
    .reduce(firstByKey, new Map<string, ResourceReference>())
    .values(),
];
