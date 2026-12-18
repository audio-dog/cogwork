# Settings pages catalog: Appearance, decisions

Final. The maintainer accepted the prototype on 2026-12-18. Primary source: branch `prototype/1739-settings-pages`, route `/settings-prototype`.

This file has the last four tables of the Appearance page. The index of the page is `settings-pages-catalog-appearance.md`. Paths without a folder are in t3code `apps/web/src/components/`.

## Different from t3code, on purpose

| ID | What | Reason |
| --- | --- | --- |
| SP-AP-184 | The standard theme card has the name "Cogwork", not "T3 Code". | Word rule. |
| SP-AP-185 | "Interface font" and "Prompt font" always show. In t3code "Prompt font" shows only with "Separate fonts" on, and the prompt preview is then below "Interface font". | SP-D11. |
| SP-AP-186 | "Separate fonts" says "Set the code and terminal fonts separately instead of one monospace font." t3code: "Set the prompt, code, and terminal fonts separately instead of one monospace font." | SP-D11: the prompt font is not a part of the switch. |
| SP-AP-187 | "Separate fonts" is a key of `settings.jsonc`. t3code keeps it in the local storage of the browser. | Cogwork has one place for settings. |
| SP-AP-188 | The sliders are the Slider of `@cogwork/ui`. | SP-D13. |
| SP-AP-189 | The prompt preview has the Skill "frontend-design" and the files "settings-store.test.ts" and "settings-row.tsx". The terminal preview says "cogwork". | The sample of t3code names files of t3code. SP-Q105. |
| SP-AP-190 | "Thread details" has 14 items, not 15. "Environment and worktree" has the name "Worktree". | "Machine load" is RM-24, Later. Cogwork has one machine. SP-Q104. |
| SP-AP-191 | The dialog "Sidebar thread rows" has no chip "Environment" and no buttons "One environment" and "Multiple environments". | Remote access is out of scope. |
| SP-AP-192 | The chip "Provider" has the name "Harness". | A Harness runs the thread in Cogwork. SP-Q100. |
| SP-AP-193 | No row "Environment identification" in the "Advanced" fold of Interface. | See "Left out". |
| SP-AP-194 | A built-in theme card has only the action "Duplicate theme". | As t3code for a built-in card. The other actions are for custom themes: SP-AP-164. |
| SP-AP-195 | The reset button of a row shows when the file holds the key. No source mark. No line "Applying settings for". The page starts with the heading "Appearance". | SP-GE-51 to SP-GE-54. |

## Left out

| Row of t3code | Answer (Defer / Reject) | Reason or feature ID |
| --- | --- | --- |
| Appearance › Interface › Advanced › Environment identification (select "Dev artwork", "Nightly artwork", "Version pill", "None") | Defer | It identifies the Dev and Nightly release tracks. The tracks are ST-14b, Later. |
| Appearance › Themes › a card for each theme that an environment publishes | Reject | Environments are out of scope. |
| Appearance › Interface › Thread details › item "Machine load" | Defer | RM-24, Later |
| Dialog "Sidebar thread rows" › chip "Environment" | Reject | Remote access, Out |
| Dialog "Sidebar thread rows" › buttons "One environment" and "Multiple environments" above the preview | Reject | Remote access, Out |

## Accepted with the prototype

| ID | Question | Answer (what the prototype does) |
| --- | --- | --- |
| SP-Q100 | Is "Harness" the correct word for the chip that t3code calls "Provider"? | Yes. The chip is "Harness". |
| SP-Q101 | Does the built-in theme "T3 Chat" keep its name? | Yes. The second card is "T3 Chat". |
| SP-Q104 | Is "Worktree" the name of the thread details item "Environment and worktree"? | Yes. The first item is "Worktree", on by default. |
| SP-Q105 | Which sample text does the prompt preview use? | The text of SP-AP-132, with the Skill "frontend-design" and two files of Cogwork. |
| SP-D11 | Do the code font and the terminal font keep the t3code behaviour (one "Monospace font", or two rows with "Separate fonts")? Review 2 said that the maintainer did not confirm it. | Yes, as SP-AP-124. |
| SP-Q106 (first part) | Can a Project have its own theme or color scheme? | No. The Appearance page has no Project selector. Each thing on it is for the machine. |
| SP-Q106 (source mark) | The theme has no source mark. | Gone: SP-D1. |
| SP-D15 (SP-Q1) | Which words does Settings use? | Set A. On this page: tooltip "Reset to default", aria labels "Reset {row title} to default", "Reset thread details to default", "Reset sidebar thread rows to default". |
| SP-D16 (SP-Q2) | How does Settings show a problem of a Settings file? | Display A: the banner SP-FR-144 and the row text SP-FR-146. |
| SP-Q4 | Does this page hide the Project picker? | Yes (SP-FR-69). |

## Answered: the questions that were open

Each question of this table has an answer in [the answers to the open questions](./settings-pages-catalog-open-questions-answers.md) ([part 2](./settings-pages-catalog-open-questions-answers-2.md)). That answer has priority over the last column of the row.

| ID | Question | What the prototype shows |
| --- | --- | --- |
| SP-Q106 (second part) | Are the color scheme, the theme owners, the thread details items and the sidebar row layout keys of `settings.jsonc`? | Not shown. They are local state of the page. Each other value of the page is a key of the file. |
| SP-AP-196 | Does the dialog "Add a theme" have the search of community themes ("Search community themes", "Find open-source themes from Open VSX.")? It calls an outside service. | Not shown. The dialog is a placeholder. |
| SP-AP-237 | Does the composer show effort as bars when "Effort display" is "Bars"? The Settings prototype has the option. The model picker catalog defers the bars form. | The option "Bars" is there and changes only the value. |
| SP-AP-197 | With "Separate fonts" off, does the terminal use the code font and the code size? And what does a search jump to "Terminal font" do then? | The terminal preview uses the code font and size. The terminal keys stay in the file. The jump has the error SP-AP-183. |
