import { ResourceReference } from "@cogwork/contracts";

const siteHosts = new Set(["magicpatterns.com", "www.magicpatterns.com"]);
const projectHost = /^project-([^.]+)\.magicpatterns\.app$/;

const noAnchor = () => null;
const anchorReaderByKind = new Map<string, (url: URL) => string | null>([
  ["c", noAnchor],
  ["s", noAnchor],
  ["inspiration", noAnchor],
  ["os", (url) => url.searchParams.get("file")],
]);

const referenceOf = (url: URL, id: string, anchor: string | null) => {
  const reference = { system: "magic-patterns", id, url: url.href } as const;
  return ResourceReference.make(anchor ? { ...reference, anchor } : reference);
};

const siteReferenceOf = (url: URL) => {
  if (!siteHosts.has(url.hostname)) return [];
  const [, kind = "", id] = url.pathname.split("/");
  const anchorOf = anchorReaderByKind.get(kind);
  if (anchorOf === undefined || !id) return [];
  return [referenceOf(url, id, anchorOf(url))];
};

const projectReferenceOf = (url: URL) => {
  const slug = projectHost.exec(url.hostname)?.[1];
  return slug ? [referenceOf(url, slug, null)] : [];
};

export const magicPatternsReferencesOf = (url: URL) => [...siteReferenceOf(url), ...projectReferenceOf(url)];
