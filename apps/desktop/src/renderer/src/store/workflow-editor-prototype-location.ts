// PROTOTYPE — throwaway. The place in the prototype, kept in the hash of the window URL (wayfinder
// ticket #1536). The router has a memory history, so a reload starts it at "/". With this file a
// reload, and a test of the built app, open the prototype at the surface, the editor variant and
// the Workflow that the URL names. Delete this file with the other workflow-editor-prototype
// files, and take its two calls out of router.tsx.

import type { RouterHistory } from "@tanstack/react-router";

const prototypePaths = ["/layout-prototype", "/settings-prototype"];

const isPrototypeEntry = (entry: string) => prototypePaths.some((path) => entry.startsWith(path));

const entryInHash = () => window.location.hash.slice(1);

/** The first entry of the memory history: the place in the hash, when it is in the prototype. */
export const initialEntriesWithPrototype = () => {
  const entry = entryInHash();
  return [isPrototypeEntry(entry) ? entry : "/"];
};

const writeHash = (entry: string) => {
  if (isPrototypeEntry(entry)) {
    window.history.replaceState(window.history.state, "", `#${entry}`);
    return;
  }
  if (window.location.hash === "") return;
  window.history.replaceState(
    window.history.state,
    "",
    `${window.location.pathname}${window.location.search}`,
  );
};

/**
 * Writes each place in the prototype to the hash, and goes to a place that a person or a test
 * writes to the hash. `replaceState` does not fire `hashchange`, so the two do not loop.
 */
export const keepPrototypePlaceInHash = (history: RouterHistory) => {
  history.subscribe(({ location }) => writeHash(location.href));
  window.addEventListener("hashchange", () => {
    const entry = entryInHash();
    if (isPrototypeEntry(entry) && entry !== history.location.href) history.push(entry);
  });
};
