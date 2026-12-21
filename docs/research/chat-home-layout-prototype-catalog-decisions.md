# Decisions, cuts, differences and gaps

Part of the [catalog of the chat home layout prototype](./chat-home-layout-prototype-catalog.md). Read "How to read a row" there first.

## Decisions of the maintainer

| ID    | Decision                                                                                                         | Reason                                                                                                                                      |
| ----- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| LP-D1 | The layout is "Chat shell, Workflows page": the chat shell of t3code, and one Workflows page for the AFK system. | The maintainer chose it from three. Rejected: one sidebar list for chat threads and Runs; a rail of modes with an icon strip for the panel. |
| LP-D2 | The header of the thread list is one row: search, Projects, View, new thread.                                    | The maintainer chose it from three. Rejected: a second line with the Projects in words; a row for "New thread".                             |
| LP-D3 | t3code is the baseline for layout, spacing, rules and words. An agent reads the t3code source and copies it.     | Rule R5 of the feature decisions. A copy from a picture gave a cramped result.                                                              |
| LP-D4 | The microcopy is that of t3code. No tagline, no helper text, no secondary label.                                 | The maintainer: "no mannered prose".                                                                                                        |
| LP-D5 | A shelf, a folder or a heading shows only when it has threads. This includes Settled.                            | The maintainer. t3code always shows Settled, because it is a drop target.                                                                   |
| LP-D6 | The motion of the sidebar is part of the design, not a later polish.                                             | The maintainer.                                                                                                                             |
| LP-D7 | The tooltips and the cards on hover share one delay timer.                                                       | The maintainer.                                                                                                                             |
| LP-D8 | The prototype uses the primitives of `@cogwork/ui`.                                                              | The maintainer, and `apps/desktop/AGENTS.md`.                                                                                               |

Open, with no explicit answer of the maintainer:

| ID    | Question                                                                                         | What the prototype does                                                |
| ----- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| LP-Q1 | The default view of the sidebar (TH-14, TH-47).                                                  | The View menu has Status, Project and Worktree. The default is Status. |
| LP-Q2 | CM-A3: the thread of a Run goes into the sidebar when a person sends a message in it or pins it. | It behaves that way.                                                   |
| LP-Q3 | CM-52: the Activity tab goes.                                                                    | No Activity tab. The thread of a Run is the record of its work.        |

## 16. Words that the maintainer cut

The first version had these. Do not bring them back.

- Counts on section labels, and the labels "Pinned" and "Active".
- Filled badges for a status on a row.
- The shortcut hint "⌘K" in the search field.
- The label "Run · {Workflow}" on a sidebar row (the card on hover has it).
- The scheduler line in the sidebar ("1 running · 2 queued · 26 / 200 Runs today").
- Text links in the footer.
- A placeholder that changes with the state of the thread.
- Helper text below a queued message, and the sentence in the Run banner about a later message.
- "No Project" as a choice of the Projects filter.
- Feature IDs in menu items.

## 17. Where the prototype is different from t3code, on purpose

| ID     | Difference                                                                                                         | Reason                                                          |
| ------ | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| LP-162 | Settled shows only with threads.                                                                                   | LP-D5.                                                          |
| LP-163 | Line 3 of a row, and the card, show the branch and not the machine.                                                | Cogwork has one machine.                                        |
| LP-164 | The footer has Workflows, and no Pull requests or Issues.                                                          | The feature decisions.                                          |
| LP-165 | The header has a View button.                                                                                      | TH-14 and TH-47 are a choice of the person, not a Labs setting. |
| LP-166 | A Worktree view.                                                                                                   | TH-47: t3code does not have it.                                 |
| LP-167 | "Input" has the `info` colour, not indigo.                                                                         | `@cogwork/ui` has no indigo token.                              |
| LP-168 | "Wake" and "Un-settle" show their word. t3code shows an icon only.                                                 | The word is clearer, and the row has room.                      |
| LP-169 | No voice button, no machine line, no guest and pop-out items.                                                      | Later or out of scope.                                          |
| LP-170 | Each row has its own tooltip for its card. t3code moves one card between rows.                                     | Simpler. Two cards overlap for 100 ms between rows.             |
| LP-171 | The colours and the font are those of Cogwork. The font is wider than that of t3code, so less text fits on a line. | The theme of `@cogwork/ui`.                                     |

## 18. What `@cogwork/ui` needs

Changed on 2026-12-14. The first version of this part had eight gaps. The maintainer decided: only
three are gaps of the package. The others are composed in the desktop app from smaller primitives,
or they were not correct. The IDs stay, so that an earlier citation still finds its row.

| ID    | Gap                                                                                                                                                                                                                                                                                                                               | Used by                |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| LP-G2 | An input with no border for a sidebar.                                                                                                                                                                                                                                                                                            | LP-14                  |
| LP-G3 | A text button for use in a sentence. `Button` has the variants `ghost` and `link`, so the gap is small: each size of `Button` sets a height, a padding and a text size, and `link` has the primary colour. A sentence needs a button that takes the text size of the sentence, with no height and no padding. Check `link` first. | LP-116, LP-118, LP-128 |
| LP-G5 | A `ComboboxTrigger` with no arrow.                                                                                                                                                                                                                                                                                                | LP-27                  |

Not gaps of `@cogwork/ui`. The build composes these in `apps/desktop` from smaller primitives. Where
the prototype changes the colours of a primitive with classes, the build must not copy that:

| ID    | Composite of the desktop app                                                                              | What the prototype does                                     | Used by |
| ----- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------- |
| LP-G1 | The thread row, with its open state (the page fill and a border).                                         | It changes the colours of `SidebarMenuButton` with classes. | LP-55   |
| LP-G4 | The card on hover.                                                                                        | It changes the colours of `TooltipContent` with classes.    | LP-96   |
| LP-G6 | The Project mark, with the colour of the Project.                                                         | It derives a colour from a hue in the mock data.            | LP-30   |
| LP-G8 | One `TooltipProvider` at the root of the app (`routes/__root.tsx`), in place of the five that it has now. | It has one provider for the prototype shell.                | LP-101  |

Removed: LP-G7 (text colours for `warning`, `success` and `info`). It was not a gap. The rows LP-59
to LP-65 use the tokens that `globals.css` has in the working tree.

## 19. Not in the prototype

A build ticket must not read the absence of these as a decision.

- Search of threads, and recent searches (TH-38).
- Add project, Project settings, rename, regenerate title, copy, custom snooze, turn into a Project.
- The confirmations before unpin, archive and delete (TH-44), and the Archive list (TH-17).
- Drag to reorder and to pin (TH-10), and the section labels that t3code shows during a drag.
- The editor for what a row shows (TH-40).
- Automatic settlement (TH-19), early wake by an event (TH-16), the line for new content (TH-21).
- The command palette (ST-04), the Usage page (US-01), Settings with search.
- A second thread and a side chat as a panel tab (TH-26, TH-27), the bottom terminal drawer.
- A change of the panel width, and the panel as a sheet in a narrow window.
- The dark theme and a narrow window: neither was checked.
- The fade out of the undo notice.
- The composer: it accepts text and sends nothing.
