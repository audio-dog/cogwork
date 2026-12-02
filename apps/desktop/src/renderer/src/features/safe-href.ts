const linkSchemes = new Set(["http:", "https:", "mailto:"]);

/**
 * Agent and connector output reaches these links, so a `javascript:` or `data:` href would
 * execute in the renderer when clicked. `target`/`rel` do not stop that.
 */
export const safeHref = (href: string | undefined) => {
  if (!href) return undefined;
  if (href.startsWith("#") || href.startsWith("/")) return href;
  const url = URL.parse(href, "https://localhost");
  return url && linkSchemes.has(url.protocol) ? href : undefined;
};
