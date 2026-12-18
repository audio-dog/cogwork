# Catalog of the chat home layout prototype

Date: 2026-12-14. For [Prototype: the app layout with chat as the home screen](https://github.com/audio-dog/cogwork/issues/1535),
part of the map [#1510](https://github.com/audio-dog/cogwork/issues/1510).

**Question:** What must the build make, so that the app is the same as the prototype that the
maintainer accepted?

This is the list of each UI feature and each correction in the prototype. The prototype is the
primary source: branch `prototype/1535-chat-home-layout`, files
`apps/desktop/src/renderer/src/components/layout-prototype*`, route `/layout-prototype`. This branch
is not for merge.

## How to read a row

- **ID:** `LP-n`. A build ticket cites it together with the feature IDs: `Serves: TH-08, LP-31`.
- **Sys:** C is chat only, S is shared, A is the AFK system (the mark that the map asks for).
- **Serves:** the feature ID of the [feature decisions](https://github.com/audio-dog/cogwork/issues/1523#issuecomment-7597054697).
  A dash means that the item is a rule of presentation with no feature row.
- **Source:** the t3code file that the item copies, in `.repos/t3code/apps/web/src/components/`.
  "Cogwork" means that t3code does not have it.
- **State:** W works in the prototype. S is shown only: the control is there and has no effect.

Two levels of confidence:

- **Parts 1 to 12 are refined.** The maintainer looked at them and asked for corrections. Their
  sizes and words were compared with the t3code source.
- **Parts 13 to 15 are a first pass.** The maintainer did not review them. Their words are t3code
  words, but their layout was not compared with the t3code source. Treat a row there as a list of
  what must exist, not as an accepted design.
  They describe the prototype at 10:42 on 2026-12-14. A different session started work on the open
  thread after that time (`layout-prototype-chat-*.ts`), and its result replaces those rows.

## Parts

The catalog has two parts. Part 1 is the shell and the sidebar; part 2 is the open thread, and it replaces rows LP-121 to LP-146 of part 1.

- [Decisions, cuts, differences and gaps](./chat-home-layout-prototype-catalog-decisions.md)
- [The window and the sidebar chrome](./chat-home-layout-prototype-catalog-window-and-sidebar.md)
- [The thread list and its rows](./chat-home-layout-prototype-catalog-thread-list.md)
- [The controls, menu and undo of a row](./chat-home-layout-prototype-catalog-row-controls.md)
- [The card on hover, tooltips and list motion](./chat-home-layout-prototype-catalog-hover-and-motion.md)
- [The home screen, and the first pass of the open thread](./chat-home-layout-prototype-catalog-home-and-first-pass.md)
- [The right panel and the Workflows page (first pass)](./chat-home-layout-prototype-catalog-right-panel-and-workflows.md)
- [Part 2: the open thread](./chat-home-layout-prototype-catalog-open-thread.md)
- [Part 2: the timeline, its scroll and its work log](./chat-home-layout-prototype-catalog-open-thread-scroll-and-work.md)
- [Part 2: the timeline, its folds and its navigation](./chat-home-layout-prototype-catalog-open-thread-folds-and-navigation.md)
- [Part 2: messages, replies and their formatting](./chat-home-layout-prototype-catalog-open-thread-messages.md)
- [Part 2: requests from the agent, banners and status lines](./chat-home-layout-prototype-catalog-open-thread-requests.md)
- [Part 2: the composer, the header and the details card](./chat-home-layout-prototype-catalog-open-thread-composer.md)
